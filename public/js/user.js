/* ============================================
   INVESTFLOW — User Dashboard
   ============================================ */

let userCurrentTab = 'overview';

function switchUserTab(tab) {
  userCurrentTab = tab;

  // Update nav active state
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    if (
      (tab === 'overview' && link.textContent.includes('Dashboard')) ||
      (tab === 'transactions' && link.textContent.includes('History'))
    ) {
      link.classList.add('active');
    }
  });

  renderUserDashboard();
}

async function renderUserDashboard() {
  const app = document.getElementById('app');

  app.innerHTML = `
    <div id="user-content">
      <div class="loading-spinner"><div class="spinner"></div></div>
    </div>
  `;

  const content = document.getElementById('user-content');

  try {
    switch (userCurrentTab) {
      case 'overview':
        await renderUserOverview(content);
        break;
      case 'transactions':
        await renderUserTransactions(content);
        break;
    }
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">${err.message}</div></div>`;
  }
}

// --- User Overview ---
async function renderUserOverview(container) {
  const data = await api('/user/dashboard');

  container.innerHTML = `
    <!-- Balance Hero -->
    <div class="balance-hero">
      <div class="balance-label">Your Balance</div>
      <div class="balance-amount">${formatMoney(data.user.balance)}</div>
      <div class="balance-actions">
        <button class="btn btn-lg" onclick="showWithdrawModal(${data.user.balance})">
          📤 Withdraw
        </button>
      </div>
    </div>

    <!-- Stats -->
    <div class="stats-grid">
      <div class="stat-card accent-green">
        <div class="stat-icon">📥</div>
        <div class="stat-value">${formatMoneyShort(data.stats.totalDeposits)}</div>
        <div class="stat-label">Total Deposits</div>
      </div>
      <div class="stat-card accent-red">
        <div class="stat-icon">📤</div>
        <div class="stat-value">${formatMoneyShort(data.stats.totalWithdrawals)}</div>
        <div class="stat-label">Total Withdrawals</div>
      </div>
      <div class="stat-card accent-orange">
        <div class="stat-icon">⏳</div>
        <div class="stat-value">${data.stats.pendingCount}</div>
        <div class="stat-label">Pending Requests</div>
      </div>
    </div>

    <!-- Recent Transactions -->
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Recent Transactions</div>
          <div class="card-subtitle">Your latest account activity</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="switchUserTab('transactions')">View All</button>
      </div>
      ${data.recentTransactions.length > 0 ? `
        <div class="table-container">
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              ${data.recentTransactions.map(tx => `
                <tr>
                  <td>#${tx.id}</td>
                  <td><span class="badge badge-${tx.type}">${tx.type}</span></td>
                  <td class="${tx.type === 'deposit' || tx.type === 'adjustment' ? 'amount-positive' : 'amount-negative'}">
                    ${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}
                  </td>
                  <td>${tx.payment_method}</td>
                  <td><span class="badge badge-${tx.status}">${tx.status}</span></td>
                  <td>${formatDateTime(tx.created_at)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <div class="empty-state-text">No transactions yet. Make your first deposit!</div>
        </div>
      `}
    </div>
  `;
}

// --- Transaction History ---
let userTxFilterType = '';
let userTxFilterStatus = '';

async function renderUserTransactions(container) {
  let endpoint = '/user/transactions?limit=50';
  if (userTxFilterType) endpoint += `&type=${userTxFilterType}`;
  if (userTxFilterStatus) endpoint += `&status=${userTxFilterStatus}`;

  const data = await api(endpoint);

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Transaction History</h1>
        <p class="page-subtitle">Complete record of your account activity</p>
      </div>
      <button class="btn btn-outline btn-sm" onclick="switchUserTab('overview')">← Back to Dashboard</button>
    </div>

    <div class="filter-bar">
      <select class="form-select" id="user-filter-type" onchange="filterUserTransactions()">
        <option value="">All Types</option>
        <option value="deposit" ${userTxFilterType === 'deposit' ? 'selected' : ''}>Deposits</option>
        <option value="withdrawal" ${userTxFilterType === 'withdrawal' ? 'selected' : ''}>Withdrawals</option>
        <option value="adjustment" ${userTxFilterType === 'adjustment' ? 'selected' : ''}>Adjustments</option>
      </select>
      <select class="form-select" id="user-filter-status" onchange="filterUserTransactions()">
        <option value="">All Status</option>
        <option value="pending" ${userTxFilterStatus === 'pending' ? 'selected' : ''}>Pending</option>
        <option value="completed" ${userTxFilterStatus === 'completed' ? 'selected' : ''}>Completed</option>
        <option value="rejected" ${userTxFilterStatus === 'rejected' ? 'selected' : ''}>Rejected</option>
      </select>
      <div class="card-subtitle" style="margin-left:auto;">${data.total} transactions</div>
    </div>

    ${data.transactions.length > 0 ? `
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Status</th>
              <th>Note</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${data.transactions.map(tx => `
              <tr>
                <td>#${tx.id}</td>
                <td><span class="badge badge-${tx.type}">${tx.type}</span></td>
                <td class="${tx.type === 'deposit' || tx.type === 'adjustment' ? 'amount-positive' : 'amount-negative'}">
                  ${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}
                </td>
                <td>${tx.payment_method}</td>
                <td><span class="badge badge-${tx.status}">${tx.status}</span></td>
                <td title="${escapeHtml(tx.note || '')}">${escapeHtml((tx.note || '').substring(0, 40))}${(tx.note || '').length > 40 ? '...' : ''}</td>
                <td>${formatDateTime(tx.created_at)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-state-icon">📋</div>
        <div class="empty-state-text">No transactions found</div>
      </div>
    `}
  `;
}

function filterUserTransactions() {
  userTxFilterType = document.getElementById('user-filter-type').value;
  userTxFilterStatus = document.getElementById('user-filter-status').value;
  const content = document.getElementById('user-content');
  renderUserTransactions(content);
}

// --- Deposit Modal ---
function showDepositModal() {
  openModal('Make a Deposit', `
    <form id="deposit-form" onsubmit="handleDeposit(event)">
      <div class="form-group">
        <label class="form-label" for="dep-amount">Amount (MYR)</label>
        <input class="form-input" type="number" id="dep-amount" step="0.01" min="1" placeholder="e.g. 100.00" required>
        <div class="form-hint">Minimum deposit: MYR 1.00</div>
      </div>
      <div class="form-group">
        <label class="form-label" for="dep-method">Payment Method</label>
        <select class="form-select" id="dep-method">
          <option value="manual">Manual Transfer (Admin Approval)</option>
          <option value="stripe">💳 Stripe (Credit/Debit Card)</option>
          <option value="billplz">🏦 Billplz (FPX / Online Banking)</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="dep-note">Note (optional)</label>
        <textarea class="form-input" id="dep-note" placeholder="Any reference or notes..."></textarea>
      </div>
      <button type="submit" class="btn btn-success btn-block btn-lg" id="dep-btn">📥 Submit Deposit</button>
    </form>
  `);
}

async function handleDeposit(event) {
  event.preventDefault();
  const btn = document.getElementById('dep-btn');
  const method = document.getElementById('dep-method').value;
  const amount = parseFloat(document.getElementById('dep-amount').value);
  const note = document.getElementById('dep-note').value;

  btn.disabled = true;
  btn.textContent = 'Processing...';

  try {
    if (method === 'stripe') {
      // Stripe flow — redirect to checkout
      const data = await api('/payment/stripe/create-session', {
        method: 'POST',
        body: { amount },
      });
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      showToast('Failed to create payment session', 'error');
    } else if (method === 'billplz') {
      // Billplz flow — redirect to payment page
      const data = await api('/payment/billplz/create-bill', {
        method: 'POST',
        body: { amount },
      });
      if (data.url) {
        window.location.href = data.url;
        return;
      }
      showToast('Failed to create payment bill', 'error');
    } else {
      // Manual deposit request
      await api('/user/deposit', {
        method: 'POST',
        body: { amount, payment_method: method, note },
      });
      showToast('Deposit request submitted! Awaiting admin approval.', 'success');
      closeModal();
      renderUserDashboard();
    }
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = '📥 Submit Deposit';
  }
}

// --- Withdraw Modal ---
function showWithdrawModal(balance) {
  openModal('Request Withdrawal', `
    <div class="mb-lg">
      <div class="card-subtitle">Available Balance: <strong>${formatMoney(balance)}</strong></div>
    </div>
    <form id="withdraw-form" onsubmit="handleWithdraw(event)">
      <div class="form-group">
        <label class="form-label" for="wd-amount">Amount (MYR)</label>
        <input class="form-input" type="number" id="wd-amount" step="0.01" min="1" max="${balance / 100}" placeholder="e.g. 50.00" required>
        <div class="form-hint">Minimum withdrawal: MYR 1.00</div>
      </div>
      <div class="form-group">
        <label class="form-label" for="wd-fullname">Full Name (as in IC/ID)</label>
        <input class="form-input" type="text" id="wd-fullname" placeholder="e.g. MUHAMMAD ALI BIN ABU" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="wd-bank">Bank Name</label>
        <select class="form-select" id="wd-bank" required>
          <option value="">— Select your bank —</option>
          <option value="Maybank">Maybank</option>
          <option value="CIMB Bank">CIMB Bank</option>
          <option value="Public Bank">Public Bank</option>
          <option value="RHB Bank">RHB Bank</option>
          <option value="Hong Leong Bank">Hong Leong Bank</option>
          <option value="AmBank">AmBank</option>
          <option value="Bank Rakyat">Bank Rakyat</option>
          <option value="Bank Islam">Bank Islam</option>
          <option value="Bank Muamalat">Bank Muamalat</option>
          <option value="Affin Bank">Affin Bank</option>
          <option value="Alliance Bank">Alliance Bank</option>
          <option value="OCBC Bank">OCBC Bank</option>
          <option value="HSBC Bank">HSBC Bank</option>
          <option value="Standard Chartered">Standard Chartered</option>
          <option value="UOB Bank">UOB Bank</option>
          <option value="BSN">BSN</option>
          <option value="Agrobank">Agrobank</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="wd-accno">Bank Account Number</label>
        <input class="form-input" type="text" id="wd-accno" placeholder="e.g. 1234567890" required>
      </div>
      <button type="submit" class="btn btn-danger btn-block btn-lg" id="wd-btn">📤 Submit Withdrawal</button>
    </form>
  `);
}

async function handleWithdraw(event) {
  event.preventDefault();
  const btn = document.getElementById('wd-btn');
  btn.disabled = true;
  btn.textContent = 'Processing...';

  const fullname = document.getElementById('wd-fullname').value.trim();
  const bank = document.getElementById('wd-bank').value;
  const accno = document.getElementById('wd-accno').value.trim();
  const note = `Name: ${fullname} | Bank: ${bank} | Acc: ${accno}`;

  try {
    await api('/user/withdraw', {
      method: 'POST',
      body: {
        amount: parseFloat(document.getElementById('wd-amount').value),
        note,
      },
    });
    showToast('Withdrawal request submitted! Awaiting admin approval.', 'success');
    closeModal();
    renderUserDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = '📤 Submit Withdrawal';
  }
}
