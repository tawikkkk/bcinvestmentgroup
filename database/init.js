const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'data', 'investment.db');

let db;

function getDb() {
  if (!db) {
    const fs = require('fs');
    const dataDir = path.join(__dirname, '..', 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
  }
  return db;
}

function initializeDatabase() {
  const db = getDb();

  // Create users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'user')),
      balance INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
      phone TEXT,
      bank_detail TEXT,
      address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safely alter existing table to add new columns (wrap in try-catch to ignore if they already exist)
  try { db.exec(`ALTER TABLE users ADD COLUMN phone TEXT`); } catch (e) {}
  try { db.exec(`ALTER TABLE users ADD COLUMN bank_detail TEXT`); } catch (e) {}
  try { db.exec(`ALTER TABLE users ADD COLUMN address TEXT`); } catch (e) {}
  try { db.exec(`ALTER TABLE users ADD COLUMN managed_by INTEGER DEFAULT 1`); } catch (e) {}
  try { db.exec(`ALTER TABLE users ADD COLUMN admin_active INTEGER DEFAULT 1`); } catch (e) {}
  try { db.exec(`ALTER TABLE users ADD COLUMN last_seen DATETIME`); } catch (e) {}

  // Create transactions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('deposit', 'withdrawal', 'adjustment', 'profit')),
      amount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected', 'completed')),
      payment_method TEXT DEFAULT 'manual' CHECK(payment_method IN ('stripe', 'billplz', 'manual')),
      payment_ref TEXT,
      note TEXT,
      processed_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (processed_by) REFERENCES users(id)
    )
  `);

  // Migration: Update transactions table CHECK constraint if needed
  try {
    const tableInfo = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='transactions'").get();
    if (tableInfo && !tableInfo.sql.includes("'profit'")) {
      console.log('Migrating transactions table to include "profit" type...');
      db.transaction(() => {
        db.exec(`ALTER TABLE transactions RENAME TO transactions_old`);
        db.exec(`
          CREATE TABLE transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('deposit', 'withdrawal', 'adjustment', 'profit')),
            amount INTEGER NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected', 'completed')),
            payment_method TEXT DEFAULT 'manual' CHECK(payment_method IN ('stripe', 'billplz', 'manual')),
            payment_ref TEXT,
            note TEXT,
            processed_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (processed_by) REFERENCES users(id)
          )
        `);
        db.exec(`INSERT INTO transactions SELECT * FROM transactions_old`);
        db.exec(`DROP TABLE transactions_old`);
      })();
      console.log('✅ transactions table migrated');
    }
  } catch (e) {
    console.error('Migration error:', e);
  }

  // Create index for faster queries
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_status ON transactions(status);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
  `);

  // Create audit_logs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      actor_id INTEGER,
      actor_name TEXT,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action)`);

  // Create invoices table
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE NOT NULL,
      transaction_id INTEGER,
      user_id INTEGER NOT NULL,
      items TEXT NOT NULL DEFAULT '[]',
      subtotal INTEGER NOT NULL DEFAULT 0,
      total INTEGER NOT NULL DEFAULT 0,
      notes TEXT,
      created_by INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    )
  `);

  // Migration: Add token column to invoices
  try {
    db.exec(`ALTER TABLE invoices ADD COLUMN token TEXT`);
    db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_token ON invoices(token)`);
    
    // Populate existing invoices with tokens
    const crypto = require('crypto');
    const rows = db.prepare('SELECT id FROM invoices WHERE token IS NULL').all();
    const update = db.prepare('UPDATE invoices SET token = ? WHERE id = ?');
    for (const row of rows) {
      update.run(crypto.randomBytes(16).toString('hex'), row.id);
    }
  } catch (e) {
    // Column already exists or other non-fatal error
  }


  // Migration: Add reset columns to users
  try {
    const tableInfo = db.prepare("PRAGMA table_info(users)").all();
    if (!tableInfo.some(col => col.name === 'reset_token')) {
      console.log('Migrating users table to include "reset_token" columns...');
      db.exec(`ALTER TABLE users ADD COLUMN reset_token TEXT`);
      db.exec(`ALTER TABLE users ADD COLUMN reset_expires DATETIME`);
    }
  } catch (e) {
    console.error('reset_token migration error:', e);
  }

  // Migration: Add unique_id column to users
  try {
    const tableInfo = db.prepare("PRAGMA table_info(users)").all();
    if (!tableInfo.some(col => col.name === 'unique_id')) {
      console.log('Migrating users table to include "unique_id" column...');
      db.exec(`ALTER TABLE users ADD COLUMN unique_id TEXT`);
      db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_unique_id ON users(unique_id)`);
      
      // Backfill unique IDs for existing users
      const crypto = require('crypto');
      const generateUniqueId = () => {
        // 6-character uppercase alphanumeric
        return crypto.randomBytes(3).toString('hex').toUpperCase();
      };

      const rows = db.prepare('SELECT id FROM users WHERE unique_id IS NULL').all();
      const update = db.prepare('UPDATE users SET unique_id = ? WHERE id = ?');
      
      for (const row of rows) {
        let uniqueId;
        let isUnique = false;
        while (!isUnique) {
          uniqueId = generateUniqueId();
          const existing = db.prepare('SELECT id FROM users WHERE unique_id = ?').get(uniqueId);
          if (!existing) isUnique = true;
        }
        update.run(uniqueId, row.id);
      }
      console.log('✅ unique_id backfill complete');
    }
  } catch (e) {
    console.error('unique_id migration error:', e);
  }

  // Create chat_messages table
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER NOT NULL,
      receiver_id INTEGER NOT NULL,
      parent_message_id INTEGER DEFAULT NULL,
      message TEXT,
      file_url TEXT,
      file_name TEXT,
      file_type TEXT,
      is_starred INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sender_id) REFERENCES users(id),
      FOREIGN KEY (receiver_id) REFERENCES users(id),
      FOREIGN KEY (parent_message_id) REFERENCES chat_messages(id)
    )
  `);
  // Create chat_reactions table (DEPENDS ON chat_messages)
  db.exec(`
    CREATE TABLE IF NOT EXISTS chat_reactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      reaction_type TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(message_id, user_id, reaction_type),
      FOREIGN KEY (message_id) REFERENCES chat_messages(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Migration for receiver_id, is_starred, parent_message_id
  try {
    const tableInfo = db.prepare("PRAGMA table_info(chat_messages)").all();
    if (tableInfo.length > 0) {
      if (!tableInfo.find(c => c.name === 'receiver_id')) {
        db.exec("ALTER TABLE chat_messages ADD COLUMN receiver_id INTEGER NOT NULL DEFAULT 1");
      }
      if (!tableInfo.find(c => c.name === 'is_starred')) {
        db.exec("ALTER TABLE chat_messages ADD COLUMN is_starred INTEGER DEFAULT 0");
      }
      if (!tableInfo.find(c => c.name === 'parent_message_id')) {
        db.exec("ALTER TABLE chat_messages ADD COLUMN parent_message_id INTEGER DEFAULT NULL");
      }
      if (!tableInfo.find(c => c.name === 'is_pinned')) {
        db.exec("ALTER TABLE chat_messages ADD COLUMN is_pinned INTEGER DEFAULT 0");
      }
    }
  } catch (e) {
    console.error('chat table migration error:', e);
  }

  // Indices (Safe after migrations)
  db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON chat_messages(created_at DESC)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_messages_starred ON chat_messages(is_starred)`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_chat_reactions_msg_id ON chat_reactions(message_id)`);


  // Seed default admin account if no admin exists
  const adminExists = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');
  if (!adminExists) {
    const passwordHash = bcrypt.hashSync('BCIG@125', 10);
    db.prepare(`
      INSERT INTO users (email, name, password_hash, role, balance, status)
      VALUES (?, ?, ?, 'admin', 0, 'active')
    `).run('admin@bcinvestmentgroup.online', 'System Admin', passwordHash);
    console.log('✅ Default admin created: admin@bcinvestmentgroup.online / BCIG@125');
  }

  // Ensure the default admin credentials match the new requirements
  const defaultAdmin = db.prepare('SELECT id FROM users WHERE id = 1 AND role = ?').get('admin');
  if (defaultAdmin) {
     const passwordHash = bcrypt.hashSync('BCIG@125', 10);
     db.prepare('UPDATE users SET email = ?, password_hash = ? WHERE id = 1').run('admin@bcinvestmentgroup.online', passwordHash);
     console.log('✅ Admin account ensured: admin@bcinvestmentgroup.online');
  }

  console.log('✅ Database initialized successfully');
  return db;
}

module.exports = { getDb, initializeDatabase };
