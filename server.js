require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const { initializeDatabase } = require('./database/init');
const carwashDb = require('./adelia-carwash/database');
const whatsappService = require('./services/whatsapp');
const { generateInvoicePDF } = require('./services/pdfGenerator');

const app = express();
const PORT = process.env.PORT || 3000;

// Auto-detect BASE_URL for deployment platforms
if (!process.env.BASE_URL || process.env.BASE_URL === 'http://localhost:3000') {
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    process.env.BASE_URL = `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`;
  } else if (process.env.RENDER_EXTERNAL_URL) {
    process.env.BASE_URL = process.env.RENDER_EXTERNAL_URL;
  } else {
    process.env.BASE_URL = `http://localhost:${PORT}`;
  }
}

// Initialize databases
initializeDatabase();
carwashDb.initializeDatabase();


// WhatsApp Bot is initialized on-demand from Admin Portal (not on startup)

// Middleware
app.use(cors());

// Parse JSON for all other routes
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/user', require('./routes/user'));
app.use('/api/admin/chat', require('./routes/chat'));
app.use('/api/adelia', require('./routes/adelia')); // I'll rename my file to match or just use require('./adelia-carwash/routes')


// --- WhatsApp Bot Routes ---
const { authenticateToken, requireAdmin } = require('./middleware/auth');

app.get('/api/admin/whatsapp/status', authenticateToken, requireAdmin, (req, res) => {
  res.json(whatsappService.getStatus());
});

app.post('/api/admin/whatsapp/init', authenticateToken, requireAdmin, async (req, res) => {
  await whatsappService.initialize();
  res.json({ success: true, message: 'Bot initialization started' });
});

app.post('/api/admin/whatsapp/disconnect', authenticateToken, requireAdmin, async (req, res) => {
  await whatsappService.disconnect();
  res.json({ success: true, message: 'Bot disconnected' });
});

