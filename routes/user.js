const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// All user routes require authentication
router.use(authenticateToken);

// GET /api/user/dashboard
router.get('/dashboard', (req, res) => {
  try {
    const db = getDb();

    const user = db.prepare('SELECT id, email, name, role, balance, status, created_at FROM users WHERE id = ?').get(req.user.id);

    const recentTransactions = db.prepare(`
      SELECT * FROM transactions
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 10
    `).all(req.user.id);

    const totalDeposits = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total FROM transactions
      WHERE user_id = ? AND type = 'deposit' AND status = 'completed'
    `).get(req.user.id).total;

    const totalWithdrawals = db.prepare(`
      SELECT COALESCE(SUM(amount), 0) as total FROM transactions
      WHERE user_id = ? AND type = 'withdrawal' AND status = 'completed'
    `).get(req.user.id).total;

    const pendingCount = db.prepare(`
      SELECT COUNT(*) as count FROM transactions
      WHERE user_id = ? AND status = 'pending'
    `).get(req.user.id).count;

    res.json({
      user,
      recentTransactions,
      stats: {
        totalDeposits,
        totalWithdrawals,
        pendingCount
      }
    });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/user/transactions
router.get('/transactions', (req, res) => {
  try {
    const { type, status, page = 1, limit = 20 } = req.query;
    const db = getDb();

    let query = 'SELECT * FROM transactions WHERE user_id = ?';
    const params = [req.user.id];

    if (type) {
      query += ' AND type = ?';
      params.push(type);
    }
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const offset = (parseInt(page) - 1) * parseInt(limit);
    query += ' LIMIT ? OFFSET ?';
    params.push(parseInt(limit), offset);

    const transactions = db.prepare(query).all(...params);

    // Count
    let countQuery = 'SELECT COUNT(*) as count FROM transactions WHERE user_id = ?';
    const countParams = [req.user.id];
    if (type) {
      countQuery += ' AND type = ?';
      countParams.push(type);
    }
    if (status) {
      countQuery += ' AND status = ?';
      countParams.push(status);
    }
    const total = db.prepare(countQuery).get(...countParams).count;

    res.json({ transactions, total, page: parseInt(page), limit: parseInt(limit) });
  } catch (err) {
    console.error('Get transactions error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/user/deposit
router.post('/deposit', (req, res) => {
  try {
    const { amount, payment_method = 'manual', note } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'Valid deposit amount is required' });
    }

    const amountCents = Math.round(parseFloat(amount) * 100);
    if (amountCents < 100) {
      return res.status(400).json({ error: 'Minimum deposit is MYR 1.00' });
    }

    const db = getDb();

    const result = db.prepare(`
      INSERT INTO transactions (user_id, type, amount, status, payment_method, note)
      VALUES (?, 'deposit', ?, 'pending', ?, ?)
    `).run(req.user.id, amountCents, payment_method, note || 'Deposit request');

    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      transaction,
      message: 'Deposit request submitted. Awaiting admin approval.'
    });
  } catch (err) {
    console.error('Deposit error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/user/withdraw
router.post('/withdraw', (req, res) => {
  try {
    const { amount, note } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'Valid withdrawal amount is required' });
    }

    const amountCents = Math.round(parseFloat(amount) * 100);
    if (amountCents < 100) {
      return res.status(400).json({ error: 'Minimum withdrawal is MYR 1.00' });
    }

    const db = getDb();
    const user = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);

    if (user.balance < amountCents) {
      return res.status(400).json({ error: 'Insufficient balance' });
    }

    const result = db.prepare(`
      INSERT INTO transactions (user_id, type, amount, status, payment_method, note)
      VALUES (?, 'withdrawal', ?, 'pending', 'manual', ?)
    `).run(req.user.id, amountCents, note || 'Withdrawal request');

    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      transaction,
      message: 'Withdrawal request submitted. Awaiting admin approval.'
    });
  } catch (err) {
    console.error('Withdraw error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
