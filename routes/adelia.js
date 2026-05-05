const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { getDb } = require('../adelia-carwash/database');

// --- Authentication ---
router.post('/login', (req, res) => {
  const { email, password } = req.body;
  const db = getDb();
  const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
  
  if (admin && bcrypt.compareSync(password, admin.password_hash)) {
    // For simplicity without full JWT overhead in this standalone part, 
    // we return a simple success. In a real production app, we would issue a JWT.
    res.json({ success: true, user: { email: admin.email } });
  } else {
    res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
});

// --- Car Types ---
router.get('/car-types', (req, res) => {
  const db = getDb();
  const types = db.prepare('SELECT * FROM car_types').all();
  res.json(types);
});

router.post('/car-types', (req, res) => {
  const { nama_jenis_kereta, kategori, harga_default } = req.body;
  const db = getDb();
  const info = db.prepare('INSERT INTO car_types (nama_jenis_kereta, kategori, harga_default) VALUES (?, ?, ?)').run(nama_jenis_kereta, kategori, harga_default);
  res.json({ id: info.lastInsertRowid, success: true });
});

router.put('/car-types/:id', (req, res) => {
  const { nama_jenis_kereta, kategori, harga_default } = req.body;
  const db = getDb();
  db.prepare('UPDATE car_types SET nama_jenis_kereta = ?, kategori = ?, harga_default = ? WHERE id = ?').run(nama_jenis_kereta, kategori, harga_default, req.params.id);
  res.json({ success: true });
});

router.delete('/car-types/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM car_types WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// --- Categories ---
router.get('/categories', (req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM service_categories').all());
});

router.post('/categories', (req, res) => {
  const { nama_kategori } = req.body;
  const db = getDb();
  const info = db.prepare('INSERT INTO service_categories (nama_kategori) VALUES (?)').run(nama_kategori);
  res.json({ id: info.lastInsertRowid, success: true });
});

router.put('/categories/:id', (req, res) => {
  const { nama_kategori } = req.body;
  const db = getDb();
  db.prepare('UPDATE service_categories SET nama_kategori = ? WHERE id = ?').run(nama_kategori, req.params.id);
  res.json({ success: true });
});

router.delete('/categories/:id', (req, res) => {
  const db = getDb();
  // Check if any services use this category first? For now simple delete.
  db.prepare('DELETE FROM service_categories WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// --- Services ---
router.get('/services', (req, res) => {
  const db = getDb();
  const services = db.prepare(`
    SELECT s.*, c.nama_kategori as category_name 
    FROM services s 
    JOIN service_categories c ON s.category_id = c.id
  `).all();
  res.json(services);
});

router.post('/services', (req, res) => {
  const { nama_service, category_id, base_harga } = req.body;
  const db = getDb();
  const info = db.prepare('INSERT INTO services (nama_service, category_id, base_harga) VALUES (?, ?, ?)').run(nama_service, category_id, base_harga);
  res.json({ id: info.lastInsertRowid, success: true });
});

router.put('/services/:id', (req, res) => {
  const { nama_service, category_id, base_harga } = req.body;
  const db = getDb();
  db.prepare('UPDATE services SET nama_service = ?, category_id = ?, base_harga = ? WHERE id = ?')
    .run(nama_service, category_id, base_harga, req.params.id);
  res.json({ success: true });
});

router.delete('/services/:id', (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM services WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// --- Workers ---
router.get('/workers', (req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM workers WHERE active = 1').all());
});

router.post('/workers', (req, res) => {
  const { nama, no_phone, jenis_gaji, gaji_per_kereta, gaji_bulanan } = req.body;
  const db = getDb();
  const info = db.prepare('INSERT INTO workers (nama, no_phone, jenis_gaji, gaji_per_kereta, gaji_bulanan) VALUES (?, ?, ?, ?, ?)').run(nama, no_phone, jenis_gaji, gaji_per_kereta, gaji_bulanan);
  res.json({ id: info.lastInsertRowid, success: true });
});

router.put('/workers/:id', (req, res) => {
  const { nama, no_phone, jenis_gaji, gaji_per_kereta, gaji_bulanan, active } = req.body;
  const db = getDb();
  db.prepare('UPDATE workers SET nama = ?, no_phone = ?, jenis_gaji = ?, gaji_per_kereta = ?, gaji_bulanan = ?, active = ? WHERE id = ?')
    .run(nama, no_phone, jenis_gaji, gaji_per_kereta, gaji_bulanan, active !== undefined ? active : 1, req.params.id);
  res.json({ success: true });
});

router.delete('/workers/:id', (req, res) => {
  const db = getDb();
  // Soft delete
  db.prepare('UPDATE workers SET active = 0 WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// --- Transactions ---
router.get('/transactions', (req, res) => {
  const db = getDb();
  const transactions = db.prepare(`
    SELECT t.*, ct.nama_jenis_kereta
    FROM transactions t
    JOIN car_types ct ON t.car_type_id = ct.id
    ORDER BY t.date DESC
  `).all();
  
  // Get services and workers for each transaction
  transactions.forEach(t => {
    t.services = db.prepare(`
      SELECT ts.*, s.nama_service 
      FROM transaction_services ts
      JOIN services s ON ts.service_id = s.id
      WHERE ts.transaction_id = ?
    `).all(t.id);

    t.workers = db.prepare(`
      SELECT w.nama
      FROM transaction_workers tw
      JOIN workers w ON tw.worker_id = w.id
      WHERE tw.transaction_id = ?
    `).all(t.id);
  });
  
  res.json(transactions);
});

router.post('/transactions', (req, res) => {
  const { 
    service_type, car_type_id, worker_ids, services, total_price, payment_method,
    carpet_size, carpet_thickness, measurement_sqft, delivery_method 
  } = req.body;
  const db = getDb();
  
  const transaction = db.transaction(() => {
    // 1. Insert transaction with new categories
    const info = db.prepare(`
      INSERT INTO transactions (
        service_type, car_type_id, total_price, payment_method,
        carpet_size, carpet_thickness, measurement_sqft, delivery_method
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      service_type || 'Carwash',
      car_type_id || null, 
      total_price, 
      payment_method || 'Cash',
      carpet_size || null,
      carpet_thickness || null,
      measurement_sqft || null,
      delivery_method || null
    );
    
    const transactionId = info.lastInsertRowid;
    
    // 2. Insert workers
    const insertWorker = db.prepare(`
      INSERT INTO transaction_workers (transaction_id, worker_id)
      VALUES (?, ?)
    `);
    for (const wid of worker_ids) {
      insertWorker.run(transactionId, wid);
    }
    
    // 3. Insert services (only if Carwash or specifically selected)
    if (services && services.length > 0) {
      const insertService = db.prepare(`
        INSERT INTO transaction_services (transaction_id, service_id, price_at_time, quantity)
        VALUES (?, ?, ?, ?)
      `);
      for (const s of services) {
        insertService.run(transactionId, s.id, s.price, s.quantity || 1);
      }
    }
    
    // 4. Simple stock deduction for carwash
    if (service_type === 'Carwash') {
      db.prepare("UPDATE stocks SET quantity = quantity - 0.1 WHERE jenis = 'shampoo'").run();
    }
    
    return transactionId;
  });
  
  const id = transaction();
  res.json({ id, success: true });
});

// --- Dashboard Stats ---
router.get('/stats', (req, res) => {
  const db = getDb();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  
  const totalSalesMonth = db.prepare('SELECT SUM(total_price) as total FROM transactions WHERE date >= ?').get(monthStart).total || 0;
  const totalCarsMonth = db.prepare('SELECT COUNT(*) as count FROM transactions WHERE date >= ?').get(monthStart).count || 0;
  
  const topService = db.prepare(`
    SELECT s.nama_service, COUNT(*) as count
    FROM transaction_services ts
    JOIN services s ON ts.service_id = s.id
    GROUP BY s.id
    ORDER BY count DESC
    LIMIT 1
  `).get() || { nama_service: 'None', count: 0 };
  
  const topWorker = db.prepare(`
    SELECT w.nama, COUNT(*) as count
    FROM transaction_workers tw
    JOIN workers w ON tw.worker_id = w.id
    GROUP BY w.id
    ORDER BY count DESC
    LIMIT 1
  `).get() || { nama: 'None', count: 0 };

  const salesByService = db.prepare(`
    SELECT s.nama_service as name, COUNT(*) as value
    FROM transaction_services ts
    JOIN services s ON ts.service_id = s.id
    GROUP BY s.id
    ORDER BY value DESC
  `).all();
  
  // Sales by day (last 7 days)
  const salesByDay = db.prepare(`
    SELECT date(date) as day, SUM(total_price) as amount
    FROM transactions
    WHERE date >= date('now', '-7 days')
    GROUP BY day
    ORDER BY day ASC
  `).all();

  res.json({
    totalSalesMonth,
    totalCarsMonth,
    topService,
    topWorker,
    salesByDay
  });
});

// --- Stocks ---
router.get('/stocks', (req, res) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM stocks').all());
});

router.put('/stocks/:id', (req, res) => {
  const { quantity } = req.body;
  const db = getDb();
  db.prepare('UPDATE stocks SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(quantity, req.params.id);
  res.json({ success: true });
});

// --- Salary Calculation ---
router.get('/reports/salaries', (req, res) => {
  const db = getDb();
  const { month, year } = req.query; // Expecting Format: month=04, year=2026
  
  let dateFilter = '';
  let params = [];
  
  if (month && year) {
    dateFilter = "AND strftime('%m', t.date) = ? AND strftime('%Y', t.date) = ?";
    params = [month.toString().padStart(2, '0'), year.toString()];
  }

  const workers = db.prepare('SELECT * FROM workers').all();
  const report = workers.map(w => {
    const carsCountQuery = `
      SELECT COUNT(*) as count 
      FROM transaction_workers tw
      JOIN transactions t ON tw.transaction_id = t.id
      WHERE tw.worker_id = ? ${dateFilter}
    `;
    const cars = db.prepare(carsCountQuery).get(w.id, ...params).count;

    if (w.jenis_gaji === 'bulanan') {
      const adjustments = db.prepare(`SELECT SUM(CASE WHEN type='Bonus' THEN amount ELSE -amount END) as adj FROM salary_adjustments WHERE worker_id = ? AND month = ? AND year = ?`).get(w.id, parseInt(month), parseInt(year))?.adj || 0;
      return {
        id: w.id,
        nama: w.nama,
        type: 'Monthly',
        active: w.active,
        cars_handled: cars,
        total_salary: w.gaji_bulanan + adjustments
      };
    } else {
      const adjustments = db.prepare(`SELECT SUM(CASE WHEN type='Bonus' THEN amount ELSE -amount END) as adj FROM salary_adjustments WHERE worker_id = ? AND month = ? AND year = ?`).get(w.id, parseInt(month), parseInt(year))?.adj || 0;
      return {
        id: w.id,
        nama: w.nama,
        active: w.active,
        type: 'Commission',
        cars_handled: cars,
        total_salary: (cars * w.gaji_per_kereta) + adjustments
      };
    }
  });
  res.json(report);
});

// --- Salary Adjustments ---
router.post('/salary_adjustments', (req, res) => {
  const { worker_id, amount, type, remarks, month, year } = req.body;
  const db = getDb();
  db.prepare(`
    INSERT INTO salary_adjustments (worker_id, amount, type, remarks, month, year)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(worker_id, amount, type, remarks, month, year);
  res.json({ success: true });
});

module.exports = router;
