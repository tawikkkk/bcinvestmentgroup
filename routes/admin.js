const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../database/init');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(authenticateToken, requireAdmin);

// GET /api/admin/stats
router.get('/stats', (req, res) => {
  try {
    const db = getDb();

    const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users WHERE role = ?').get('user').count;
    const activeUsers = db.prepare('SELECT COUNT(*) as count FROM users WHERE role = ? AND status = ?').get('user', 'active').count;
    const totalBalance = db.prepare('SELECT COALESCE(SUM(balance), 0) as total FROM users WHERE role = ?').get('user').total;
    const pendingTransactions = db.prepare('SELECT COUNT(*) as count FROM transactions WHERE status = ?').get('pending').count;
    const totalDeposits = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'deposit' AND status = 'completed'").get().total;
    const totalWithdrawals = db.prepare("SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'withdrawal' AND status = 'completed'").get().total;

    res.json({
      totalUsers,
      activeUsers,
      totalBalance,
      pendingTransactions,
      totalDeposits,
      totalWithdrawals
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  try {
    const db = getDb();
    const users = db.prepare(`
      SELECT id, email, name, role, balance, status, created_at
      FROM users
      ORDER BY created_at DESC
    `).all();
    res.json({ users });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/users
router.post('/users', (req, res) => {
  try {
    const { email, name, password, role = 'user' } = req.body;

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

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db.prepare(`
      INSERT INTO users (email, name, password_hash, role, balance, status)
      VALUES (?, ?, ?, ?, 0, 'active')
    `).run(email.toLowerCase().trim(), name.trim(), passwordHash, role);

    const user = db.prepare('SELECT id, email, name, role, balance, status, created_at FROM users WHERE id = ?').get(result.lastInsertRowid);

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
    const { email, name, status, password } = req.body;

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
      updates.push('status = ?');
      values.push(status);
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
    res.json({ user: updatedUser });
  } catch (err) {
    console.error('Update user error:', err);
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

// GET /api/admin/transactions
router.get('/transactions', (req, res) => {
  try {
    const { status, type, user_id, page = 1, limit = 50 } = req.query;
    const db = getDb();

    let query = `
      SELECT t.*, u.name as user_name, u.email as user_email,
             p.name as processor_name
      FROM transactions t
      JOIN users u ON t.user_id = u.id
      LEFT JOIN users p ON t.processed_by = p.id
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

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.created_at DESC';

    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const transactions = db.prepare(query).all(...params);

    // Get total count
    let countQuery = 'SELECT COUNT(*) as count FROM transactions t';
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

    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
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

    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
    if (!transaction) {
      return res.status(404).json({ error: 'Transaction not found' });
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

module.exports = router;
