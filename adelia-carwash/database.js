const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

let db;

function initializeDatabase() {
  const dbPath = path.join(__dirname, '../database.sqlite');
  
  db = new Database(dbPath);
  
  // Create tables if they don't exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      password_hash TEXT
    );

    CREATE TABLE IF NOT EXISTS car_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_jenis_kereta TEXT,
      kategori TEXT,
      harga_default REAL
    );

    CREATE TABLE IF NOT EXISTS service_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_kategori TEXT
    );

    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_service TEXT,
      category_id INTEGER,
      base_harga REAL,
      FOREIGN KEY (category_id) REFERENCES service_categories(id)
    );

    CREATE TABLE IF NOT EXISTS workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT,
      no_phone TEXT,
      jenis_gaji TEXT,
      gaji_per_kereta REAL,
      gaji_bulanan REAL,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      service_type TEXT,
      car_type_id INTEGER,
      total_price REAL,
      payment_method TEXT,
      carpet_size TEXT,
      carpet_thickness TEXT,
      measurement_sqft REAL,
      delivery_method TEXT,
      FOREIGN KEY (car_type_id) REFERENCES car_types(id)
    );

    CREATE TABLE IF NOT EXISTS transaction_services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER,
      service_id INTEGER,
      price_at_time REAL,
      quantity INTEGER,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id),
      FOREIGN KEY (service_id) REFERENCES services(id)
    );

    CREATE TABLE IF NOT EXISTS transaction_workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id INTEGER,
      worker_id INTEGER,
      FOREIGN KEY (transaction_id) REFERENCES transactions(id),
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    );

    CREATE TABLE IF NOT EXISTS stocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      jenis TEXT,
      quantity REAL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS salary_adjustments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER,
      amount REAL,
      type TEXT,
      remarks TEXT,
      month INTEGER,
      year INTEGER,
      date DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    );
  `);

  // Ensure default admin
  const admin = db.prepare('SELECT * FROM admins LIMIT 1').get();
  if (!admin) {
    const hash = bcrypt.hashSync('Cilan@3323', 10);
    db.prepare('INSERT INTO admins (email, password_hash) VALUES (?, ?)').run('cilan@admin.com', hash);
  }

  // Ensure default stocks
  const shampoo = db.prepare("SELECT * FROM stocks WHERE jenis = 'shampoo'").get();
  if (!shampoo) {
    db.prepare("INSERT INTO stocks (jenis, quantity) VALUES ('shampoo', 100)").run();
  }
}

function getDb() {
  if (!db) initializeDatabase();
  return db;
}

module.exports = {
  initializeDatabase,
  getDb
};
