require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const { initializeDatabase } = require('./database/init');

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

// Initialize database
initializeDatabase();

// Middleware
app.use(cors());

// Stripe webhook needs raw body — must be before express.json()
app.use('/api/payment/stripe/webhook', express.raw({ type: 'application/json' }));

// Parse JSON for all other routes
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/user', require('./routes/user'));
app.use('/api/payment', require('./routes/payment'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// SPA fallback — serve index.html for all non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🚀 Investment System running at http://localhost:${PORT}`);
  console.log(`📧 Default admin: admin@invest.com / admin123\n`);
});