app.post('/api/admin/whatsapp/send-invoice', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { token, phone, message } = req.body;
    if (!token || !phone) return res.status(400).json({ error: 'Token and phone are required' });

    const { getDb } = require('./database/init');
    const db = getDb();
    const invoice = db.prepare('SELECT * FROM invoices WHERE token = ?').get(token);
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(invoice.user_id);
    const items = JSON.parse(invoice.items);

    // 1. Generate PDF (Pure JS, no browser needed!)
    const pdfBuffer = await generateInvoicePDF(invoice, user, items);

    // 2. Send via WhatsApp
    await whatsappService.sendInvoice(phone, message, pdfBuffer, `Invoice_${invoice.invoice_number}.pdf`);

    res.json({ success: true });
  } catch (err) {
    console.error('WhatsApp send error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Public invoice view (no auth required — for PDF download/print)
app.get('/api/invoice/:token', (req, res) => {
  try {
    const { getDb } = require('./database/init');
    const db = getDb();
    const invoice = db.prepare('SELECT * FROM invoices WHERE token = ?').get(req.params.token);
    if (!invoice) return res.status(404).send('Invoice not found. Invalid or expired link.');

    const user = db.prepare('SELECT id, name, email, phone, bank_detail, address FROM users WHERE id = ?').get(invoice.user_id);
    const transaction = invoice.transaction_id
      ? db.prepare('SELECT * FROM transactions WHERE id = ?').get(invoice.transaction_id)
      : null;

    const items = JSON.parse(invoice.items);
    const companyName = process.env.COMPANY_NAME || 'BC INVESTMENT GROUP LIMITED';
    const companyAddress = (process.env.COMPANY_ADDRESS || '').replace(/,\s*/g, '<br>');
    const companyLicense = process.env.COMPANY_LICENSE || '';
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Playfair+Display:wght@700&display=swap');
  
  :root { --primary: #1a1a2e; --accent: #7c6dd8; --text: #333; --muted: #666; --border: #eee; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Inter', sans-serif; color: var(--text); line-height: 1.5; background: #f4f7f6; padding: 40px 20px; }
  
  .invoice-container { max-width: 850px; margin: 0 auto; background: #fff; box-shadow: 0 10px 30px rgba(0,0,0,0.05); border-radius: 2px; position: relative; overflow: hidden; min-height: 1100px; display: flex; flex-direction: column; }
  .accent-bar { height: 6px; background: linear-gradient(90deg, var(--primary), var(--accent)); width: 100%; }
  
  /* Status Badge */
  .status-badge { position: absolute; top: 40px; right: -40px; transform: rotate(45deg); background: #22c55e; color: white; padding: 8px 50px; font-size: 12px; font-weight: 700; letter-spacing: 2px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); z-index: 10; }

  header { padding: 60px 60px 40px; display: flex; justify-content: space-between; align-items: flex-start; }
  .brand-section h1 { font-family: 'Playfair Display', serif; font-size: 28px; color: var(--primary); margin-bottom: 8px; }
  .brand-section p { font-size: 12px; color: var(--muted); line-height: 1.6; }
  
  .meta-section { text-align: right; }
  .meta-section h2 { font-size: 48px; font-weight: 700; color: #f0f0f0; margin-bottom: -10px; letter-spacing: -2px; }
  .meta-grid { display: grid; grid-template-columns: auto auto; gap: 8px 20px; text-align: left; margin-top: 15px; }
  .meta-item label { font-size: 10px; text-transform: uppercase; color: var(--muted); display: block; letter-spacing: 1px; }
  .meta-item span { font-size: 13px; font-weight: 600; color: var(--primary); }

  .parties { padding: 0 60px 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; }
  .party-box h3 { font-size: 11px; text-transform: uppercase; color: var(--accent); letter-spacing: 1.5px; margin-bottom: 12px; border-bottom: 1px solid var(--border); padding-bottom: 6px; }
  .party-name { font-size: 16px; font-weight: 700; color: var(--primary); margin-bottom: 4px; }
  .party-details { font-size: 12px; color: var(--muted); line-height: 1.6; }

  .items-table { padding: 0 60px; flex: 1; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; padding: 12px 15px; font-size: 11px; text-transform: uppercase; color: var(--muted); border-bottom: 2px solid var(--primary); letter-spacing: 1px; }
  td { padding: 18px 15px; font-size: 13px; border-bottom: 1px solid var(--border); }
  .td-amount { text-align: right; font-weight: 600; }
  .td-desc { color: var(--primary); font-weight: 500; }
  
  footer { padding: 40px 60px 60px; }
  .summary-section { display: flex; justify-content: flex-end; margin-bottom: 40px; }
  .total-box { background: var(--primary); color: white; padding: 25px 35px; min-width: 300px; text-align: right; border-radius: 4px; }
  .total-label { font-size: 11px; text-transform: uppercase; opacity: 0.7; letter-spacing: 2px; margin-bottom: 8px; }
  .total-amount { font-size: 32px; font-weight: 700; }
  .total-currency { font-size: 16px; font-weight: 400; opacity: 0.8; margin-right: 4px; }

  .notes-section { font-size: 12px; color: var(--muted); line-height: 1.6; border-top: 1px solid var(--border); padding-top: 30px; }
  .footer-bottom { margin-top: 40px; text-align: center; font-size: 10px; color: #aaa; text-transform: uppercase; letter-spacing: 2px; }

  @media print {
    body { background: white; padding: 0; }
    .invoice-container { box-shadow: none; border: none; width: 100%; }
    .status-badge { -webkit-print-color-adjust: exact; }
  }
</style>
</head>
<body>
  <div class="invoice-container">
    <div class="accent-bar"></div>
    <div class="status-badge">PAID</div>
    
    <header>
      <div class="brand-section">
        <h1>${companyName}</h1>
        <p>${companyAddress}<br>License: ${companyLicense}</p>
      </div>
      <div class="meta-section">
        <h2>INVOICE</h2>
        <div class="meta-grid">
          <div class="meta-item"><label>Number</label><span>${invoice.invoice_number}</span></div>
          <div class="meta-item"><label>Date</label><span>${new Date(invoice.created_at).toLocaleDateString('en-MY', { day: '2-digit', month: 'short', year: 'numeric' })}</span></div>
        </div>
      </div>
    </header>

    <div class="parties">
      <div class="party-box">
        <h3>Billed To</h3>
        <div class="party-name">${user.name}</div>
        <div class="party-details">${user.email}${user.phone ? '<br>' + user.phone : ''}${user.address ? '<br>' + user.address : ''}</div>
      </div>
      <div class="party-box">
        <h3>Payment Details</h3>
        <div class="party-details">
          <strong>Transaction ID:</strong> ${invoice.invoice_number.replace('INV-', 'TX-')}<br>
          <strong>Payment Method:</strong> ${transaction ? transaction.payment_method : 'Manual Bank Transfer'}<br>
          <strong>Reference:</strong> ${invoice.invoice_number}
        </div>
      </div>
    </div>

    <div class="items-table">
      <table>
        <thead>
          <tr>
            <th style="width: 60px;">#</th>
            <th>Description</th>
            <th style="text-align: right; width: 180px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item, i) => `
            <tr>
              <td>${(i + 1).toString().padStart(2, '0')}</td>
              <td class="td-desc">${item.description}</td>
              <td class="td-amount">MYR ${ (item.amount / 100).toLocaleString('en-MY', { minimumFractionDigits: 2 }) }</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <footer>
      <div class="summary-section">
        <div class="total-box">
          <div class="total-label">Total Paid Amount</div>
          <div class="total-amount"><span class="total-currency">MYR</span>${(invoice.total / 100).toLocaleString('en-MY', { minimumFractionDigits: 2 })}</div>
        </div>
      </div>

      <div class="notes-section">
        <strong>Notes & Instructions:</strong><br>
        ${invoice.notes || 'This is a computer-generated receipt. No signature is required. Thank you for your continued trust in BC Investment Group.'}
      </div>

      <div class="footer-bottom">
        ${companyName} · Official Financial Document · Support: support@bcinvestmentgroup.online
      </div>
    </footer>
  </div>
</body>
</html>`;



    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Disposition', `attachment; filename=Invoice-${invoice.invoice_number}.html`);
    res.send(html);
  } catch (err) {
    console.error('Public invoice error:', err);
    res.status(500).send('Internal server error');
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Carwash Dashboard — SPA Wildcard fallback
// Static assets are now served from the main /public/adelia-detailing folder
app.get(['/adelia-detailing', '/adelia-detailing/*'], (req, res) => {
  if (req.path.includes('.') && !req.path.endsWith('.html')) {
    return res.status(404).send('Asset not found');
  }
  res.sendFile(path.join(__dirname, 'public', 'adelia-detailing', 'index.html'));
});

// SPA fallback — serve index.html for all non-API and non-carwash routes
app.get('*', (req, res) => {
  // If it's a file request, don't serve index.html
  if (req.path.includes('.')) return res.status(404).send('Not found');
  
  if (!req.path.startsWith('/api') && !req.path.startsWith('/adelia-detailing')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Investment System running at http://localhost:${PORT}`);
  console.log(`📧 Default admin: admin@bcinvestmentgroup.online / BCIG@125\n`);
});
