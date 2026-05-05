const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const { getDb } = require('../database/init');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const { auditLog } = require('../utils/logger');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(authenticateToken, requireAdmin);

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  try {
    const db = getDb();
    const isRoot = req.user.id === 1;
    const portalId = isRoot && req.query.managed_by ? parseInt(req.query.managed_by) : null;
    
    const filter = portalId ? ' AND managed_by = ?' : (isRoot ? '' : ' AND managed_by = ?');
    const params = portalId ? [portalId] : (isRoot ? [] : [req.user.id]);

    const totalUsers = db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'user' ${filter}`).get(...params).count;
    const activeUsers = db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'user' AND status = 'active' ${filter}`).get(...params).count;
    const totalBalance = db.prepare(`SELECT COALESCE(SUM(balance), 0) as total FROM users WHERE role = 'user' ${filter}`).get(...params).total;
    
    // Transactions isolation: Only see transactions from managed users
    const txFilter = (isRoot && !portalId) ? 'WHERE 1=1' : 'WHERE user_id IN (SELECT id FROM users WHERE managed_by = ?)';
    const txParams = (isRoot && !portalId) ? [] : [portalId || req.user.id];
    const pendingTransactions = db.prepare(`SELECT COUNT(*) as count FROM transactions ${txFilter} AND status = 'pending'`).get(...txParams).count;
    
    const totalDeposits = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions ${txFilter} AND ((type = 'deposit' AND status = 'completed') OR (type = 'adjustment' AND amount > 0 AND status = 'completed'))`).get(...txParams).total;
    const totalWithdrawals = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions ${txFilter} AND type = 'withdrawal' AND status = 'completed'`).get(...txParams).total;
    const totalProfit = db.prepare(`SELECT COALESCE(SUM(amount), 0) as total FROM transactions ${txFilter} AND type = 'profit' AND status = 'completed'`).get(...txParams).total;

    res.json({
      totalUsers,
      activeUsers,
      totalBalance,
      pendingTransactions,
      totalDeposits,
      totalWithdrawals,
      totalProfit
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  try {
    const isRoot = req.user.id === 1;
    const { status, role, search, managed_by: overrideManagedBy } = req.query;
    const portalId = isRoot && overrideManagedBy ? parseInt(overrideManagedBy) : null;
    let query = `
      SELECT id, unique_id, email, name, phone, bank_detail, address, role, balance, status, managed_by, admin_active, created_at, last_seen
      FROM users
      WHERE 1=1
    `;
    const params = [];

    // Isolation: Sub-Admins only see their users. Root can override for portal.
    if (portalId) {
      query += ` AND managed_by = ?`;
      params.push(portalId);
    } else if (!isRoot) {
      query += ` AND managed_by = ?`;
      params.push(req.user.id);
    }

    // Always hide System Admin from everyone else
    if (!isRoot) {
       query += ` AND id != 1`;
    }

    if (status) {
      query += ` AND status = ?`;
      params.push(status);
    }
    if (role) {
      query += ` AND role = ?`;
      params.push(role);
    }
    if (search) {
      query += ` AND (name LIKE ? OR email LIKE ?)`;
      const term = `%${search}%`;
      params.push(term, term);
    }

    query += ` ORDER BY created_at DESC`;

    const db = getDb();
    const users = db.prepare(query).all(...params);
    res.json({ users });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users/:id — full user details + recent transactions
router.get('/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const isRoot = req.user.id === 1;
    const filter = isRoot ? '' : ' AND managed_by = ?';
    const params = isRoot ? [id] : [id, req.user.id];

    const user = db.prepare(`
      SELECT id, unique_id, email, name, phone, bank_detail, address, role, balance, status, managed_by, admin_active, created_at, last_seen
      FROM users WHERE id = ? ${filter}
    `).get(...params);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const transactions = db.prepare(`
      SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20
    `).all(id);

    const stats = {
      totalDeposits: db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND ((type = 'deposit' AND status = 'completed') OR (type = 'adjustment' AND amount > 0 AND status = 'completed'))").get(id).total,
      totalWithdrawals: db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'withdrawal' AND status = 'completed'").get(id).total,
      totalProfit: db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE user_id = ? AND type = 'profit' AND status = 'completed'").get(id).total,
      totalTransactions: db.prepare("SELECT COUNT(*) as count FROM transactions WHERE user_id = ?").get(id).count,
      pendingCount: db.prepare("SELECT COUNT(*) as count FROM transactions WHERE user_id = ? AND status = 'pending'").get(id).count,
    };

    res.json({ user, transactions, stats });
  } catch (err) {
    console.error('Get user detail error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users/:id/login-as — admin impersonates a user
router.post('/users/:id/login-as', (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const isRoot = req.user.id === 1;
    const filter = isRoot ? '' : ' AND managed_by = ?';
    const params = isRoot ? [id] : [id, req.user.id];

    const user = db.prepare(`SELECT * FROM users WHERE id = ? ${filter}`).get(...params);
    if (!user) {
      return res.status(404).json({ error: 'User not found or access denied' });
    }

    // Generate a token for the target user (no password needed)
    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        bank_detail: user.bank_detail,
        address: user.address,
        role: user.role,
        balance: user.balance,
        status: user.status
      }
    });
  } catch (err) {
    console.error('Login-as error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users
router.post('/users', (req, res) => {
  try {
    const { email, name, password, role = 'user', phone } = req.body;

    if (!email || !name || !password) {
      return res.status(400).json({ error: 'Email, name, and password are required' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }

    const db = getDb();

    // Check if email already exists
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const isRoot = req.user.id === 1;
    // SECURITY: Sub-Admins cannot create other Admins
    if (!isRoot && role === 'admin') {
      return res.status(403).json({ error: 'Only Root Admin can create additional Admins' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    // Sub-Admins create users managed by them. Root can specify or default to self.
    const managedBy = isRoot ? (req.body.managed_by || 1) : req.user.id;

    const uniqueId = crypto.randomBytes(3).toString('hex').toUpperCase();

    const result = db.prepare(`
      INSERT INTO users (unique_id, email, name, password_hash, role, balance, status, managed_by, phone)
      VALUES (?, ?, ?, ?, ?, 0, 'active', ?, ?)
    `).run(uniqueId, email.toLowerCase().trim(), name.trim(), passwordHash, role, managedBy, phone || null);

    const user = db.prepare('SELECT id, unique_id, email, name, role, balance, status, created_at FROM users WHERE id = ?').get(result.lastInsertRowid);

    auditLog(req, 'user_created', 'user', user.id, `Created ${role}: ${name} (${email})`);

    res.status(201).json({ user });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/admin/users/:id
router.put('/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { email, name, status, password, role, phone, managed_by, admin_active } = req.body || {};
    const isRoot = req.user.id === 1;

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent modifying own admin account status
    if (parseInt(id) === req.user.id && status === 'suspended') {
      return res.status(400).json({ error: 'Cannot suspend your own account' });
    }

    const updates = [];
    const values = [];

    if (email) {
      const existing = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(email.toLowerCase().trim(), id);
      if (existing) {
        return res.status(409).json({ error: 'Email already in use' });
      }
      updates.push('email = ?');
      values.push(email.toLowerCase().trim());
    }
    if (name) {
      updates.push('name = ?');
      values.push(name.trim());
    }
    if (status) {
      if (status === 'suspended' && user.role === 'admin') {
         // Optionally prevent suspending admins, or allow it depending on rules. We'll allow it except for self self.
      }
      updates.push('status = ?');
      values.push(status);
    }
    if (role) {
      // SECURITY: Sub-Admins cannot change roles or create admins
      if (!isRoot && (user.role === 'admin' || role === 'admin')) {
        return res.status(403).json({ error: 'Only Root Admin can modify Admin accounts or roles' });
      }
      // Prevent taking away own admin rights
      if (parseInt(id) === req.user.id && role !== 'admin') {
        return res.status(400).json({ error: 'Cannot remove your own admin role' });
      }
      updates.push('role = ?');
      values.push(role);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      values.push(phone || null);
    }
    if (managed_by && isRoot && parseInt(id) !== 1) {
      updates.push('managed_by = ?');
      values.push(parseInt(managed_by));
    }
    if (admin_active !== undefined && isRoot) {
      // SECURITY: Sub-Admins cannot toggle other admins
      if (!isRoot && user.role === 'admin') {
        return res.status(403).json({ error: 'Only Root Admin can toggle Admin access' });
      }
      updates.push('admin_active = ?');
      values.push(admin_active ? 1 : 0);
    }
    if (password) {
      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }
      updates.push('password_hash = ?');
      values.push(bcrypt.hashSync(password, 10));
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(id);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    const updatedUser = db.prepare('SELECT id, email, name, role, balance, status, created_at FROM users WHERE id = ?').get(id);
    auditLog(req, 'user_updated', 'user', id, `Updated: ${updates.map(u => u.split(' =')[0]).join(', ')}`);
    res.json({ user: updatedUser });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    // Prevent self-deletion
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own admin account' });
    }

    const db = getDb();
    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Begin transaction for safe deletion of associated records.
    db.transaction(() => {
       // 1. Reassign managed entities to Root (ID 1)
       db.prepare('UPDATE users SET managed_by = 1 WHERE managed_by = ?').run(id);
       db.prepare('UPDATE transactions SET processed_by = 1 WHERE processed_by = ?').run(id);
       db.prepare('UPDATE invoices SET created_by = 1 WHERE created_by = ?').run(id);
       
       // 2. Handle Chat Messages (Self-referencing parent_message_id)
       // First, find all messages sent/received by this user
       const userMsgIds = db.prepare('SELECT id FROM chat_messages WHERE sender_id = ? OR receiver_id = ?').all(id, id).map(m => m.id);
       if (userMsgIds.length > 0) {
         const placeholders = userMsgIds.map(() => '?').join(',');
         // NULLify references to these messages so they can be safely deleted
         db.prepare(`UPDATE chat_messages SET parent_message_id = NULL WHERE parent_message_id IN (${placeholders})`).run(...userMsgIds);
         // Delete the messages themselves
         db.prepare(`DELETE FROM chat_messages WHERE id IN (${placeholders})`).run(...userMsgIds);
       }

       // 3. Delete other related records
       db.prepare('DELETE FROM invoices WHERE user_id = ?').run(id);
       db.prepare('DELETE FROM transactions WHERE user_id = ?').run(id);
       
       // 4. Finally delete the user
       db.prepare('DELETE FROM users WHERE id = ?').run(id);
    })();

    auditLog(req, 'user_deleted', 'user', id, `Deleted user: ${user.name} (${user.email})`);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/admin/users/:id/balance
router.put('/users/:id/balance', (req, res) => {
  try {
    const { id } = req.params;
    const { amount, note } = req.body;

    if (amount === undefined || amount === null) {
      return res.status(400).json({ error: 'Amount is required' });
    }

    const amountCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountCents)) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const newBalance = user.balance + amountCents;
    if (newBalance < 0) {
      return res.status(400).json({ error: 'Resulting balance cannot be negative' });
    }

    // Update balance and create adjustment transaction
    const updateBalance = db.prepare('UPDATE users SET balance = ? WHERE id = ?');
    const createTransaction = db.prepare(`
      INSERT INTO transactions (user_id, type, amount, status, payment_method, note, processed_by, updated_at)
      VALUES (?, 'adjustment', ?, 'completed', 'manual', ?, ?, CURRENT_TIMESTAMP)
    `);

    db.transaction(() => {
      updateBalance.run(newBalance, id);
      createTransaction.run(id, amountCents, note || `Balance adjustment by admin`, req.user.id);
    })();

    const updatedUser = db.prepare('SELECT id, email, name, role, balance, status, created_at FROM users WHERE id = ?').get(id);
    res.json({ user: updatedUser, message: 'Balance updated successfully' });
  } catch (err) {
    console.error('Balance update error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/admin/users/:id/profit
router.put('/users/:id/profit', (req, res) => {
  try {
    const { id } = req.params;
    const { amount, note } = req.body;

    if (amount === undefined || amount === null) {
      return res.status(400).json({ error: 'Amount is required' });
    }

    const amountCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountCents) || amountCents <= 0) {
      return res.status(400).json({ error: 'Invalid positive amount' });
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const newBalance = user.balance + amountCents;

    // Update balance and create profit transaction
    const updateBalance = db.prepare('UPDATE users SET balance = ? WHERE id = ?');
    const createTransaction = db.prepare(`
      INSERT INTO transactions (user_id, type, amount, status, payment_method, note, processed_by, updated_at)
      VALUES (?, 'profit', ?, 'completed', 'manual', ?, ?, CURRENT_TIMESTAMP)
    `);

    db.transaction(() => {
      updateBalance.run(newBalance, id);
      createTransaction.run(id, amountCents, note || `Profit added by admin`, req.user.id);
    })();

    const updatedUser = db.prepare('SELECT id, email, name, role, balance, status, created_at FROM users WHERE id = ?').get(id);
    res.json({ user: updatedUser, message: 'Profit added successfully' });
  } catch (err) {
    console.error('Profit addition error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/transactions
router.get('/transactions', (req, res) => {
  try {
    const { status, type, user_id, page = 1, limit = 50 } = req.query;
    const db = getDb();

    let query = `
      SELECT t.*, u.name as user_name, u.email as user_email,
             p.name as processor_name,
             inv.id as invoice_id, inv.invoice_number
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      LEFT JOIN users p ON t.processed_by = p.id
      LEFT JOIN invoices inv ON inv.transaction_id = t.id
    `;
    const conditions = [];
    const params = [];

    if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }
    if (type) {
      conditions.push('t.type = ?');
      params.push(type);
    }
    if (user_id) {
      conditions.push('t.user_id = ?');
      params.push(user_id);
    }

    // Isolation: Sub-Admins only see transactions of their users. Root can override for portal.
    const portalId = req.user.id === 1 && req.query.managed_by ? parseInt(req.query.managed_by) : null;
    if (portalId) {
      conditions.push('u.managed_by = ?');
      params.push(portalId);
    } else if (req.user.id !== 1) {
      conditions.push('u.managed_by = ?');
      params.push(req.user.id);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.created_at DESC';

    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const transactions = db.prepare(query).all(...params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM transactions t JOIN users u ON t.user_id = u.id';
    if (conditions.length > 0) {
      countQuery += ' WHERE ' + conditions.join(' AND ');
    }
    const total = db.prepare(countQuery).get(...params.slice(0, -2)).count;

    res.json({ transactions, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get transactions error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/admin/transactions/:id/approve
router.put('/transactions/:id/approve', (req, res) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const transaction = db.prepare(`
      SELECT t.*, u.managed_by 
      FROM transactions t 
      JOIN users u ON t.user_id = u.id 
      WHERE t.id = ?
    `).get(id);
    
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    const isRoot = req.user.id === 1;
    // SECURITY: Isolation check
    if (!isRoot && transaction.managed_by !== req.user.id) {
       return res.status(403).json({ error: 'Access denied: You do not manage this user' });
    }

    if (transaction.status !== 'pending') {
      return res.status(400).json({ error: 'Transaction is not pending' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(transaction.user_id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let newBalance;
    if (transaction.type === 'deposit') {
      newBalance = user.balance + transaction.amount;
    } else if (transaction.type === 'withdrawal') {
      newBalance = user.balance - transaction.amount;
      if (newBalance < 0) {
        return res.status(400).json({ error: 'Insufficient user balance for this withdrawal' });
      }
    }

    db.transaction(() => {
      db.prepare(`
        UPDATE transactions SET status = 'completed', processed_by = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(req.user.id, id);

      db.prepare('UPDATE users SET balance = ? WHERE id = ?').run(newBalance, transaction.user_id);
    })();

    res.json({ message: 'Transaction approved successfully' });
  } catch (err) {
    console.error('Approve transaction error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/admin/transactions/:id/reject
router.put('/transactions/:id/reject', (req, res) => {
  try {
    const { id } = req.params;
    const { note } = req.body;
    const db = getDb();

    const transaction = db.prepare(`
      SELECT t.*, u.managed_by 
      FROM transactions t 
      JOIN users u ON t.user_id = u.id 
      WHERE t.id = ?
    `).get(id);

    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    // SECURITY: Isolation check
    if (req.user.id !== 1 && transaction.managed_by !== req.user.id) {
       return res.status(403).json({ error: 'Access denied: You do not manage this user' });
    }

    if (transaction.status !== 'pending') {
      return res.status(400).json({ error: 'Transaction is not pending' });
    }

    db.prepare(`
      UPDATE transactions SET status = 'rejected', processed_by = ?, note = COALESCE(?, note), updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(req.user.id, note, id);

    res.json({ message: 'Transaction rejected' });
  } catch (err) {
    console.error('Reject transaction error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================
// INVOICE ROUTES
// ============================================

// Helper: generate next invoice number
function generateInvoiceNumber() {
  const db = getDb();
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `BCIG-INV-${dateStr}-`;
  const last = db.prepare("SELECT invoice_number FROM invoices WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1").get(`${prefix}%`);
  let seq = 1;
  if (last) {
    seq = parseInt(last.invoice_number.split('-').pop()) + 1;
  }
  return `${prefix}${String(seq).padStart(3, '0')}`;
}

// Helper: build invoice HTML for email/view
function buildInvoiceHTML(invoice, user, transaction) {
  const items = JSON.parse(invoice.items);
  const companyName = process.env.COMPANY_NAME || 'BC INVESTMENT GROUP LIMITED';
  const companyAddress = process.env.COMPANY_ADDRESS || '';
  const companyLicense = process.env.COMPANY_LICENSE || '';

  return `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 40px; background: #f8f9fa; color: #1a1a2e; }
  .invoice-box { max-width: 700px; margin: auto; background: white; padding: 40px; border-radius: 12px; box-shadow: 0 2px 20px rgba(0,0,0,0.08); }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 40px; border-bottom: 3px solid #1a1a2e; padding-bottom: 20px; }
  .company-name { font-size: 22px; font-weight: 800; color: #1a1a2e; letter-spacing: -0.5px; }
  .company-detail { font-size: 11px; color: #666; margin-top: 4px; max-width: 320px; line-height: 1.5; }
  .invoice-title { font-size: 28px; font-weight: 800; color: #6378ff; text-align: right; }
  .invoice-number { font-size: 13px; color: #666; text-align: right; margin-top: 4px; }
  .meta-grid { margin-bottom: 32px; }
  .meta-box { background: #f8f9fa; padding: 16px; border-radius: 8px; margin-bottom: 16px; }
  .meta-label { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #999; font-weight: 600; }
  .meta-value { font-size: 14px; font-weight: 600; color: #1a1a2e; margin-top: 4px; }
  
  .btn-download { 
    display: inline-block; 
    background: #6378ff; 
    color: white !important; 
    text-decoration: none; 
    padding: 12px 24px; 
    border-radius: 8px; 
    font-weight: 700; 
    font-size: 14px; 
    margin-top: 20px;
    text-align: center;
  }

  table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
  th { background: #1a1a2e; color: white; padding: 12px 16px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; }
  th:first-child { border-radius: 8px 0 0 0; }
  th:last-child { border-radius: 0 8px 0 0; text-align: right; }
  td { padding: 12px 16px; border-bottom: 1px solid #eee; font-size: 14px; }
  td:last-child { text-align: right; font-weight: 600; }
  .total-row { background: #f0f2ff; }
  .total-row td { font-weight: 700; font-size: 16px; color: #6378ff; border-bottom: none; }
  .notes { background: #f8f9fa; padding: 16px; border-radius: 8px; font-size: 13px; color: #666; line-height: 1.6; margin-bottom: 32px; }
  .footer { text-align: center; font-size: 11px; color: #999; border-top: 1px solid #eee; padding-top: 20px; line-height: 1.8; }
  .footer strong { color: #1a1a2e; }
  @media print { body { padding: 0; background: white; } .invoice-box { box-shadow: none; padding: 20px; } .btn-download { display: none; } }
</style>
</head>
<body>
<div class="invoice-box">
  <div class="header">
    <div>
      <div class="company-name">
        <img src="${process.env.BASE_URL}/logo.png" alt="Logo" style="height: 60px; width: auto; vertical-align: middle;">
      </div>
      <div class="company-detail">${companyAddress}</div>
      <div class="company-detail" style="margin-top:6px">License: ${companyLicense}</div>
    </div>
    <div>
      <div class="invoice-title">INVOICE</div>
      <div class="invoice-number">${invoice.invoice_number}</div>
      <div class="invoice-number">${new Date(invoice.created_at).toLocaleDateString('en-MY', { year: 'numeric', month: 'long', day: 'numeric' })}</div>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-box">
      <div class="meta-label">Bill To</div>
      <div class="meta-value">${user.name}</div>
      <div style="font-size:12px;color:#666;margin-top:2px">${user.email}</div>
      ${user.phone ? `<div style="font-size:12px;color:#666">${user.phone}</div>` : ''}
      ${user.address ? `<div style="font-size:12px;color:#666">${user.address}</div>` : ''}
    </div>
    <div class="meta-box">
      <div class="meta-label">Payment Details</div>
      <div class="meta-value">Withdrawal #${transaction ? transaction.id : '—'}</div>
      <div style="font-size:12px;color:#666;margin-top:2px">Method: ${transaction ? transaction.payment_method : 'manual'}</div>
      ${user.bank_detail ? `<div style="font-size:12px;color:#666">Bank: ${user.bank_detail}</div>` : ''}
    </div>
  </div>

  <table>
    <thead><tr><th>#</th><th>Description</th><th>Amount (MYR)</th></tr></thead>
    <tbody>
      ${items.map((item, i) => `<tr><td>${i + 1}</td><td>${item.description}</td><td>${(item.amount / 100).toFixed(2)}</td></tr>`).join('')}
      <tr class="total-row"><td colspan="2"><strong>Total</strong></td><td><strong>MYR ${(invoice.total / 100).toFixed(2)}</strong></td></tr>
    </tbody>
  </table>

  ${invoice.notes ? `<div class="notes"><strong>Notes:</strong> ${invoice.notes}</div>` : ''}

  <div style="text-align: center; margin-bottom: 40px;">
    <a href="${process.env.BASE_URL}/api/invoice/${invoice.token}" class="btn-download">📥 Download Invoice (PDF)</a>
  </div>

  <div class="footer">
    <strong>${companyName}</strong><br>
    ${companyAddress}<br>
    Licensed under ${companyLicense} — Regulated by the Central Bank of the Union State of British Commonwealth
  </div>
</div>
</body>
</html>`;
}

// POST /api/admin/invoices — Create invoice
router.post('/invoices', (req, res) => {
  try {
    const { transaction_id, user_id, items, notes } = req.body;

    if (!user_id || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'User ID and at least one item are required' });
    }

    const db = getDb();

    // Verify ownership
    if (req.user.id !== 1) {
      const user = db.prepare('SELECT id FROM users WHERE id = ? AND managed_by = ?').get(user_id, req.user.id);
      if (!user) return res.status(403).json({ error: 'Cannot create invoice for this user' });
    }
    const invoiceNumber = generateInvoiceNumber();
    const token = crypto.randomBytes(16).toString('hex');

    // Calculate totals in cents
    const subtotal = items.reduce((sum, item) => sum + Math.round(item.amount * 100), 0);
    const total = subtotal;

    // Convert items to cents for storage
    const itemsCents = items.map(item => ({
      description: item.description,
      amount: Math.round(item.amount * 100)
    }));

    const result = db.prepare(`
      INSERT INTO invoices (invoice_number, token, transaction_id, user_id, items, subtotal, total, notes, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(invoiceNumber, token, transaction_id || null, user_id, JSON.stringify(itemsCents), subtotal, total, notes || null, req.user.id);

    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ invoice });
  } catch (err) {
    console.error('Create invoice error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/invoices/by-transaction/:txId — Get all invoices for a transaction
router.get('/invoices/by-transaction/:txId', (req, res) => {
  try {
    const db = getDb();
    const isRoot = req.user.id === 1;
    const txId = req.params.txId;

    // Isolation Check: Does this admin follow the user who owns this transaction?
    const tx = db.prepare(`
      SELECT t.id, u.managed_by FROM transactions t 
      JOIN users u ON t.user_id = u.id 
      WHERE t.id = ?
    `).get(txId);

    if (!tx) return res.status(404).json({ error: 'Transaction not found' });
    if (!isRoot && tx.managed_by !== req.user.id) {
       return res.status(403).json({ error: 'Access denied: You do not manage the owner of this transaction' });
    }

    const invoices = db.prepare('SELECT * FROM invoices WHERE transaction_id = ? ORDER BY created_at DESC').all(txId);
    res.json({ invoices });
  } catch (err) {
    console.error('Get invoices by tx error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/invoices/:id — Get invoice
router.get('/invoices/:id', (req, res) => {
  try {
    const db = getDb();
    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const user = db.prepare('SELECT id, name, email, phone, bank_detail, address FROM users WHERE id = ?').get(invoice.user_id);
    const transaction = invoice.transaction_id
      ? db.prepare('SELECT * FROM transactions WHERE id = ?').get(invoice.transaction_id)
      : null;

    res.json({ invoice, user, transaction });
  } catch (err) {
    console.error('Get invoice error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/invoices/:id/html — Render printable invoice
router.get('/invoices/:id/html', (req, res) => {
  try {
    const db = getDb();
    const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
    if (!invoice) return res.status(404).send('Invoice not found');

    const user = db.prepare('SELECT id, name, email, phone, bank_detail, address FROM users WHERE id = ?').get(invoice.user_id);
    const transaction = invoice.transaction_id
      ? db.prepare('SELECT * FROM transactions WHERE id = ?').get(invoice.transaction_id)
      : null;

    const html = buildInvoiceHTML(invoice, user, transaction);
    res.setHeader('Content-Type', 'text/html');
    res.send(html);
  } catch (err) {
    console.error('Render invoice error:', err);
    res.status(500).send('Internal server error');
  }
});

// POST /api/admin/invoices/:id/send-email — Send invoice via email
router.post('/invoices/:id/send-email', async (req, res) => {
  try {
    const db = getDb();
    const isRoot = req.user.id === 1;
    const invoice = db.prepare('SELECT i.* FROM invoices i JOIN users u ON i.user_id = u.id WHERE i.id = ?' + (isRoot ? '' : ' AND u.managed_by = ?')).get(...(isRoot ? [req.params.id] : [req.params.id, req.user.id]));
    if (!invoice) return res.status(404).json({ error: 'Invoice not found or access denied' });

    const user = db.prepare('SELECT id, name, email, phone, bank_detail, address FROM users WHERE id = ?').get(invoice.user_id);
    if (!user || !user.email) return res.status(400).json({ error: 'User email not found' });

    const transaction = invoice.transaction_id
      ? db.prepare('SELECT * FROM transactions WHERE id = ?').get(invoice.transaction_id)
      : null;

    const html = buildInvoiceHTML(invoice, user, transaction);

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      debug: true,
      logger: true
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: user.email,
      subject: `Invoice ${invoice.invoice_number} — BC Investment Group`,
      html: html,
    });

    res.json({ message: 'Invoice sent successfully' });
  } catch (err) {
    console.error('Send invoice email error:', err);
    res.status(500).json({ error: 'Failed to send email: ' + err.message });
  }
});

// GET /api/admin/system/users — Global users list (Root only)
router.get('/system/users', (req, res) => {
  try {
    if (req.user.id !== 1) return res.status(403).json({ error: 'Root access required' });
    
    const db = getDb();
    const users = db.prepare(`
      SELECT u.id, u.unique_id, u.email, u.name, u.role, u.balance, u.status, u.created_at, u.managed_by,
             m.name as moderator_name
      FROM users u
      LEFT JOIN users m ON u.managed_by = m.id
      ORDER BY u.created_at DESC
    `).all();
    
    res.json({ users });
  } catch (err) {
    console.error('Get global users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});


// ============================================
// ADMIN MANAGEMENT (ROOT ONLY)
// ============================================

// GET /api/admin/sub-admins — List all admins (Adam, Hawa, etc.)
router.get('/sub-admins', (req, res) => {
  try {
    const db = getDb();
    const isRoot = req.user.id === 1;
    
    // Isolation: Sub-admins only see themselves. Root sees all.
    let query = "SELECT id, unique_id, email, name, status, admin_active, created_at FROM users WHERE role = 'admin'";
    const params = [];
    
    if (isRoot) {
      query += " AND id != 1"; // Root sees all EXCEPT root (self)
    } else {
      query += " AND id = ?"; // Sub-admin ONLY sees self
      params.push(req.user.id);
    }
    
    const admins = db.prepare(query).all(...params);
    
    // Add stats for each admin
    const adminsWithStats = admins.map(admin => {
      const userCount = db.prepare('SELECT COUNT(*) as count FROM users WHERE managed_by = ?').get(admin.id).count;
      return { ...admin, userCount };
    });
    
    res.json({ admins: adminsWithStats });
  } catch (err) {
    console.error('Get sub-admins error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/sub-admins/:id/toggle — Toggle access (ON/OFF)
router.post('/sub-admins/:id/toggle', (req, res) => {
  if (req.user.id !== 1) return res.status(403).json({ error: 'Unauthorized' });
  try {
    const { id } = req.params;
    const { active } = req.body; // 1 or 0
    const db = getDb();
    
    db.prepare('UPDATE users SET admin_active = ? WHERE id = ? AND role = \'admin\' AND id != 1').run(active ? 1 : 0, id);
    
    res.json({ success: true, active });
  } catch (err) {
    console.error('Toggle admin error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', (req, res) => {
  try {
    const db = getDb();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;
    const filter = req.query.filter || '';

    let whereClause = '';
    let params = [];
    
    if (filter) {
      whereClause = 'WHERE action LIKE ? OR entity_type LIKE ? OR details LIKE ? OR actor_name LIKE ?';
      const q = `%${filter}%`;
      params = [q, q, q, q];
    }

    const total = db.prepare(`SELECT COUNT(*) as count FROM audit_logs ${whereClause}`).get(...params).count;
    
    const logs = db.prepare(`
      SELECT * FROM audit_logs ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, limit, offset);

    res.json({
      logs,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (err) {
    console.error('Audit logs error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
