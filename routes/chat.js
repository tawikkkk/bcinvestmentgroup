const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDb } = require('../database/init');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { auditLog } = require('../utils/logger');

const router = express.Router();

// SSE clients
let clients = [];

// Base upload path
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'chat');

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Helper to broadcast to specific clients
function broadcast(message, receiverId, senderId) {
  clients.forEach(client => {
    // If receiverId is provided, filter by participants. Otherwise send to all.
    const isParticipant = receiverId ? (client.user.id === parseInt(receiverId) || client.user.id === parseInt(senderId)) : true;
    if (isParticipant) {
      client.res.write(`data: ${JSON.stringify(message)}\n\n`);
    }
  });
}

// GET /api/admin/chat/stream - SSE connection
router.get('/stream', authenticateToken, requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Date.now();
  const newClient = {
    id: clientId,
    user: req.user,
    res
  };

  clients.push(newClient);

  // Send initial connection success message
  res.write(`data: ${JSON.stringify({ type: 'connected', clientId })}\n\n`);

  // Heartbeat every 30s to keep connection alive
  const heartbeat = setInterval(() => {
    res.write(`:heartbeat\n\n`);
  }, 30000);

  // Remove client on disconnect
  req.on('close', () => {
    clearInterval(heartbeat);
    clients = clients.filter(c => c.id !== clientId);
  });
});

