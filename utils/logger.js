const { getDb } = require('../database/init');

/**
 * Centrally log administrative or critical actions to the audit_logs table.
 * @param {Object} req - The Express request object (to extract user and IP)
 * @param {string} action - The action name (e.g., 'user_created', 'message_deleted')
 * @param {string} entityType - The type of object affected ('user', 'transaction', 'chat_message')
 * @param {number|string} entityId - The ID of the affected object
 * @param {string} details - Detailed description of the action
 */
function auditLog(req, action, entityType, entityId, details) {
  try {
    const db = getDb();
    db.prepare(`
      INSERT INTO audit_logs (action, entity_type, entity_id, actor_id, actor_name, details, ip_address)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      action,
      entityType || null,
      entityId || null,
      req.user ? req.user.id : null,
      req.user ? req.user.name : 'System',
      details || null,
      req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || null
    );
  } catch (e) {
    console.error('[AuditLog] Error:', e.message);
  }
}

module.exports = { auditLog };
