const express = require('express');
const { getDb } = require('../database/init');
const { authenticateToken } = require('../middleware/auth');
const crypto = require('crypto');

const router = express.Router();

// Check if payment gateways are configured with real keys
function isStripeConfigured() {
  return process.env.STRIPE_SECRET_KEY &&
    process.env.STRIPE_SECRET_KEY !== 'sk_test_placeholder' &&
    process.env.STRIPE_SECRET_KEY.startsWith('sk_');
}

function isBillplzConfigured() {
  return process.env.BILLPLZ_API_KEY &&
    process.env.BILLPLZ_API_KEY !== 'billplz_placeholder' &&
    process.env.BILLPLZ_COLLECTION_ID &&
    process.env.BILLPLZ_COLLECTION_ID !== 'collection_placeholder';
}

// ===== STRIPE ROUTES =====

// POST /api/payment/stripe/create-session
router.post('/stripe/create-session', authenticateToken, async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'Valid amount is required' });
    }

    const amountCents = Math.round(parseFloat(amount) * 100);

    // Create a pending transaction first
    const db = getDb();
    const result = db.prepare(`
      INSERT INTO transactions (user_id, type, amount, status, payment_method, note)
      VALUES (?, 'deposit', ?, 'pending', 'stripe', 'Stripe payment initiated')
    `).run(req.user.id, amountCents);

    const transactionId = result.lastInsertRowid;

    // ===== SANDBOX SIMULATION MODE =====
    if (!isStripeConfigured()) {
      console.log('⚡ Stripe sandbox simulation mode — no real API key configured');
      const mockSessionId = 'cs_sim_' + crypto.randomBytes(8).toString('hex');

      db.prepare('UPDATE transactions SET payment_ref = ? WHERE id = ?').run(mockSessionId, transactionId);

      const simUrl = `${process.env.BASE_URL}/api/payment/stripe/simulate?session_id=${mockSessionId}&tx_id=${transactionId}&amount=${amountCents}&name=${encodeURIComponent(req.user.name)}&email=${encodeURIComponent(req.user.email)}`;
      return res.json({ url: simUrl, sessionId: mockSessionId, sandbox: true });
    }

    // ===== REAL STRIPE API =====
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency: 'myr',
          product_data: {
            name: 'Investment Deposit',
            description: `Deposit to investment account`,
          },
          unit_amount: amountCents,
        },
        quantity: 1,
      }],
      mode: 'payment',
      success_url: `${process.env.BASE_URL}/api/payment/stripe/success?session_id={CHECKOUT_SESSION_ID}&tx_id=${transactionId}`,
      cancel_url: `${process.env.BASE_URL}/#/dashboard?payment=cancelled`,
      metadata: {
        transaction_id: transactionId.toString(),
        user_id: req.user.id.toString(),
      },
    });

    db.prepare('UPDATE transactions SET payment_ref = ? WHERE id = ?').run(session.id, transactionId);

    res.json({ url: session.url, sessionId: session.id });
  } catch (err) {
    console.error('Stripe session error:', err);
    res.status(500).json({ error: 'Failed to create payment session' });
  }
});