// GET /api/admin/chat/admins - Fetch all admins for inbox
router.get('/admins', authenticateToken, requireAdmin, (req, res) => {
  try {
    const db = getDb();
    const admins = db.prepare(`
      SELECT 
        u.id, u.name, u.role, u.admin_active, u.email,
        (SELECT message FROM chat_messages 
         WHERE (sender_id = u.id AND receiver_id = ?) OR (sender_id = ? AND receiver_id = u.id)
         ORDER BY created_at DESC LIMIT 1) as last_message,
        (SELECT file_url FROM chat_messages 
         WHERE (sender_id = u.id AND receiver_id = ?) OR (sender_id = ? AND receiver_id = u.id)
         ORDER BY created_at DESC LIMIT 1) as last_file,
        (SELECT created_at FROM chat_messages 
         WHERE (sender_id = u.id AND receiver_id = ?) OR (sender_id = ? AND receiver_id = u.id)
         ORDER BY created_at DESC LIMIT 1) as last_time
      FROM users u
      WHERE u.role = 'admin' AND u.id != ?
      ORDER BY last_time DESC NULLS LAST, u.name ASC
    `).all(req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id);
    res.json({ admins });
  } catch (err) {
    console.error('Fetch admins error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/chat/history - Fetch past messages with a specific admin
router.get('/history', authenticateToken, requireAdmin, (req, res) => {
  try {
    const db = getDb();
    const limit = parseInt(req.query.limit) || 50;
    const withUserId = parseInt(req.query.with);

    if (!withUserId) {
      return res.status(400).json({ error: 'Missing with user id' });
    }
    
    const messages = db.prepare(`
      SELECT m.*, u.name as sender_name, u.role as sender_role,
             (SELECT message FROM chat_messages WHERE id = m.parent_message_id) as parent_text,
             (SELECT sender_id FROM chat_messages WHERE id = m.parent_message_id) as parent_sender_id
      FROM chat_messages m
      JOIN users u ON m.sender_id = u.id
      WHERE (m.sender_id = ? AND m.receiver_id = ?) 
         OR (m.sender_id = ? AND m.receiver_id = ?)
      ORDER BY m.created_at DESC
      LIMIT ?
    `).all(req.user.id, withUserId, withUserId, req.user.id, limit);

    // Reversed for chronological order in UI
    const reversed = messages.reverse();

    // Fetch reactions for these messages
    const msgIds = reversed.map(m => m.id);
    if (msgIds.length > 0) {
      const db_reactions = db.prepare(`
        SELECT r.message_id, r.reaction_type, r.user_id, u.name as user_name
        FROM chat_reactions r
        JOIN users u ON r.user_id = u.id
        WHERE r.message_id IN (${msgIds.map(() => '?').join(',')})
      `).all(...msgIds);

      reversed.forEach(m => {
        m.reactions = db_reactions.filter(r => r.message_id === m.id);
      });
    }

    res.json({ messages: reversed });
  } catch (err) {
    console.error('Chat history error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/chat/send - Send a new message
router.post('/send', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { receiverId, message, fileData, fileName, fileType, parentId } = req.body;
    const db = getDb();

    if (!receiverId) {
      return res.status(400).json({ error: 'Receiver ID is required' });
    }

    if (!message && !fileData) {
      return res.status(400).json({ error: 'Message or file is required' });
    }

    let fileUrl = null;
    let savedFileName = null;

    // Handle File Upload via Base64
    if (fileData) {
        const matches = fileData.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
            const ext = matches[1].split('/')[1] || 'bin';
            const base64Content = matches[2];
            const buffer = Buffer.from(base64Content, 'base64');
            const uniqueSuffix = crypto.randomBytes(8).toString('hex');
            savedFileName = `${uniqueSuffix}_${fileName.replace(/[^a-z0-9._-]/gi, '_')}`;
            const filePath = path.join(UPLOAD_DIR, savedFileName);
            fs.writeFileSync(filePath, buffer);
            fileUrl = `/uploads/chat/${savedFileName}`;
        }
    }

    let parentText = null;
    if (parentId) {
      const parentMsg = db.prepare('SELECT message FROM chat_messages WHERE id = ?').get(parentId);
      if (parentMsg) parentText = parentMsg.message;
    }

    const result = db.prepare(`
      INSERT INTO chat_messages (sender_id, receiver_id, message, file_url, file_name, file_type, parent_message_id)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, receiverId, message || null, fileUrl, fileName || null, fileType || null, parentId || null);

    const newMessage = {
      id: result.lastInsertRowid,
      sender_id: req.user.id,
      receiver_id: parseInt(receiverId),
      parent_message_id: parentId ? parseInt(parentId) : null,
      parent_text: parentText,
      sender_name: req.user.name,
      sender_role: req.user.role,
      message: message || null,
      file_url: fileUrl,
      file_name: fileName || null,
      file_type: fileType || null,
      is_starred: 0,
      is_pinned: 0,
      reactions: [],
      created_at: new Date().toISOString()
    };

    // Broadcast to sender and receiver clients
    broadcast(newMessage, receiverId, req.user.id);

    res.status(201).json(newMessage);
  } catch (err) {
    console.error('Chat send error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/chat/:id - Delete a message
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const db = getDb();
    const msgId = req.params.id;
    
    db.prepare('DELETE FROM chat_messages WHERE id = ?').run(msgId);
    
    // Audit Log entry
    auditLog(req, 'delete_chat_message', 'chat_message', msgId, `Deleted message ID ${msgId}`);

    // Broadcast delete event to all active chat clients
    broadcast({ type: 'delete', id: parseInt(msgId) }); 

    res.json({ success: true });
  } catch (err) {
    console.error('Chat delete error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/chat/star/:id - Toggle star status
router.post('/star/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const db = getDb();
    const msgId = req.params.id;
    const message = db.prepare('SELECT is_starred, sender_id, receiver_id FROM chat_messages WHERE id = ?').get(msgId);
    
    if (!message) return res.status(404).json({ error: 'Message not found' });
    
    const newStatus = message.is_starred ? 0 : 1;
    db.prepare('UPDATE chat_messages SET is_starred = ? WHERE id = ?').run(newStatus, msgId);
    
    // Audit Log entry
    auditLog(req, newStatus ? 'star_message' : 'unstar_message', 'chat_message', msgId, `${newStatus ? 'Starred' : 'Unstarred'} message ID ${msgId}`);

    // Broadcast star event
    broadcast({ type: 'star', id: parseInt(msgId), is_starred: newStatus }, message.receiver_id, message.sender_id);
    
    res.json({ success: true, is_starred: newStatus });
  } catch (err) {
    console.error('Chat star error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/chat/pin/:id - Toggle pin status
router.post('/pin/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const db = getDb();
    const msgId = req.params.id;
    const message = db.prepare('SELECT is_pinned, sender_id, receiver_id FROM chat_messages WHERE id = ?').get(msgId);
    
    if (!message) return res.status(404).json({ error: 'Message not found' });
    
    const newStatus = message.is_pinned ? 0 : 1;
    db.prepare('UPDATE chat_messages SET is_pinned = ? WHERE id = ?').run(newStatus, msgId);
    
    // Audit Log entry
    auditLog(req, newStatus ? 'pin_message' : 'unpin_message', 'chat_message', msgId, `${newStatus ? 'Pinned' : 'Unpinned'} message ID ${msgId}`);

    // Broadcast pin event
    broadcast({ type: 'pin', id: parseInt(msgId), is_pinned: newStatus }, message.receiver_id, message.sender_id);
    
    res.json({ success: true, is_pinned: newStatus });
  } catch (err) {
    console.error('Chat pin error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/chat/react/:id — Toggle a reaction
router.post('/react/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { type } = req.body; // e.g. 'heart'
    const db = getDb();

    if (!type) return res.status(400).json({ error: 'Reaction type required' });

    const existing = db.prepare('SELECT id FROM chat_reactions WHERE message_id = ? AND user_id = ? AND reaction_type = ?').get(id, req.user.id, type);

    if (existing) {
      db.prepare('DELETE FROM chat_reactions WHERE id = ?').run(existing.id);
      auditLog(req, 'unreact_message', 'chat_message', id, `Removed ${type} reaction from message #${id}`);
    } else {
      db.prepare('INSERT INTO chat_reactions (message_id, user_id, reaction_type) VALUES (?, ?, ?)').run(id, req.user.id, type);
      auditLog(req, 'react_message', 'chat_message', id, `Added ${type} reaction to message #${id}`);
    }

    // Broadcast the update
    const reactions = db.prepare(`
      SELECT r.message_id, r.reaction_type, r.user_id, u.name as user_name
      FROM chat_reactions r
      JOIN users u ON r.user_id = u.id
      WHERE r.message_id = ?
    `).all(id);

    broadcast({ type: 'reaction', messageId: parseInt(id), reactions });

    res.json({ reactions });
  } catch (err) {
    console.error('React chat error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
