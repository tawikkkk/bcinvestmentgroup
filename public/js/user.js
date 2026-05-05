/* ============================================
   BC INVESTMENT GROUP — User Dashboard
   ============================================ */

let userCurrentTab = 'overview';

function switchUserTab(tab) {
  userCurrentTab = tab;

  // Update nav active state
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    if (
      (tab === 'overview' && link.textContent.includes(t('navDashboard').replace('📊 ', ''))) ||
      (tab === 'transactions' && link.textContent.includes(t('navHistory').replace('📋 ', ''))) ||
      (tab === 'settings' && link.textContent.includes(t('navSettings').replace('⚙️ ', '')))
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
      case 'settings':
        await renderUserSettings(content);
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
      <div class="balance-label">${t('yourBalance')}</div>
      <div class="balance-amount">${formatMoney(data.user.balance)}</div>
      <div class="balance-actions">
        <button class="btn btn-outline btn-lg text-white" onclick="showWithdrawModal(${data.stats.totalProfit})">
          📤 ${t('withdraw').replace('📤 ', '')}
        </button>
      </div>
    </div>

    <!-- Stats -->
    <div class="stats-grid">
      <div class="stat-card accent-green">
        <div class="stat-icon">📥</div>
        <div class="stat-value">${formatMoneyShort(data.stats.totalDeposits)}</div>
        <div class="stat-label">${t('totalDeposits')}</div>
      </div>
      <div class="stat-card accent-info">
        <div class="stat-icon">📈</div>
        <div class="stat-value">${formatMoneyShort(data.stats.totalProfit)}</div>
        <div class="stat-label">${t('totalProfit')}</div>
      </div>
      <div class="stat-card accent-blue">
        <div class="stat-icon">📤</div>
        <div class="stat-value">${formatMoneyShort(data.stats.totalWithdrawals)}</div>
        <div class="stat-label">${t('totalWithdrawals')}</div>
      </div>
      <div class="stat-card accent-orange">
        <div class="stat-icon">⏳</div>
        <div class="stat-value">${data.stats.pendingCount}</div>
        <div class="stat-label">${t('pendingRequests')}</div>
      </div>
    </div>

    <!-- Gold Market Summary (TradingView) -->
    <div class="card">
      <div class="chart-header">
        <div class="chart-subtitle">Market Summary > Gold (XAU/USD)</div>
        <div id="chart-price-box">
          <div class="loading-spinner" style="margin: 0; scale: 0.5;"></div>
        </div>
      </div>

      <div class="chart-container-rich" id="tradingview_container" style="height: 450px;">
        <!-- TradingView Widget injected here -->
      </div>

      <div class="chart-meta">
        <span id="chart-timestamp"></span> • Disclaimer
      </div>
    </div>

    <!-- Recent Transactions -->
    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">${t('recentTransactions')}</div>
          <div class="card-subtitle">${t('latestActivity')}</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="switchUserTab('transactions')">${t('viewAll')}</button>
      </div>
      ${data.recentTransactions.length > 0 ? `
        <div class="table-container">
          <table class="table">
            <thead>
              <tr>
                <th>${t('colId')}</th>
                <th>${t('colType')}</th>
                <th>${t('colAmount')}</th>
                <th>${t('colMethod')}</th>
                <th>${t('colStatus')}</th>
                <th>${t('colDate')}</th>
              </tr>
            </thead>
            <tbody>
              ${data.recentTransactions.map(tx => `
                <tr>
                  <td>#${tx.id}</td>
                  <td><span class="badge badge-${tx.type}">${t(tx.type)}</span></td>
                  <td class="${tx.type === 'deposit' || tx.type === 'adjustment' ? 'amount-positive' : 'amount-negative'}">
                    ${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}
                  </td>
                  <td>${tx.payment_method}</td>
                  <td><span class="badge badge-${tx.status}">${t(tx.status)}</span></td>
                  <td>${formatDateTime(tx.created_at)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-state-icon">📋</div>
          <div class="empty-state-text">${t('noTransactions')}</div>
        </div>
      `}
    </div>
  `;

  // Load TradingView widget
  loadTradingViewChart();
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
        <h1 class="page-title">${t('transactionHistory')}</h1>
        <p class="page-subtitle">${t('completeRecord')}</p>
      </div>
      <button class="btn btn-outline btn-sm" onclick="switchUserTab('overview')">${t('backToDashboard')}</button>
    </div>

    <div class="filter-bar">
      <select class="form-select" id="user-filter-type" onchange="filterUserTransactions()">
        <option value="">${t('allTypes')}</option>
        <option value="deposit" ${userTxFilterType === 'deposit' ? 'selected' : ''}>${t('deposits')}</option>
        <option value="withdrawal" ${userTxFilterType === 'withdrawal' ? 'selected' : ''}>${t('withdrawals')}</option>
        <option value="adjustment" ${userTxFilterType === 'adjustment' ? 'selected' : ''}>${t('adjustments')}</option>
      </select>
      <select class="form-select" id="user-filter-status" onchange="filterUserTransactions()">
        <option value="">${t('allStatus')}</option>
        <option value="pending" ${userTxFilterStatus === 'pending' ? 'selected' : ''}>${t('pending')}</option>
        <option value="completed" ${userTxFilterStatus === 'completed' ? 'selected' : ''}>${t('completed')}</option>
        <option value="rejected" ${userTxFilterStatus === 'rejected' ? 'selected' : ''}>${t('rejected')}</option>
      </select>
      <div class="card-subtitle" style="margin-left:auto;">${data.total} ${t('transactions')}</div>
    </div>

    ${data.transactions.length > 0 ? `
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>${t('colId')}</th>
              <th>${t('colType')}</th>
              <th>${t('colAmount')}</th>
              <th>${t('colMethod')}</th>
              <th>${t('colStatus')}</th>
              <th>${t('colNote')}</th>
              <th>${t('colDate')}</th>
            </tr>
          </thead>
          <tbody>
            ${data.transactions.map(tx => `
              <tr>
                <td>#${tx.id}</td>
                <td><span class="badge badge-${tx.type}">${t(tx.type)}</span></td>
                <td class="${tx.type === 'deposit' || tx.type === 'adjustment' ? 'amount-positive' : 'amount-negative'}">
                  ${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}
                </td>
                <td>${tx.payment_method}</td>
                <td><span class="badge badge-${tx.status}">${t(tx.status)}</span></td>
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
        <div class="empty-state-text">${t('noTransactionsFound')}</div>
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

// --- Withdrawal Modal ---
function showWithdrawModal(profitCents) {
  let userBankName = '';
  let userAccNo = '';
  if (currentUser.bank_detail) {
    const parts = currentUser.bank_detail.split(' - ');
    userBankName = parts[0] || '';
    userAccNo = parts[1] || '';
  }

  openModal(t('requestWithdrawal'), `
    <div class="mb-lg">
      <div class="card-subtitle">${t('totalProfit')}: <strong>${formatMoney(profitCents)}</strong></div>
    </div>
    <form id="withdraw-form" onsubmit="handleWithdraw(event)">
      <div class="form-group">
        <label class="form-label" for="wd-amount">${t('amountMYR')}</label>
        <input class="form-input" type="number" id="wd-amount" step="0.01" min="1" max="${profitCents / 100}" placeholder="e.g. 50.00" required>
        <div class="form-hint">${t('minWithdrawal')}</div>
      </div>
      <div class="form-group">
        <label class="form-label" for="wd-fullname">${t('fullNameIC')}</label>
        <input class="form-input" type="text" id="wd-fullname" value="${escapeHtml(currentUser.name)}" placeholder="${t('fullNamePlaceholder')}" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="wd-bank">${t('bankName')}</label>
        <select class="form-select" id="wd-bank" required>
          <option value="">${t('selectBank')}</option>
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
        <label class="form-label" for="wd-accno">${t('bankAccountNumber')}</label>
        <input class="form-input" type="text" id="wd-accno" value="${escapeHtml(userAccNo)}" placeholder="${t('bankAccPlaceholder')}" required>
      </div>
      <button type="submit" class="btn btn-danger btn-block btn-lg" id="wd-btn">${t('submitWithdrawal')}</button>
    </form>
  `);

  if (userBankName) {
    setTimeout(() => {
      const bankSelect = document.getElementById('wd-bank');
      if (bankSelect) {
        let found = false;
        for (let i = 0; i < bankSelect.options.length; i++) {
          if (bankSelect.options[i].value.toLowerCase() === userBankName.toLowerCase() ||
            bankSelect.options[i].text.toLowerCase() === userBankName.toLowerCase()) {
            bankSelect.options[i].selected = true;
            found = true;
            break;
          }
        }
        if (!found) {
          const opt = document.createElement('option');
          opt.value = userBankName;
          opt.text = userBankName;
          opt.selected = true;
          bankSelect.add(opt);
        }
      }
    }, 10);
  }
}

async function handleWithdraw(event) {
  event.preventDefault();
  const btn = document.getElementById('wd-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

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
    showToast(t('withdrawalSubmitted'), 'success');
    closeModal();
    renderUserDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('submitWithdrawal');
  }
}

// --- Deposit Modal ---
function showDepositModal() {
  openModal(t('requestDeposit'), `
    <form id="deposit-form" onsubmit="handleDeposit(event)">
      <div class="form-group">
        <label class="form-label" for="dep-amount">${t('depositAmount')}</label>
        <input class="form-input" type="number" id="dep-amount" step="0.01" min="1" placeholder="e.g. 100.00" required>
      </div>
      <div class="form-group mb-xl">
        <label class="form-label" for="dep-note">${t('depositNote')}</label>
        <textarea class="form-input" id="dep-note" placeholder="${t('depositNotePlaceholder')}" required></textarea>
      </div>
      <button type="submit" class="btn btn-success btn-block btn-lg" id="dep-btn">${t('submitDeposit')}</button>
    </form>
  `);
}

async function handleDeposit(event) {
  event.preventDefault();
  const btn = document.getElementById('dep-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  const amount = parseFloat(document.getElementById('dep-amount').value);
  const note = document.getElementById('dep-note').value.trim();

  try {
    await api('/user/deposit', {
      method: 'POST',
      body: { amount, note, payment_method: 'manual' },
    });
    showToast(t('depositSubmitted'), 'success');
    closeModal();
    renderUserDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('submitDeposit');
  }
}

// --- Rich Bitcoin Chart (CoinGecko) ---
let btcChartInstance = null;

async function updateBitcoinTimeframe(days, btn) {
  if (btn) {
    document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  await loadTradingViewChart(days);
}

async function loadTradingViewChart() {
  const container = document.getElementById('tradingview_container');
  if (!container) return;

  try {
    // 1. Fetch Market Data for Header (Using PAX Gold as Proxy for XAU/MYR)
    const priceData = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=pax-gold&vs_currencies=myr&include_24hr_change=true').then(r => {
      if (!r.ok) throw new Error('Price API Error');
      return r.json();
    });

    const currentPrice = priceData['pax-gold'].myr;
    const change24h = priceData['pax-gold'].myr_24h_change;
    const isUp = change24h >= 0;
    const trendColor = isUp ? '#00d4aa' : '#ff4d6a';

    // 2. Update Header Info
    const priceBox = document.getElementById('chart-price-box');
    if (priceBox) {
      priceBox.innerHTML = `
        <div class="chart-title-row">
          <div class="chart-price-large">${currentPrice.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
          <div class="chart-currency">MYR / oz</div>
        </div>
        <div class="chart-change-row" style="color: ${trendColor}">
          ${isUp ? '+' : ''}${Math.abs(currentPrice * (change24h / 100)).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} 
          (${isUp ? '+' : ''}${change24h.toFixed(2)}%) ${isUp ? '▲' : '▼'} today
        </div>
      `;
    }

    const timestampBox = document.getElementById('chart-timestamp');
    if (timestampBox) {
      const now = new Date();
      timestampBox.textContent = `${now.getDate()} ${now.toLocaleString('default', { month: 'short' })}, ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} UTC`;
    }

    // 3. Render TradingView Widget
    new TradingView.widget({
      "autosize": true,
      "symbol": "TVC:GOLD",
      "interval": "D",
      "timezone": "Etc/UTC",
      "theme": "dark",
      "style": "3",
      "locale": "en",
      "toolbar_bg": "#f1f3f6",
      "enable_publishing": false,
      "hide_top_toolbar": false,
      "hide_legend": false,
      "save_image": false,
      "container_id": "tradingview_container"
    });

  } catch (err) {
    console.error('Chart Error:', err);
    const priceBox = document.getElementById('chart-price-box');
    if (priceBox) priceBox.innerHTML = `
      <div style="color: var(--accent-danger); font-size: var(--font-sm); display: flex; align-items: center; gap: 8px;">
        ⚠️ Failed to load data
        <button type="button" class="btn btn-xs btn-outline" style="padding: 2px 8px; font-size: 10px; cursor: pointer;" onclick="loadTradingViewChart()">Retry</button>
      </div>
    `;
  }
}

// --- User Settings ---
async function renderUserSettings(container) {
  const data = await api('/auth/me');
  const user = data.user;

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${t('navSettings')}</h1>
        <p class="page-subtitle">${t('manageAccountSettings')}</p>
      </div>
      <button class="btn btn-outline btn-sm" onclick="switchUserTab('overview')">${t('backToDashboard')}</button>
    </div>

    <div class="grid-2">
      <!-- Profile Section -->
      <div class="card">
        <div class="card-header">
          <div class="card-title">👤 ${t('profileSettings')}</div>
        </div>
        <form id="user-profile-form" onsubmit="handleUserUpdate(event)">
          <div class="form-group">
            <label class="form-label">${t('fullName')}</label>
            <input class="form-input" type="text" id="us-name" value="${escapeHtml(user.name)}" required>
          </div>
          <div class="form-group">
            <label class="form-label">${t('email')}</label>
            <input class="form-input" type="email" id="us-email" value="${escapeHtml(user.email)}" required>
          </div>
          <div class="form-group">
            <label class="form-label">${t('phone')}</label>
            <input class="form-input" type="text" id="us-phone" value="${escapeHtml(user.phone || '')}" placeholder="e.g. +60123456789">
          </div>
          <div class="form-group">
            <label class="form-label">${t('bankName')}</label>
            <input class="form-input" type="text" id="us-bank" value="${escapeHtml(user.bank_detail || '')}" placeholder="e.g. Maybank - 1234567890">
            <div class="form-hint">${t('bankDetailHint')}</div>
          </div>
          <button type="submit" class="btn btn-primary" id="us-btn">${t('saveChanges')}</button>
        </form>
      </div>

      <!-- Security Section -->
      <div class="card">
        <div class="card-header">
          <div class="card-title">🔒 ${t('securitySettings')}</div>
        </div>
        <form id="user-password-form" onsubmit="handleUserPassword(event)">
          <div class="form-group">
            <label class="form-label">${t('currentPassword')}</label>
            <input class="form-input" type="password" id="usp-current" required>
          </div>
          <div class="form-group">
            <label class="form-label">${t('newPassword')}</label>
            <input class="form-input" type="password" id="usp-new" minlength="6" required>
          </div>
          <div class="form-group">
            <label class="form-label">${t('confirmNewPassword')}</label>
            <input class="form-input" type="password" id="usp-confirm" minlength="6" required>
          </div>
          <button type="submit" class="btn btn-outline" id="usp-btn">${t('updatePassword')}</button>
        </form>
      </div>
    </div>
  `;
}

async function handleUserUpdate(event) {
  event.preventDefault();
  const btn = document.getElementById('us-btn');
  btn.disabled = true;
  btn.textContent = t('saving');

  try {
    const body = {
      name: document.getElementById('us-name').value,
      email: document.getElementById('us-email').value,
      phone: document.getElementById('us-phone').value,
      bank_detail: document.getElementById('us-bank').value
    };

    const data = await api('/user/settings', { method: 'PUT', body });
    setCurrentUser(data.user); // Update global state
    showToast(t('settingsUpdated'), 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = t('saveChanges');
  }
}

async function handleUserPassword(event) {
  event.preventDefault();
  const btn = document.getElementById('usp-btn');
  const currentPassword = document.getElementById('usp-current').value;
  const newPassword = document.getElementById('usp-new').value;
  const confirmPassword = document.getElementById('usp-confirm').value;

  if (newPassword !== confirmPassword) {
    return showToast(t('passwordsDoNotMatch'), 'warning');
  }

  btn.disabled = true;
  btn.textContent = t('updating');

  try {
    await api('/user/password', {
      method: 'PUT',
      body: { currentPassword, newPassword }
    });
    showToast(t('passwordUpdated'), 'success');
    event.target.reset();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = t('updatePassword');
  }
}