// GET /api/payment/stripe/simulate — Sandbox simulation checkout page
router.get('/stripe/simulate', (req, res) => {
  const { session_id, tx_id, amount, name, email } = req.query;
  const amountMYR = (parseInt(amount) / 100).toFixed(2);

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Stripe Checkout — Sandbox</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', sans-serif;
      background: #f6f9fc;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #1a1f36;
    }
    .container {
      display: flex;
      width: 100%;
      max-width: 920px;
      min-height: 560px;
      margin: 20px;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 15px 50px rgba(0,0,0,0.1);
    }
    .left-panel {
      background: linear-gradient(135deg, #0a2540 0%, #1a1a2e 100%);
      color: white;
      padding: 48px 40px;
      width: 380px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
    }
    .sandbox-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: rgba(255,170,44,0.15);
      color: #ffaa2c;
      padding: 5px 12px;
      border-radius: 20px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 32px;
      align-self: flex-start;
    }
    .merchant-name {
      font-size: 14px;
      color: rgba(255,255,255,0.6);
      margin-bottom: 4px;
    }
    .product-name {
      font-size: 20px;
      font-weight: 700;
      margin-bottom: 24px;
    }
    .price-display {
      margin-bottom: auto;
    }
    .price-amount {
      font-size: 42px;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .price-currency {
      font-size: 18px;
      color: rgba(255,255,255,0.5);
      font-weight: 500;
    }
    .powered-by {
      font-size: 12px;
      color: rgba(255,255,255,0.35);
      margin-top: 32px;
    }
    .powered-by span {
      font-weight: 700;
      color: rgba(255,255,255,0.5);
    }
    .right-panel {
      background: white;
      padding: 48px 40px;
      flex: 1;
      display: flex;
      flex-direction: column;
    }
    .section-title {
      font-size: 16px;
      font-weight: 600;
      color: #1a1f36;
      margin-bottom: 20px;
    }
    .form-row {
      margin-bottom: 16px;
    }
    .form-label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: #5b616e;
      margin-bottom: 6px;
    }
    .form-input {
      width: 100%;
      padding: 11px 14px;
      border: 1px solid #e3e8ee;
      border-radius: 6px;
      font-size: 14px;
      font-family: 'Inter', sans-serif;
      color: #1a1f36;
      transition: all 0.15s;
      outline: none;
      background: #fff;
    }
    .form-input:focus {
      border-color: #635bff;
      box-shadow: 0 0 0 3px rgba(99, 91, 255, 0.12);
    }
    .form-input::placeholder { color: #a3acb9; }
    .form-input.readonly { background: #f7f8fa; color: #5b616e; }
    .card-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .card-number-row {
      position: relative;
    }
    .card-icons {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      display: flex;
      gap: 4px;
      font-size: 18px;
      opacity: 0.5;
    }
    .btn-pay {
      width: 100%;
      padding: 14px;
      background: #635bff;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 15px;
      font-weight: 600;
      font-family: 'Inter', sans-serif;
      cursor: pointer;
      transition: all 0.2s;
      margin-top: 20px;
    }
    .btn-pay:hover {
      background: #5147e5;
      box-shadow: 0 4px 15px rgba(99, 91, 255, 0.35);
    }
    .btn-pay:active { transform: scale(0.98); }
    .back-link {
      display: block;
      text-align: center;
      margin-top: 16px;
      font-size: 13px;
      color: #5b616e;
      cursor: pointer;
      text-decoration: none;
    }
    .back-link:hover { color: #635bff; }
    .processing {
      display: none;
      text-align: center;
      padding: 80px 0;
    }
    .processing.active { display: block; }
    .form-content.hidden { display: none; }
    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid #e3e8ee;
      border-top-color: #635bff;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 20px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .processing-text { font-size: 16px; font-weight: 600; color: #1a1f36; margin-bottom: 6px; }
    .processing-sub { font-size: 13px; color: #5b616e; }
    @media (max-width: 700px) {
      .container { flex-direction: column; }
      .left-panel { width: 100%; padding: 32px; }
      .right-panel { padding: 32px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="left-panel">
      <div class="sandbox-badge">⚠ Sandbox Simulation</div>
      <div class="merchant-name">InvestFlow</div>
      <div class="product-name">Investment Deposit</div>
      <div class="price-display">
        <div class="price-amount"><span class="price-currency">MYR </span>${amountMYR}</div>
      </div>
      <div class="powered-by">Powered by <span>stripe</span></div>
    </div>
    <div class="right-panel">
      <div id="form-content" class="form-content">
        <div class="section-title">Pay with card</div>
        <div class="form-row">
          <label class="form-label">Email</label>
          <input class="form-input readonly" type="email" value="${decodeURIComponent(email)}" readonly>
        </div>
        <div class="form-row">
          <label class="form-label">Card information</label>
          <div class="card-number-row">
            <input class="form-input" type="text" id="card-number" value="4242 4242 4242 4242" placeholder="1234 1234 1234 1234">
            <div class="card-icons">💳</div>
          </div>
        </div>
        <div class="card-row">
          <div class="form-row">
            <input class="form-input" type="text" value="12 / 28" placeholder="MM / YY">
          </div>
          <div class="form-row">
            <input class="form-input" type="text" value="123" placeholder="CVC">
          </div>
        </div>
        <div class="form-row">
          <label class="form-label">Cardholder name</label>
          <input class="form-input" type="text" value="${decodeURIComponent(name)}" placeholder="Full name on card">
        </div>
        <div class="form-row">
          <label class="form-label">Country or region</label>
          <input class="form-input" type="text" value="Malaysia" placeholder="Country">
        </div>
        <button class="btn-pay" id="pay-btn" onclick="processPayment()">Pay MYR ${amountMYR}</button>
        <a class="back-link" onclick="cancelPayment()">← Back to InvestFlow</a>
      </div>

      <div id="processing" class="processing">
        <div class="spinner"></div>
        <div class="processing-text">Processing payment...</div>
        <div class="processing-sub">Please do not close this window</div>
      </div>
    </div>
  </div>

  <script>
    function processPayment() {
      document.getElementById('form-content').classList.add('hidden');
      const proc = document.getElementById('processing');
      proc.classList.add('active');

      // Simulate card processing delay
      setTimeout(() => {
        proc.innerHTML = '<div style="font-size:48px;margin-bottom:12px;">✅</div>' +
          '<div class="processing-text">Payment successful!</div>' +
          '<div class="processing-sub">Redirecting you back...</div>';

        // Complete the transaction on the server
        fetch('/api/payment/stripe/simulate-complete?session_id=${session_id}&tx_id=${tx_id}').then(() => {
          setTimeout(() => {
            window.location.href = '/#/dashboard?payment=success';
          }, 1500);
        });
      }, 2500);
    }

    function cancelPayment() {
      window.location.href = '/#/dashboard?payment=cancelled';
    }
  </script>
</body>
</html>`);
});

// GET /api/payment/stripe/simulate-complete — Finalize simulated Stripe payment
router.get('/stripe/simulate-complete', (req, res) => {
  try {
    const { session_id, tx_id } = req.query;
    const db = getDb();
    const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(tx_id);

    if (transaction && transaction.status === 'pending') {
      db.transaction(() => {
        db.prepare(`
          UPDATE transactions SET status = 'completed', note = 'Stripe sandbox payment confirmed', updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(tx_id);

        db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(transaction.amount, transaction.user_id);
      })();
      console.log(`✅ Stripe simulated payment completed for transaction #${tx_id}`);
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Stripe simulate complete error:', err);
    res.status(500).json({ error: 'Failed to complete simulated payment' });
  }
});

// GET /api/payment/stripe/success
router.get('/stripe/success', async (req, res) => {
  try {
    const { session_id, tx_id } = req.query;

    if (!session_id || !tx_id) {
      return res.redirect('/#/dashboard?payment=error');
    }

    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.retrieve(session_id);

    if (session.payment_status === 'paid') {
      const db = getDb();
      const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(tx_id);

      if (transaction && transaction.status === 'pending') {
        db.transaction(() => {
          db.prepare(`
            UPDATE transactions SET status = 'completed', note = 'Stripe payment confirmed', updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(tx_id);

          db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(transaction.amount, transaction.user_id);
        })();
      }
    }

    res.redirect('/#/dashboard?payment=success');
  } catch (err) {
    console.error('Stripe success handler error:', err);
    res.redirect('/#/dashboard?payment=error');
  }
});

// POST /api/payment/stripe/webhook
router.post('/stripe/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const transactionId = session.metadata.transaction_id;
      const userId = session.metadata.user_id;

      if (transactionId && userId) {
        const db = getDb();
        const transaction = db.prepare('SELECT * FROM transactions WHERE id = ?').get(transactionId);

        if (transaction && transaction.status === 'pending') {
          db.transaction(() => {
            db.prepare(`
              UPDATE transactions SET status = 'completed', payment_ref = ?, note = 'Stripe webhook confirmed', updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `).run(session.payment_intent, transactionId);

            db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(transaction.amount, userId);
          })();
        }
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: 'Webhook handler error' });
  }
});

// ===== BILLPLZ ROUTES =====

// POST /api/payment/billplz/create-bill
router.post('/billplz/create-bill', authenticateToken, async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: 'Valid amount is required' });
    }

    const amountCents = Math.round(parseFloat(amount) * 100);

    // Create a pending transaction
    const db = getDb();
    const result = db.prepare(`
      INSERT INTO transactions (user_id, type, amount, status, payment_method, note)
      VALUES (?, 'deposit', ?, 'pending', 'billplz', 'Billplz payment initiated')
    `).run(req.user.id, amountCents);

    const transactionId = result.lastInsertRowid;

    // ===== SANDBOX SIMULATION MODE =====
    if (!isBillplzConfigured()) {
      console.log('⚡ Billplz sandbox simulation mode — no real API key configured');
      const mockBillId = 'SIM-' + crypto.randomBytes(4).toString('hex').toUpperCase();

      db.prepare('UPDATE transactions SET payment_ref = ? WHERE id = ?').run(mockBillId, transactionId);

      // Return URL to our simulated payment page
      const simUrl = `${process.env.BASE_URL}/api/payment/billplz/simulate?bill_id=${mockBillId}&tx_id=${transactionId}&amount=${amountCents}&name=${encodeURIComponent(req.user.name)}&email=${encodeURIComponent(req.user.email)}`;
      return res.json({ url: simUrl, billId: mockBillId, sandbox: true });
    }

    // ===== REAL BILLPLZ API =====
    const billData = {
      collection_id: process.env.BILLPLZ_COLLECTION_ID,
      email: req.user.email,
      name: req.user.name,
      amount: amountCents, // Billplz uses cents
      description: `Investment Deposit #${transactionId}`,
      callback_url: `${process.env.BASE_URL}/api/payment/billplz/callback`,
      redirect_url: `${process.env.BASE_URL}/api/payment/billplz/redirect`,
      reference_1_label: 'Transaction ID',
      reference_1: transactionId.toString(),
      reference_2_label: 'User ID',
      reference_2: req.user.id.toString(),
    };

    const response = await fetch('https://www.billplz-sandbox.com/api/v3/bills', {
      method: 'POST',
      headers: {
        'Authorization': 'Basic ' + Buffer.from(process.env.BILLPLZ_API_KEY + ':').toString('base64'),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(billData),
    });

    const bill = await response.json();

    if (!response.ok) {
      db.prepare("UPDATE transactions SET status = 'rejected', note = 'Billplz bill creation failed' WHERE id = ?").run(transactionId);
      return res.status(400).json({ error: 'Failed to create payment bill', details: bill });
    }

    db.prepare('UPDATE transactions SET payment_ref = ? WHERE id = ?').run(bill.id, transactionId);

    res.json({ url: bill.url, billId: bill.id });
  } catch (err) {
    console.error('Billplz create bill error:', err);
    res.status(500).json({ error: 'Failed to create payment bill' });
  }
});

// GET /api/payment/billplz/simulate — Sandbox simulation payment page
router.get('/billplz/simulate', (req, res) => {
  const { bill_id, tx_id, amount, name, email } = req.query;
  const amountMYR = (parseInt(amount) / 100).toFixed(2);

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Billplz Sandbox — Payment</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Inter', sans-serif;
      background: linear-gradient(135deg, #0a1628 0%, #1a1a2e 50%, #16213e 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #e2e8f0;
    }
    .container {
      width: 100%;
      max-width: 480px;
      margin: 20px;
    }
    .sandbox-banner {
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #1a1a2e;
      text-align: center;
      padding: 10px;
      border-radius: 12px 12px 0 0;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .card {
      background: rgba(15, 23, 42, 0.95);
      backdrop-filter: blur(20px);
      border: 1px solid rgba(99, 120, 255, 0.15);
      border-top: none;
      border-radius: 0 0 12px 12px;
      padding: 32px;
      box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
    }
    .logo {
      text-align: center;
      margin-bottom: 24px;
    }
    .logo-text {
      font-size: 28px;
      font-weight: 800;
      background: linear-gradient(135deg, #6378ff, #a855f7);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .logo-sub {
      font-size: 12px;
      color: #64748b;
      margin-top: 4px;
    }
    .divider {
      height: 1px;
      background: rgba(99, 120, 255, 0.1);
      margin: 20px 0;
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      padding: 10px 0;
      font-size: 14px;
    }
    .detail-label { color: #64748b; }
    .detail-value { color: #e2e8f0; font-weight: 500; }
    .amount-row {
      background: rgba(99, 120, 255, 0.08);
      border-radius: 10px;
      padding: 16px;
      margin: 16px 0;
      text-align: center;
    }
    .amount-label {
      font-size: 12px;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 4px;
    }
    .amount-value {
      font-size: 36px;
      font-weight: 800;
      color: #fff;
    }
    .amount-currency {
      font-size: 16px;
      color: #94a3b8;
      font-weight: 500;
    }
    .bank-select {
      width: 100%;
      padding: 12px 16px;
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(99, 120, 255, 0.15);
      border-radius: 8px;
      color: #e2e8f0;
      font-family: 'Inter', sans-serif;
      font-size: 14px;
      margin: 16px 0;
      cursor: pointer;
      outline: none;
      appearance: none;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2394a3b8' stroke-width='2'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 14px center;
    }
    .bank-select:focus {
      border-color: #6378ff;
      box-shadow: 0 0 0 3px rgba(99, 120, 255, 0.15);
    }
    .bank-select option {
      background: #1e293b;
      color: #e2e8f0;
    }
    .btn-group {
      display: flex;
      gap: 12px;
      margin-top: 20px;
    }
    .btn {
      flex: 1;
      padding: 14px 20px;
      border: none;
      border-radius: 10px;
      font-family: 'Inter', sans-serif;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .btn:active { transform: scale(0.97); }
    .btn-pay {
      background: linear-gradient(135deg, #00d4aa, #00b894);
      color: #fff;
      box-shadow: 0 4px 20px rgba(0, 212, 170, 0.3);
    }
    .btn-pay:hover {
      box-shadow: 0 6px 30px rgba(0, 212, 170, 0.45);
      transform: translateY(-1px);
    }
    .btn-cancel {
      background: rgba(255, 255, 255, 0.05);
      color: #94a3b8;
      border: 1px solid rgba(255, 255, 255, 0.1);
    }
    .btn-cancel:hover {
      background: rgba(255, 77, 106, 0.1);
      border-color: rgba(255, 77, 106, 0.3);
      color: #ff4d6a;
    }
    .footer {
      text-align: center;
      margin-top: 20px;
      font-size: 11px;
      color: #475569;
    }
    .processing {
      display: none;
      text-align: center;
      padding: 40px 0;
    }
    .processing.active { display: block; }
    .form-content.hidden { display: none; }
    .spinner {
      width: 48px;
      height: 48px;
      border: 3px solid rgba(99, 120, 255, 0.15);
      border-top-color: #00d4aa;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 16px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .processing-text {
      font-size: 16px;
      font-weight: 600;
      color: #e2e8f0;
      margin-bottom: 4px;
    }
    .processing-sub {
      font-size: 13px;
      color: #64748b;
    }
    .success-icon {
      font-size: 48px;
      margin-bottom: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="sandbox-banner">⚠ Billplz Sandbox Simulation — No Real Charges</div>
    <div class="card">
      <div class="logo">
        <div class="logo-text">Billplz</div>
        <div class="logo-sub">Secure Payment Gateway</div>
      </div>

      <div id="form-content" class="form-content">
        <div class="amount-row">
          <div class="amount-label">Amount Due</div>
          <div class="amount-value"><span class="amount-currency">MYR </span>${amountMYR}</div>
        </div>

        <div class="divider"></div>

        <div class="detail-row">
          <span class="detail-label">Bill ID</span>
          <span class="detail-value">${bill_id}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Name</span>
          <span class="detail-value">${decodeURIComponent(name)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Email</span>
          <span class="detail-value">${decodeURIComponent(email)}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Description</span>
          <span class="detail-value">Investment Deposit</span>
        </div>

        <div class="divider"></div>

        <label style="font-size: 13px; color: #64748b; display: block; margin-bottom: 6px;">Select Bank (FPX)</label>
        <select class="bank-select" id="bank-select">
          <option value="">— Choose your bank —</option>
          <option value="MBBEMYKL">Maybank2u</option>
          <option value="CIABORNESR">CIMB Clicks</option>
          <option value="PABORNESR">Public Bank</option>
          <option value="RHBBOSR">RHB Now</option>
          <option value="HLBORNESR">Hong Leong Connect</option>
          <option value="AMBORNESR">AmOnline</option>
          <option value="BKRMMYKL">Bank Rakyat</option>
          <option value="BISAMYKL">Bank Islam</option>
          <option value="BMMB">Bank Muamalat</option>
          <option value="AFFINMYKL">Affin Bank</option>
        </select>

        <div class="btn-group">
          <button class="btn btn-cancel" onclick="cancelPayment()">Cancel</button>
          <button class="btn btn-pay" id="pay-btn" onclick="processPayment()">Pay MYR ${amountMYR}</button>
        </div>
      </div>

      <div id="processing" class="processing">
        <div class="spinner"></div>
        <div class="processing-text">Processing Payment...</div>
        <div class="processing-sub">Connecting to your bank securely</div>
      </div>

      <div class="footer">
        Powered by Billplz &middot; Sandbox Mode &middot; PCI DSS Compliant
      </div>
    </div>
  </div>

  <script>
    function processPayment() {
      const bank = document.getElementById('bank-select').value;
      if (!bank) {
        alert('Please select a bank');
        return;
      }

      // Show processing
      document.getElementById('form-content').classList.add('hidden');
      const proc = document.getElementById('processing');
      proc.classList.add('active');

      // Simulate bank processing delay
      setTimeout(() => {
        proc.innerHTML = '<div class="success-icon">✅</div>' +
          '<div class="processing-text">Payment Successful!</div>' +
          '<div class="processing-sub">Redirecting to your dashboard...</div>';

        // Trigger the callback (simulating Billplz server callback)
        fetch('/api/payment/billplz/callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'id=${bill_id}&paid=true&paid_amount=${amount}&state=paid&amount=${amount}'
        }).then(() => {
          setTimeout(() => {
            window.location.href = '/#/dashboard?payment=success';
          }, 1500);
        });
      }, 2500);
    }

    function cancelPayment() {
      window.location.href = '/#/dashboard?payment=cancelled';
    }
  </script>
</body>
</html>`);
});

// POST /api/payment/billplz/callback (server-to-server)
router.post('/billplz/callback', express.urlencoded({ extended: true }), (req, res) => {
  try {
    const { id, collection_id, paid, paid_amount, x_signature } = req.body;

    // Verify X Signature if configured (skip for sandbox simulation)
    if (process.env.BILLPLZ_SIGNATURE_KEY &&
        process.env.BILLPLZ_SIGNATURE_KEY !== 'signature_placeholder' &&
        !id?.startsWith('SIM-')) {
      const sourceArr = ['amount', 'collection_id', 'due_at', 'email', 'id', 'name', 'paid', 'paid_amount', 'paid_at', 'state', 'url']
        .filter(key => req.body[key] !== undefined)
        .map(key => `${key}${req.body[key]}`);
      const sourceStr = sourceArr.join('|');
      const computedSignature = crypto
        .createHmac('sha256', process.env.BILLPLZ_SIGNATURE_KEY)
        .update(sourceStr)
        .digest('hex');

      if (computedSignature !== x_signature) {
        console.error('Billplz callback: Invalid signature');
        return res.status(400).json({ error: 'Invalid signature' });
      }
    }

    if (paid === 'true' || paid === true) {
      const db = getDb();
      const transaction = db.prepare('SELECT * FROM transactions WHERE payment_ref = ?').get(id);

      if (transaction && transaction.status === 'pending') {
        db.transaction(() => {
          db.prepare(`
            UPDATE transactions SET status = 'completed', note = 'Billplz payment confirmed', updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(transaction.id);

          db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(transaction.amount, transaction.user_id);
        })();
        console.log(`✅ Billplz payment completed for transaction #${transaction.id}`);
      }
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('Billplz callback error:', err);
    res.status(500).json({ error: 'Callback handler error' });
  }
});

// GET /api/payment/billplz/redirect (user redirect back)
router.get('/billplz/redirect', (req, res) => {
  const { billplz } = req.query;

  if (billplz && billplz['paid'] === 'true') {
    return res.redirect('/#/dashboard?payment=success');
  }

  // For GET redirect, Billplz sends params as billplz[id], billplz[paid] etc.
  const paid = req.query['billplz[paid]'];
  if (paid === 'true') {
    return res.redirect('/#/dashboard?payment=success');
  }

  res.redirect('/#/dashboard?payment=pending');
});

module.exports = router;
