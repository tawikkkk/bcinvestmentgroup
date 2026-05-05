/* ============================================
   BC INVESTMENT GROUP — Admin Dashboard
   ============================================ */

let adminCurrentTab = 'overview';
let adminBtcChartInstance = null;

// --- Sortable Table Utility ---
function makeSortable(tableEl) {
  if (!tableEl) return;
  const headers = tableEl.querySelectorAll('thead th');
  headers.forEach((th, colIdx) => {
    // Skip empty headers (action columns)
    if (!th.textContent.trim()) return;

    th.style.cursor = 'pointer';
    th.style.userSelect = 'none';
    th.style.position = 'relative';
    th.title = 'Click to sort';

    // Add sort indicator
    const arrow = document.createElement('span');
    arrow.className = 'sort-arrow';
    arrow.style.cssText = 'margin-left:4px;font-size:10px;opacity:0.4;';
    arrow.textContent = '⇅';
    th.appendChild(arrow);

    th.addEventListener('click', () => {
      const tbody = tableEl.querySelector('tbody');
      if (!tbody) return;
      const rows = Array.from(tbody.querySelectorAll('tr'));

      // Determine sort direction
      const currentDir = th.dataset.sortDir || '';
      const newDir = currentDir === 'asc' ? 'desc' : 'asc';

      // Reset all headers
      headers.forEach(h => {
        h.dataset.sortDir = '';
        const a = h.querySelector('.sort-arrow');
        if (a) { a.textContent = '⇅'; a.style.opacity = '0.4'; }
      });

      th.dataset.sortDir = newDir;
      arrow.textContent = newDir === 'asc' ? '↑' : '↓';
      arrow.style.opacity = '1';

      rows.sort((a, b) => {
        const cellA = a.cells[colIdx]?.textContent.trim() || '';
        const cellB = b.cells[colIdx]?.textContent.trim() || '';

        // Try numeric (strip MYR, #, commas)
        const numA = parseFloat(cellA.replace(/[^0-9.\-]/g, ''));
        const numB = parseFloat(cellB.replace(/[^0-9.\-]/g, ''));

        if (!isNaN(numA) && !isNaN(numB)) {
          return newDir === 'asc' ? numA - numB : numB - numA;
        }

        // Try date
        const dateA = new Date(cellA);
        const dateB = new Date(cellB);
        if (!isNaN(dateA) && !isNaN(dateB) && cellA.length > 5) {
          return newDir === 'asc' ? dateA - dateB : dateB - dateA;
        }

        // Fallback: string
        return newDir === 'asc'
          ? cellA.localeCompare(cellB)
          : cellB.localeCompare(cellA);
      });

      rows.forEach(row => tbody.appendChild(row));
    });
  });
}

// Auto-apply to all tables after DOM updates
const _sortableObserver = new MutationObserver(() => {
  document.querySelectorAll('table.table:not([data-sortable])').forEach(table => {
    table.dataset.sortable = 'true';
    makeSortable(table);
  });
});
_sortableObserver.observe(document.body, { childList: true, subtree: true });


function switchAdminTab(tab) {
  adminCurrentTab = tab;

  // Update nav active state (if links are found in sidebar)
  document.querySelectorAll('.nav-link').forEach((link, i) => {
    link.classList.remove('active');
    const links = ['overview', 'users', 'transactions', 'admins'];
    if (links[i] === tab) {
      link.classList.add('active');
    }
  });

  renderAdminDashboard();
}

async function renderAdminDashboard() {
  const app = document.getElementById('app');

  const isRoot = currentUser && parseInt(currentUser.id) === 1;

  // For System Admin, default to 'admins' tab
  if (isRoot) {
    adminCurrentTab = 'admins';
  }

  app.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${isRoot ? t('sysAdminPortal') : t('adminDashboard')}</h1>
        <p class="page-subtitle">${isRoot ? t('globalOversight') : t('adminSubtitle')}</p>
      </div>
    </div>
    ${isRoot ? `
      <div class="btn-group mb-lg">
        <button class="btn btn-primary btn-sm" onclick="showWhatsAppBotModal()">🤖 WhatsApp Bot</button>
        <button class="btn btn-primary btn-sm" onclick="showCreateAdminModal()">${t('createNewAdmin') || 'Create New Admin'}</button>
        <button class="btn btn-primary btn-sm" onclick="showSystemUsersModal()">👥 ${t('globalUserList')}</button>
        <button class="btn btn-primary btn-sm" onclick="showAuditLogModal()">📋 Logs</button>
        <button class="btn btn-primary btn-sm" onclick="adminChat && adminChat.toggle()" style="position:relative;">
          💬 Chat
          <span id="chat-badge" class="chat-badge" style="top:-8px; right:-8px; border-color:transparent;">0</span>
        </button>
      </div>
    ` : `
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div class="tab-container" style="flex:1; margin-bottom:var(--space-md);">
          <button class="tab-btn ${adminCurrentTab === 'overview' ? 'active' : ''}" onclick="switchAdminTab('overview')">${t('navOverview')}</button>
          <button class="tab-btn ${adminCurrentTab === 'users' ? 'active' : ''}" onclick="switchAdminTab('users')">${t('navUsers')}</button>
          <button class="tab-btn ${adminCurrentTab === 'transactions' ? 'active' : ''}" onclick="switchAdminTab('transactions')">${t('navTransactions')}</button>
          <button class="tab-btn ${adminCurrentTab === 'chat' ? 'active' : ''}" onclick="switchAdminTab('chat')" style="position:relative;">
            💬 Chat
            <span id="chat-badge" class="chat-badge" style="top:-8px; right:-8px; border-color:transparent;">0</span>
          </button>
        </div>
      </div>
    `}
    <div id="admin-content" class="tab-content">
      <div class="loading-spinner"><div class="spinner"></div></div>
    </div>
  `;

  const content = document.getElementById('admin-content');

  try {
    switch (adminCurrentTab) {
      case 'overview':
        await renderAdminOverview(content);
        break;
      case 'users':
        await renderAdminUsers(content);
        break;
      case 'transactions':
        await renderAdminTransactions(content);
        break;
      case 'admins':
        if (isRoot) await renderAdminAdmins(content);
        break;
      case 'chat':
        await renderAdminChatInline(content);
        break;
    }
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">${err.message}</div></div>`;
  }
}

// --- Overview Tab ---
let _pendingWithdrawals = [];

async function renderAdminOverview(container, managedBy = null) {
  const query = managedBy ? `?managed_by=${managedBy}` : '';
  const data = await api(`/admin/stats${query}`);
  const txQuery = managedBy ? `&managed_by=${managedBy}` : '';
  const txData = await api(`/admin/transactions?status=pending&type=withdrawal&limit=20${txQuery}`);
  _pendingWithdrawals = txData.transactions;

  const pendingCount = txData.transactions.length;

  const isRootTab = window.location.hash.includes('system-admin') || window.location.hash.includes('admin');
  const basePath = isRootTab ? '/system-admin' : window.location.hash.split('/').slice(0, 3).join('/');

  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card accent-blue">
        <div class="stat-icon">👥</div>
        <div class="stat-value">${data.totalUsers}</div>
        <div class="stat-label">${t('totalUsers')}</div>
      </div>
      <div class="stat-card accent-green">
        <div class="stat-icon">💰</div>
        <div class="stat-value">${formatMoneyShort(data.totalBalance)}</div>
        <div class="stat-label">${t('totalBalance')}</div>
      </div>
      <div class="stat-card accent-orange">
        <div class="stat-icon">⏳</div>
        <div class="stat-value">${pendingCount}</div>
        <div class="stat-label">${t('pendingWithdrawals')}</div>
      </div>
      <div class="stat-card accent-info" style="background: linear-gradient(135deg, rgba(58, 191, 248, 0.1) 0%, rgba(58, 191, 248, 0.05) 100%);">
        <div class="stat-icon">📈</div>
        <div class="stat-value" style="color: var(--accent-info);">${formatMoneyShort(data.totalProfit || 0)}</div>
        <div class="stat-label">${t('totalProfit')}</div>
      </div>
    </div>

    <!-- Gold Market Summary (TradingView) -->
    <div class="card" style="margin-bottom: var(--space-lg);">
      <div class="chart-header">
        <div class="chart-subtitle">Market Summary > Gold (XAU/USD)</div>
        <div id="admin-chart-price-box">
          <div class="loading-spinner" style="margin: 0; scale: 0.5;"></div>
        </div>
      </div>

      <div class="chart-container-rich" id="admin_tradingview_container" style="height: 450px;">
        <!-- TradingView Widget injected here -->
      </div>

      <div class="chart-meta">
        <span id="admin-chart-timestamp"></span> • Disclaimer
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">${t('pendingWithdrawals')}</div>
        </div>
        ${pendingCount > 0 ? `<button class="btn btn-outline btn-sm" onclick="navigateTo('${basePath}/transactions')">${t('viewAll')}</button>` : ''}
      </div>
      ${pendingCount > 0 ? `
        <div class="table-container">
          <table class="table">
            <thead>
              <tr>
                <th>${t('colId')}</th>
                <th>${t('colUser')}</th>
                <th>${t('colAmount')}</th>
                <th>${t('colDate')}</th>
                <th>${t('colStatus')}</th>
              </tr>
            </thead>
            <tbody>
              ${txData.transactions.map(tx => `
                <tr class="clickable-row" onclick="showWithdrawalDetailModal(${tx.id})">
                  <td>#${tx.id}</td>
                  <td>${escapeHtml(tx.user_name)}</td>
                  <td class="amount-negative">-${formatMoney(tx.amount)}</td>
                  <td>${formatDateTime(tx.created_at)}</td>
                  <td><span class="badge badge-pending">${t('pending')}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-state-icon">✅</div>
          <div class="empty-state-text">${t('noPending')}</div>
        </div>
      `}
    </div>
  `;

  // Initialize Bitcoin Chart
  setTimeout(() => loadAdminBitcoinChart(), 0);
}

// --- Withdrawal Detail Modal ---
async function showWithdrawalDetailModal(txId) {
  const tx = _pendingWithdrawals.find(t => t.id === txId);
  if (!tx) return;

  // Fetch user details for bank info
  let userInfo = null;
  try {
    const userData = await api(`/admin/users/${tx.user_id}`);
    userInfo = userData.user;
  } catch (e) { }

  openModal(t('withdrawalRequest'), `
    <div class="detail-card">
      <div class="detail-header">
        <div class="detail-avatar" style="font-size: 1.5rem;">📤</div>
        <div>
          <div class="detail-name">${t('withdrawal')} #${tx.id}</div>
          <div class="detail-email">${escapeHtml(tx.user_name)} (${escapeHtml(tx.user_email || '')})</div>
        </div>
        <div style="margin-left:auto;">
          <span class="badge badge-pending">${t('pending')}</span>
        </div>
      </div>

      <div class="detail-stats">
        <div class="detail-stat">
          <div class="detail-stat-value amount-negative" style="font-size:1.5rem;">-${formatMoney(tx.amount)}</div>
          <div class="detail-stat-label">${t('withdrawalAmount')}</div>
        </div>
      </div>

      <div class="detail-info">
        <div class="detail-row">
          <span class="detail-label">${t('colUser')}</span>
          <span class="detail-value">${escapeHtml(tx.user_name || '—')}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('email')}</span>
          <span class="detail-value">${escapeHtml(tx.user_email || '—')}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('phone')}</span>
          <span class="detail-value">${userInfo && userInfo.phone ? escapeHtml(userInfo.phone) : `<span class="text-muted">${t('noData')}</span>`}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('bankDetails')}</span>
          <span class="detail-value">${userInfo && userInfo.bank_detail ? escapeHtml(userInfo.bank_detail) : `<span class="text-muted">${t('noData')}</span>`}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('colNote')}</span>
          <span class="detail-value">${tx.note ? escapeHtml(tx.note) : '—'}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('createdAt')}</span>
          <span class="detail-value">${formatDateTime(tx.created_at)}</span>
        </div>
      </div>

      <div class="detail-actions">
        <button type="button" class="btn btn-success" onclick="event.stopPropagation(); approveTransaction(${tx.id})">✓ ${t('approve')}</button>
        <button type="button" class="btn btn-danger" onclick="event.stopPropagation(); rejectTransaction(${tx.id})">✗ ${t('reject')}</button>
      </div>
      <div style="margin-top: var(--space-sm);">
        <button type="button" class="btn btn-primary btn-block" onclick="event.stopPropagation(); showInvoiceFormModal(${tx.id}, ${tx.user_id}, '${escapeHtml(tx.user_name).replace(/'/g, "\\'")}', ${tx.amount})">📄 ${t('generateInvoice')}</button>
      </div>
    </div>
  `);
}

// --- Invoice Form Modal ---
let _invoiceItems = [];

function showInvoiceFormModal(txId, userId, userName, amountCents) {
  _invoiceItems = [
    { description: 'Withdrawal Amount', amount: (Math.abs(amountCents) / 100).toFixed(2) },
    { description: 'Processing Fee', amount: '0.00' }
  ];
  renderInvoiceForm(txId, userId, userName);
}

function renderInvoiceForm(txId, userId, userName) {
  openModal(t('generateInvoice'), `
    <div class="detail-card">
      <div class="mb-lg">
        <div class="card-subtitle">${t('colUser')}: <strong>${escapeHtml(userName)}</strong></div>
      </div>

      <div id="invoice-items">
        ${_invoiceItems.map((item, i) => `
          <div class="invoice-item-row" style="display:flex; gap:8px; margin-bottom:8px; align-items:center;">
            <input class="form-input" type="text" value="${escapeHtml(item.description)}" placeholder="${t('description')}" onchange="updateInvoiceItem(${i}, 'description', this.value)" style="flex:2;">
            <input class="form-input" type="number" step="0.01" value="${item.amount}" placeholder="0.00" onchange="updateInvoiceItem(${i}, 'amount', this.value)" style="flex:1; max-width:120px;">
            ${_invoiceItems.length > 1 ? `<button class="btn btn-danger btn-sm" onclick="removeInvoiceItem(${i}, ${txId}, ${userId}, '${escapeHtml(userName).replace(/'/g, "\\'")}')" style="flex-shrink:0;">✗</button>` : ''}
          </div>
        `).join('')}
      </div>

      <button class="btn btn-outline btn-sm btn-block mb-lg" onclick="addInvoiceItem(${txId}, ${userId}, '${escapeHtml(userName).replace(/'/g, "\\'")}')">+ ${t('addItem')}</button>

      <div class="form-group">
        <label class="form-label">${t('colNote')}</label>
        <textarea class="form-input" id="invoice-notes" placeholder="${t('invoiceNotesPlaceholder')}" rows="2"></textarea>
      </div>

      <div class="detail-stats mb-lg">
        <div class="detail-stat">
          <div class="detail-stat-value amount-positive">MYR ${_invoiceItems.reduce((s, item) => s + parseFloat(item.amount || 0), 0).toFixed(2)}</div>
          <div class="detail-stat-label">${t('total')}</div>
        </div>
      </div>

      <button class="btn btn-primary btn-block" id="create-invoice-btn" onclick="handleCreateInvoice(${txId}, ${userId})">📄 ${t('createInvoice')}</button>
    </div>
  `);
}

function updateInvoiceItem(index, field, value) {
  _invoiceItems[index][field] = value;
}

function addInvoiceItem(txId, userId, userName) {
  _invoiceItems.push({ description: '', amount: '0.00' });
  renderInvoiceForm(txId, userId, userName);
}

function removeInvoiceItem(index, txId, userId, userName) {
  _invoiceItems.splice(index, 1);
  renderInvoiceForm(txId, userId, userName);
}

async function handleCreateInvoice(txId, userId) {
  const btn = document.getElementById('create-invoice-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  const notes = document.getElementById('invoice-notes')?.value || '';

  // Validate items
  const validItems = _invoiceItems.filter(item => item.description && parseFloat(item.amount) > 0);
  if (validItems.length === 0) {
    showToast(t('addItemError'), 'error');
    btn.disabled = false;
    btn.textContent = `📄 ${t('createInvoice')}`;
    return;
  }

  try {
    const result = await api('/admin/invoices', {
      method: 'POST',
      body: {
        transaction_id: txId,
        user_id: userId,
        items: validItems.map(item => ({ description: item.description, amount: parseFloat(item.amount) })),
        notes: notes,
      }
    });
    closeModal();
    showToast(t('invoiceCreated'), 'success');
    showInvoiceViewModal(result.invoice.id);
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = `📄 ${t('createInvoice')}`;
  }
}

// --- Invoice View Modal (after creation from overview) ---
async function showInvoiceViewModal(invoiceId) {
  try {
    const data = await api(`/admin/invoices/${invoiceId}`);
    const txId = data.invoice.transaction_id;
    previewInvoiceInModal(invoiceId, txId);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function sendInvoiceEmail(invoiceId) {
  const btn = document.getElementById('send-email-btn') || document.getElementById('send-email-btn-preview');
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = t('sending');

  try {
    await api(`/admin/invoices/${invoiceId}/send-email`, { method: 'POST', body: {} });
    showToast(t('emailSent'), 'success');
    btn.textContent = `✅ ${t('emailSent')}`;
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = `📧 ${t('sendEmail')}`;
  }
}

// --- Users Tab ---
let userFilterStatus = '';
let userFilterRole = '';
let userSearchTerm = '';
let _adminUsersCache = [];
// --- User Table ---

async function renderAdminUsers(container, managedBy = null) {
  let endpoint = '/admin/users?';
  const params = [];
  if (userFilterStatus) params.push(`status=${userFilterStatus}`);
  if (userFilterRole) params.push(`role=${userFilterRole}`);
  if (userSearchTerm) params.push(`search=${encodeURIComponent(userSearchTerm)}`);
  if (managedBy) params.push(`managed_by=${managedBy}`);
  if (params.length) endpoint += params.join('&');

  const data = await api(endpoint);
  _adminUsersCache = data.users;

  container.innerHTML = `
    <div class="filter-bar">
      <input type="text" class="form-input" style="flex:2;" id="filter-user-search" placeholder="${t('searchUserPlaceholder') || 'Search name/email...'}" value="${escapeHtml(userSearchTerm)}" onkeyup="if(event.key === 'Enter') filterAdminUsers()">
      <select class="form-select" style="flex:1;" id="filter-user-status" onchange="filterAdminUsers()">
        <option value="">${t('allStatus')}</option>
        <option value="active" ${userFilterStatus === 'active' ? 'selected' : ''}>${t('active')}</option>
        <option value="suspended" ${userFilterStatus === 'suspended' ? 'selected' : ''}>${t('suspended')}</option>
      </select>
    </div>

    <div class="flex-between mb-sm" style="margin-top: calc(-1 * var(--space-md));">
      <div class="card-subtitle">${data.users.length} ${t('totalAccounts')}</div>
      <button class="btn btn-primary btn-sm" onclick="showCreateUserModal()">${t('createUser')}</button>
    </div>
    
    ${data.users.length > 0 ? `
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>${t('colId')}</th>
              <th>${t('name')}</th>
              <th>${t('email')}</th>
              <th>${t('role')}</th>
              <th>${t('balance')}</th>
              <th>${t('colStatus')}</th>
              <th>${t('joined')}</th>
            </tr>
          </thead>
          <tbody>
            ${data.users.map(user => `
              <tr class="clickable-row" onclick="showUserDetailModal(${user.id})">
                <td>#${user.id}</td>
                <td>
                  ${escapeHtml(user.name)}
                </td>
                <td>${escapeHtml(user.email)}</td>
                <td><span class="badge badge-${user.role}">${t(user.role)}</span></td>
                <td class="amount-positive">${formatMoney(user.balance)}</td>
                <td><span class="badge badge-${user.status}">${t(user.status)}</span></td>
                <td>${formatDate(user.created_at)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : `
      <div class="empty-state">
        <div class="empty-state-icon">👥</div>
        <div class="empty-state-text">${t('noData') || 'No users found'}</div>
      </div>
    `}
  `;
}

function filterAdminUsers() {
  userFilterStatus = document.getElementById('filter-user-status').value;
  userFilterRole = document.getElementById('filter-user-role').value;
  userSearchTerm = document.getElementById('filter-user-search').value;
  const content = document.getElementById('admin-content');
  renderAdminUsers(content);
}

// --- User Detail Modal ---
async function showUserDetailModal(userId) {
  try {
    const data = await api(`/admin/users/${userId}`);
    const u = data.user;
    const s = data.stats;

    openModal(t('userDetails'), `
      <div class="detail-card">
        <div class="detail-header">
          <div class="detail-avatar">${u.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)}</div>
          <div>
            <div class="detail-name">${escapeHtml(u.name)}</div>
            <div class="detail-email">${escapeHtml(u.email)}</div>
          </div>
          <div style="margin-left:auto;">
            <span class="badge badge-${u.status}">${t(u.status)}</span>
            <span class="badge badge-${u.role}">${t(u.role)}</span>
          </div>
        </div>

        ${u.role !== 'admin' ? `
          <div class="detail-stats">
            <div class="detail-stat">
              <div class="detail-stat-value amount-positive">${formatMoney(u.balance)}</div>
              <div class="detail-stat-label">${t('balance')}</div>
            </div>
            <div class="detail-stat">
              <div class="detail-stat-value">${formatMoneyShort(s.totalDeposits)}</div>
              <div class="detail-stat-label">${t('totalDeposits')}</div>
            </div>
            <div class="detail-stat">
              <div class="detail-stat-value">${formatMoneyShort(s.totalWithdrawals)}</div>
              <div class="detail-stat-label">${t('totalWithdrawals')}</div>
            </div>
            <div class="detail-stat">
              <div class="detail-stat-value amount-positive">${formatMoneyShort(s.totalProfit)}</div>
              <div class="detail-stat-label">${t('totalProfit')}</div>
            </div>
            <div class="detail-stat">
              <div class="detail-stat-value">${s.totalTransactions}</div>
              <div class="detail-stat-label">${t('totalTx')}</div>
            </div>
          </div>
        ` : ''}

        <div class="detail-info">
          <div class="detail-row">
            <span class="detail-label">${t('phone')}</span>
            <span class="detail-value">${u.phone ? escapeHtml(u.phone) : `<span class="text-muted">${t('noData')}</span>`}</span>
          </div>
          ${u.role !== 'admin' ? `
            <div class="detail-row">
              <span class="detail-label">${t('bankName')}</span>
              <span class="detail-value">${u.bank_detail ? escapeHtml(u.bank_detail.split(' - ')[0] || '') : `<span class="text-muted">${t('noData')}</span>`}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">${t('accountNumber')}</span>
              <span class="detail-value">${u.bank_detail && u.bank_detail.split(' - ')[1] ? escapeHtml(u.bank_detail.split(' - ')[1]) : `<span class="text-muted">${t('noData')}</span>`}</span>
            </div>
          ` : ''}
          <div class="detail-row">
            <span class="detail-label">${t('joined')}</span>
            <span class="detail-value">${formatDateTime(u.created_at)}</span>
          </div>
        </div>

        ${u.role !== 'admin' && data.transactions.length > 0 ? `
          <div class="detail-section-title">${t('recentTransactions')}</div>
          <div class="table-container">
            <table class="table table-compact">
              <thead>
                <tr>
                  <th>${t('colType')}</th>
                  <th>${t('colAmount')}</th>
                  <th>${t('colStatus')}</th>
                  <th>${t('colDate')}</th>
                </tr>
              </thead>
              <tbody>
                ${data.transactions.slice(0, 5).map(tx => `
                  <tr>
                    <td><span class="badge badge-${tx.type}">${t(tx.type)}</span></td>
                    <td class="${tx.type === 'withdrawal' ? 'amount-negative' : 'amount-positive'}">${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}</td>
                    <td><span class="badge badge-${tx.status}">${t(tx.status)}</span></td>
                    <td>${formatDate(tx.created_at)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        ${u.role !== 'admin' || currentUser.id === 1 ? `
          <div class="detail-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); showEditUserModal(${u.id}, '${escapeHtml(u.name).replace(/'/g, "\\'")}', '${escapeHtml(u.email).replace(/'/g, "\\'")}', '${u.status}', '${u.role}', '${u.phone || ''}')">${t('editUser')}</button>
            ${u.role !== 'admin' ? `
              <button type="button" class="btn btn-success btn-sm" onclick="event.stopPropagation(); showAddProfitModal(${u.id}, '${escapeHtml(u.name).replace(/'/g, "\\'")}')">📈 ${t('addProfit')}</button>
              <button type="button" class="btn btn-warning btn-sm" onclick="event.stopPropagation(); showAdjustBalanceModal(${u.id}, '${escapeHtml(u.name).replace(/'/g, "\\'")}', ${u.balance})">${t('adjustBalanceBtn')}</button>
            ` : ''}
            <button type="button" class="btn btn-primary btn-sm" onclick="event.stopPropagation(); loginAsUser(${u.id})">${t('loginAsUser')}</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteUser(${u.id})" ${u.id === currentUser.id ? 'disabled' : ''}>${t('deleteUser')}</button>
          </div>
        ` : ''}
      </div>
    `);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function showAddProfitModal(id, name) {
  openModal(t('addProfit'), `
    <div class="mb-lg">
      <div class="card-subtitle">${t('colUser')}: <strong>${escapeHtml(name)}</strong></div>
    </div>
    <form id="add-profit-form" onsubmit="handleApplyProfit(event, ${id})">
      <div class="form-group">
        <label class="form-label" for="ap-amount">${t('profitAmount')}</label>
        <input class="form-input" type="number" id="ap-amount" step="0.01" min="0.01" placeholder="e.g. 100.00" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="ap-note">${t('profitNote')}</label>
        <textarea class="form-input" id="ap-note" placeholder="e.g. Daily profit for fixed plan"></textarea>
      </div>
      <button type="submit" class="btn btn-success btn-block" id="ap-btn">${t('applyProfit')}</button>
    </form>
  `);
}

async function handleApplyProfit(event, id) {
  event.preventDefault();
  const btn = document.getElementById('ap-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  try {
    await api(`/admin/users/${id}/profit`, {
      method: 'PUT',
      body: {
        amount: parseFloat(document.getElementById('ap-amount').value),
        note: document.getElementById('ap-note').value,
      },
    });
    showToast(t('profitAdded'), 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('applyProfit');
  }
}

// --- Login As User ---
async function loginAsUser(userId) {
  showConfirmModal(t('confirm'), t('confirmLoginAs'), async () => {
    try {
      const data = await api(`/admin/users/${userId}/login-as`, { method: 'POST', body: {} });
      setAuth(data.token, data.user);
      closeModal();
      showToast(`${t('loginAsSuccess')}: ${data.user.name}`, 'success');
      navigateTo('/dashboard');
      renderNavbar(true);
      renderUserDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

// --- Delete User ---
async function deleteUser(userId) {
  showConfirmModal(t('confirm'), t('confirmDeleteUser'), async () => {
    try {
      await api(`/admin/users/${userId}`, { method: 'DELETE' });
      showToast(t('userDeleted') || 'User deleted successfully', 'success');
      closeModal();
      renderAdminDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, 'danger');
}

// --- Transactions Tab ---
let txFilterStatus = '';
let txFilterType = '';

let _adminTxCache = [];

async function renderAdminTransactions(container, managedBy = null) {
  let endpoint = '/admin/transactions?limit=50';
  if (txFilterStatus) endpoint += `&status=${txFilterStatus}`;
  if (txFilterType) endpoint += `&type=${txFilterType}`;
  if (managedBy) endpoint += `&managed_by=${managedBy}`;

  const data = await api(endpoint);
  _adminTxCache = data.transactions;

  container.innerHTML = `
    <div class="filter-bar">
      <select class="form-select" id="filter-status" onchange="filterAdminTransactions()">
        <option value="">${t('allStatus')}</option>
        <option value="pending" ${txFilterStatus === 'pending' ? 'selected' : ''}>${t('pending')}</option>
        <option value="completed" ${txFilterStatus === 'completed' ? 'selected' : ''}>${t('completed')}</option>
        <option value="rejected" ${txFilterStatus === 'rejected' ? 'selected' : ''}>${t('rejected')}</option>
      </select>
      <select class="form-select" id="filter-type" onchange="filterAdminTransactions()">
        <option value="">${t('allTypes')}</option>
        <option value="deposit" ${txFilterType === 'deposit' ? 'selected' : ''}>${t('deposits')}</option>
        <option value="withdrawal" ${txFilterType === 'withdrawal' ? 'selected' : ''}>${t('withdrawals')}</option>
        <option value="adjustment" ${txFilterType === 'adjustment' ? 'selected' : ''}>${t('adjustments')}</option>
      </select>
      <div class="card-subtitle" style="margin-left:auto;">${data.total} ${t('transactions')}</div>
    </div>

    ${data.transactions.length > 0 ? `
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>${t('colId')}</th>
              <th>${t('colUser')}</th>
              <th>${t('colType')}</th>
              <th>${t('colAmount')}</th>
              <th>${t('colStatus')}</th>
              <th>${t('colDate')}</th>
            </tr>
          </thead>
          <tbody>
            ${data.transactions.map(tx => `
              <tr class="clickable-row" onclick="showTransactionDetailModal(${tx.id})">
                <td>#${tx.id}</td>
                <td>${escapeHtml(tx.user_name || '')}</td>
                <td><span class="badge badge-${tx.type}">${t(tx.type)}</span></td>
                <td class="${tx.type === 'deposit' || tx.type === 'adjustment' ? 'amount-positive' : 'amount-negative'}">
                  ${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}
                </td>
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
        <div class="empty-state-text">${t('noTransactionsFound')}</div>
      </div>
    `}
  `;
}

function filterAdminTransactions() {
  txFilterStatus = document.getElementById('filter-status').value;
  txFilterType = document.getElementById('filter-type').value;
  const content = document.getElementById('admin-content');
  renderAdminTransactions(content);
}

// --- Transaction Detail Modal (fetches invoices) ---
async function showTransactionDetailModal(txId) {
  const tx = _adminTxCache.find(t => t.id === txId);
  if (!tx) return;

  // Fetch invoices for this transaction
  let invoices = [];
  try {
    const invData = await api(`/admin/invoices/by-transaction/${tx.id}`);
    invoices = invData.invoices || [];
  } catch (e) { }

  const isWithdrawalPending = tx.type === 'withdrawal' && tx.status === 'pending';

  openModal(t('transactionDetails'), `
    <div class="detail-card">
      <div class="detail-header">
        <div class="detail-avatar" style="font-size: 1.5rem;">${tx.type === 'deposit' ? '📥' : tx.type === 'withdrawal' ? '📤' : '⚙️'}</div>
        <div>
          <div class="detail-name">#${tx.id} — ${t(tx.type)}</div>
          <div class="detail-email">${escapeHtml(tx.user_name || '')} (${escapeHtml(tx.user_email || '')})</div>
        </div>
        <div style="margin-left:auto;">
          <span class="badge badge-${tx.status}">${t(tx.status)}</span>
        </div>
      </div>

      <div class="detail-stats">
        <div class="detail-stat">
          <div class="detail-stat-value ${tx.type === 'withdrawal' ? 'amount-negative' : 'amount-positive'}">${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}</div>
          <div class="detail-stat-label">${t('colAmount')}</div>
        </div>
      </div>

      <div class="detail-info">
        <div class="detail-row">
          <span class="detail-label">${t('colUser')}</span>
          <span class="detail-value">${escapeHtml(tx.user_name || '—')}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('colType')}</span>
          <span class="detail-value"><span class="badge badge-${tx.type}">${t(tx.type)}</span></span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('colMethod')}</span>
          <span class="detail-value">${tx.payment_method}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('colStatus')}</span>
          <span class="detail-value"><span class="badge badge-${tx.status}">${t(tx.status)}</span></span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('colNote')}</span>
          <span class="detail-value">${tx.note ? escapeHtml(tx.note) : '—'}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('processedBy')}</span>
          <span class="detail-value">${tx.processor_name ? escapeHtml(tx.processor_name) : '—'}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">${t('createdAt')}</span>
          <span class="detail-value">${formatDateTime(tx.created_at)}</span>
        </div>
      </div>

      ${invoices.length > 0 ? `
        <div class="detail-section-title">${t('invoices')} (${invoices.length})</div>
        <div class="table-container">
          <table class="table table-compact">
            <thead><tr><th>${t('invoice')}</th><th>${t('total')}</th><th>${t('colDate')}</th><th></th></tr></thead>
            <tbody>
              ${invoices.map(inv => `
                <tr>
                  <td><strong>${escapeHtml(inv.invoice_number)}</strong></td>
                  <td>MYR ${(inv.total / 100).toFixed(2)}</td>
                  <td>${formatDate(inv.created_at)}</td>
                  <td><button type="button" class="btn btn-outline btn-sm" onclick="event.stopPropagation(); previewInvoiceInModal(${inv.id}, ${tx.id})">📄 ${t('previewInvoice')}</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}

      ${isWithdrawalPending ? `
        <div class="detail-actions">
          <button type="button" class="btn btn-primary" onclick="event.stopPropagation(); showInvoiceFormModal(${tx.id}, ${tx.user_id}, '${escapeHtml(tx.user_name).replace(/'/g, "\\'")}', ${tx.amount})">📄 ${t('generateInvoice')}</button>
          <button type="button" class="btn btn-success" onclick="event.stopPropagation(); approveTransaction(${tx.id})">✓ ${t('approve')}</button>
          <button type="button" class="btn btn-danger" onclick="event.stopPropagation(); rejectTransaction(${tx.id})">✗ ${t('reject')}</button>
        </div>
      ` : tx.status === 'pending' ? `
        <div class="detail-actions">
          <button type="button" class="btn btn-success" onclick="event.stopPropagation(); approveTransaction(${tx.id})">✓ ${t('approve')}</button>
          <button type="button" class="btn btn-danger" onclick="event.stopPropagation(); rejectTransaction(${tx.id})">✗ ${t('reject')}</button>
        </div>
      ` : ''}
    </div>
  `);
}

// --- Invoice Preview in Modal (with Back button) ---
async function previewInvoiceInModal(invoiceId, txId) {
  try {
    const data = await api(`/admin/invoices/${invoiceId}`);
    const inv = data.invoice;
    const user = data.user;
    const baseUrl = window.location.origin;
    const invoiceUrl = `${baseUrl}/api/invoice/${inv.token}`;

    // WhatsApp link
    const waMsg = encodeURIComponent(
      `*Invoice ${inv.invoice_number}*\n` +
      `From: BC Investment Group\n\n` +
      `Please find your invoice attached below. Thank you!`
    );
    const waPhone = user.phone ? user.phone.replace(/[^0-9]/g, '') : '';
    const waLink = waPhone ? `https://wa.me/${waPhone}?text=${waMsg}` : `https://wa.me/?text=${waMsg}`;

    openModal(`📄 ${inv.invoice_number}`, `
      <div class="detail-card">
        <iframe src="${invoiceUrl}" class="invoice-iframe"></iframe>

        <div class="detail-actions" style="flex-direction:column; gap:var(--space-sm);">
          <div style="display:flex; gap:var(--space-sm); flex-wrap:wrap;">
            <a href="${invoiceUrl}" target="_blank" class="btn btn-primary" style="flex:1; text-align:center; text-decoration:none;">📥 ${t('downloadInvoice')}</a>
            <button onclick="shareInvoiceToWhatsApp('${inv.token}', '${inv.invoice_number}', '${waPhone}', '${waMsg}')" class="btn btn-success" style="flex:1;">💬 ${t('sendWhatsApp')}</button>
          </div>
          <button class="btn btn-primary btn-block" id="send-email-btn-preview" onclick="sendInvoiceEmail(${inv.id})">📧 ${t('sendEmail')}</button>
          ${txId ? `<button class="btn btn-outline btn-block" onclick="showTransactionDetailModal(${txId})">← ${t('back')}</button>` : ''}
        </div>
      </div>
    `);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function shareInvoiceToWhatsApp(token, invoiceNumber, phone, textMsg) {
  // 1. Check if Bot is ready on backend
  try {
    const statusData = await api('/admin/whatsapp/status');
    if (statusData.status === 'READY') {
      showToast('Sending via WhatsApp Bot...', 'info');
      await api('/admin/whatsapp/send-invoice', {
        method: 'POST',
        body: { token, phone, message: decodeURIComponent(textMsg) }
      });
      showToast('Invoice sent via WhatsApp Bot!', 'success');
      return;
    }
  } catch (e) {
    console.warn('Bot check failed, falling back to Web Share', e);
  }

  // 2. Fallback: Try Web Share API (File sharing - client side)
  const url = `${window.location.origin}/api/invoice/${token}`;
  if (navigator.share && navigator.canShare) {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const file = new File([blob], `Invoice_${invoiceNumber}.pdf`, { type: 'application/pdf' });

      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Invoice ${invoiceNumber}`,
          text: decodeURIComponent(textMsg)
        });
        return; // Success
      }
    } catch (err) {
      console.warn('Web Share failed, falling back to link', err);
    }
  }

  // 3. Last Fallback: Open WhatsApp Web/App Link
  const waLink = phone ? `https://wa.me/${phone}?text=${textMsg}` : `https://wa.me/?text=${encodeURIComponent('View invoice: ' + url)}`;
  window.open(waLink, '_blank');
}

// --- Modals ---

// --- Create User Modal ---
function showCreateUserModal() {
  const isRoot = currentUser && parseInt(currentUser.id) === 1;
  let adminOptions = '';

  if (isRoot) {
    adminOptions = `
      <div class="form-group">
        <label class="form-label">Assign To Managed Admin</label>
        <select class="form-select" id="create-user-managed-by">
          <option value="">${t('loading')}</option>
        </select>
      </div>
    `;
    // Fetch list in background
    setTimeout(async () => {
      try {
        const data = await api('/admin/sub-admins');
        const select = document.getElementById('create-user-managed-by');
        if (select) {
          select.innerHTML = data.admins.map(a => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
        }
      } catch (e) {
        console.error('Failed to fetch admins list', e);
        const select = document.getElementById('create-user-managed-by');
        if (select) select.innerHTML = `<option value="1">System Admin (Self)</option>`;
      }
    }, 0);
  }

  openModal(t('createUser'), `
    <form id="create-user-form" onsubmit="handleCreateUser(event)">
      <div class="form-group">
        <label class="form-label">${t('name')}</label>
        <input type="text" class="form-input" id="create-user-name" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('email')}</label>
        <input type="email" class="form-input" id="create-user-email" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('password')}</label>
        <input type="password" class="form-input" id="create-user-password" minlength="6" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('phone')} (${t('optional') || 'Optional'})</label>
        <input type="tel" class="form-input" id="create-user-phone" placeholder="e.g. +60123456789">
      </div>
      ${adminOptions}
      <button type="submit" class="btn btn-primary btn-block" id="create-user-submit">${t('createUser')}</button>
    </form>
  `);
}

async function handleCreateUser(e) {
  e.preventDefault();
  const btn = document.getElementById('create-user-submit');
  btn.disabled = true;
  btn.textContent = t('processing');

  const name = document.getElementById('create-user-name').value;
  const email = document.getElementById('create-user-email').value;
  const password = document.getElementById('create-user-password').value;
  const phone = document.getElementById('create-user-phone').value;
  const managed_by = document.getElementById('create-user-managed-by')?.value;

  try {
    await api('/admin/users', {
      method: 'POST',
      body: { name, email, password, managed_by, phone }
    });
    showToast(t('userCreated'), 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('createUser');
  }
}

function showEditUserModal(id, name, email, status, role, phone = '') {
  const isRoot = currentUser && parseInt(currentUser.id) === 1;
  let adminOptions = '';

  if (isRoot && parseInt(id) !== parseInt(currentUser.id)) {
    adminOptions = `
      <div class="form-group">
        <label class="form-label">Managed By</label>
        <select class="form-select" id="eu-managed-by">
          <option value="">${t('loading')}</option>
        </select>
      </div>
    `;

    // Fetch and populate in background
    setTimeout(async () => {
      try {
        const data = await api('/admin/sub-admins');
        const userFull = _adminUsersCache.find(u => u.id === id);
        const select = document.getElementById('eu-managed-by');
        if (select) {
          select.innerHTML = data.admins.map(a => `<option value="${a.id}" ${userFull && parseInt(userFull.managed_by) === a.id ? 'selected' : ''}>${escapeHtml(a.name)}</option>`).join('');
        }
      } catch (e) {
        console.error('Failed to fetch admins list', e);
        const select = document.getElementById('eu-managed-by');
        if (select) select.innerHTML = `<option value="1">System Admin (Self)</option>`;
      }
    }, 0);
  }

  openModal('Edit User', `
    <form id="edit-user-form" onsubmit="handleEditUser(event, ${id})">
      <div class="form-group">
        <label class="form-label" for="eu-name">${t('fullName')}</label>
        <input class="form-input" type="text" id="eu-name" value="${escapeHtml(name)}" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-email">${t('email')}</label>
        <input class="form-input" type="email" id="eu-email" value="${escapeHtml(email)}" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-password">${t('password')}</label>
        <input class="form-input" type="password" id="eu-password" placeholder="••••••" minlength="6">
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-role">${t('role')}</label>
        <select class="form-select" id="eu-role">
          <option value="user" ${role === 'user' ? 'selected' : ''}>${t('user')}</option>
          ${currentUser.id === 1 ? `<option value="admin" ${role === 'admin' ? 'selected' : ''}>${t('admin')}</option>` : ''}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-phone">${t('phone')} (${t('optional') || 'Optional'})</label>
        <input class="form-input" type="tel" id="eu-phone" value="${phone || ''}" placeholder="e.g. +60123456789">
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-status">${t('colStatus')}</label>
        <select class="form-select" id="eu-status">
          <option value="active" ${status === 'active' ? 'selected' : ''}>${t('active')}</option>
          <option value="suspended" ${status === 'suspended' ? 'selected' : ''}>${t('suspended')}</option>
        </select>
      </div>
      ${adminOptions}
      <button type="submit" class="btn btn-primary btn-block" id="eu-btn">${t('submit')}</button>
    </form>
  `);
}

async function handleEditUser(event, id) {
  event.preventDefault();
  const btn = document.getElementById('eu-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  const body = {
    name: document.getElementById('eu-name').value,
    email: document.getElementById('eu-email').value,
    status: document.getElementById('eu-status').value,
    role: document.getElementById('eu-role').value,
    phone: document.getElementById('eu-phone').value,
  };

  const password = document.getElementById('eu-password').value;
  if (password) body.password = password;

  const managed_by = document.getElementById('eu-managed-by')?.value;
  if (managed_by) body.managed_by = managed_by;

  try {
    // Proactive UI Security: Sub-Admins cannot modify roles or other admins
    if (currentUser.id !== 1 && (body.role === 'admin' || body.admin_active !== undefined)) {
      return showToast('Unauthorized: Only Root Admin can modify admin accounts', 'error');
    }

    await api(`/admin/users/${id}`, { method: 'PUT', body });
    showToast('User updated', 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('submit');
  }
}

function showAdjustBalanceModal(id, name, currentBalance) {
  openModal(t('adjustBalance'), `
    <div class="mb-lg">
      <div class="card-subtitle">${t('colUser')}: <strong>${escapeHtml(name)}</strong></div>
      <div class="card-subtitle">${t('currentBalance')}: <strong>${formatMoney(currentBalance)}</strong></div>
    </div>
    <form id="adjust-balance-form" onsubmit="handleAdjustBalance(event, ${id})">
      <div class="form-group">
        <label class="form-label" for="ab-amount">${t('adjustmentAmount')}</label>
        <input class="form-input" type="number" id="ab-amount" step="0.01" placeholder="e.g. 100 or -50" required>
        <div class="form-hint">${t('adjustmentHint')}</div>
      </div>
      <div class="form-group">
        <label class="form-label" for="ab-note">${t('reason')}</label>
        <textarea class="form-input" id="ab-note" placeholder="..."></textarea>
      </div>
      <button type="submit" class="btn btn-warning btn-block" id="ab-btn">${t('applyAdjustment')}</button>
    </form>
  `);
}

async function handleAdjustBalance(event, id) {
  event.preventDefault();
  const btn = document.getElementById('ab-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  try {
    await api(`/admin/users/${id}/balance`, {
      method: 'PUT',
      body: {
        amount: parseFloat(document.getElementById('ab-amount').value),
        note: document.getElementById('ab-note').value,
      },
    });
    showToast(t('balanceAdjusted'), 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('applyAdjustment');
  }
}

// --- Transaction Actions ---
async function approveTransaction(id) {
  showConfirmModal(t('confirm'), t('confirmApprove'), async () => {
    try {
      await api(`/admin/transactions/${id}/approve`, { method: 'PUT', body: {} });
      showToast(t('transactionApproved'), 'success');
      closeModal();
      renderAdminDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, 'primary');
}

async function rejectTransaction(id) {
  showConfirmModal(t('confirm'), t('confirmReject'), async () => {
    try {
      await api(`/admin/transactions/${id}/reject`, { method: 'PUT', body: {} });
      showToast(t('transactionRejected'), 'info');
      closeModal();
      renderAdminDashboard();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, 'danger');
}

// ============================================
// ADMINS MANAGEMENT (ROOT ONLY)
// ============================================

async function renderAdminAdmins(container) {
  container.innerHTML = `<div class="loading-spinner"><div class="spinner"></div></div>`;
  try {
    const data = await api('/admin/sub-admins');

    container.innerHTML = `

      <div class="stats-grid">
      ${data.admins.map(admin => `
          <div class="stat-card ${admin.admin_active ? 'accent-blue' : 'accent-red'}" 
               style="cursor: pointer; min-height: 200px; display: flex; flex-direction: column; justify-content: space-between;"
               onclick="navigateTo('/portal/admin-${admin.unique_id || admin.id}')">
            
            <div class="stat-main">
              <div class="stat-icon" style="font-size: 1.8rem; margin-bottom: var(--space-xs);">👤</div>
              <div class="stat-value" style="font-size: 2.2rem; font-weight: 800; letter-spacing: -0.5px; color: var(--text-primary);">
                ${admin.userCount || 0} <span style="font-size: 1rem; font-weight: 600; color: var(--text-secondary); margin-left: 4px;">${t('navUsers').split(' ')[1] || t('navUsers')}</span>
              </div>
              <div class="stat-label" style="font-size: 0.95rem; font-weight: 700; color: var(--accent-primary); text-transform: none; letter-spacing: 0;">
                ${t('adminLabel')} ( ${escapeHtml(admin.name || admin.email.split('@')[0])} )
              </div>
            </div>
            
            <div class="stat-footer" style="padding-top: var(--space-md); border-top: 1px solid rgba(255,255,255,0.06); display: flex; justify-content: flex-end; align-items: center;">
                <button class="btn btn-xs ${admin.admin_active ? 'btn-danger' : 'btn-success'}" 
                  style="font-size: 0.65rem; font-weight: 800; padding: 4px 10px; border-radius: 6px; text-transform: uppercase;"
                  onclick="event.stopPropagation(); toggleAdminStatus(${admin.id}, ${admin.admin_active ? 0 : 1})">
                  ${admin.admin_active ? t('disable') : t('enable')}
                </button>
            </div>
        </div>
      `).join('')}
      </div>
      
    `;
  } catch (err) {
    container.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function showCreateAdminModal() {
  openModal(t('createNewAdmin'), `
    <p class="text-muted mb-lg" style="font-size: 0.9rem;">${t('adminCreateHint')}</p>
    <form onsubmit="handleCreateAdmin(event)">
      <div class="form-group">
        <label class="form-label">${t('fullName')}</label>
        <input type="text" class="form-input" id="admin-name" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('email')}</label>
        <input type="email" class="form-input" id="admin-email" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('password')}</label>
        <input type="password" class="form-input" id="admin-password" minlength="6" required>
      </div>
      <button type="submit" class="btn btn-primary btn-block" id="create-admin-btn">${t('adminLabel')}</button>
    </form>
  `);
}

async function handleCreateAdmin(e) {
  e.preventDefault();
  const btn = document.getElementById('create-admin-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  const name = document.getElementById('admin-name').value;
  const email = document.getElementById('admin-email').value;
  const password = document.getElementById('admin-password').value;

  try {
    await api('/admin/users', {
      method: 'POST',
      body: { name, email, password, role: 'admin', managed_by: 1 }
    });
    closeModal();
    showToast(t('adminCreatedSuccess'), 'success');
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('adminLabel');
  }
}

async function toggleAdminStatus(id, active) {
  try {
    await api(`/admin/sub-admins/${id}/toggle`, {
      method: 'POST',
      body: { active }
    });
    showToast(active ? t('adminAccessEnabled') : t('adminAccessDisabled'), 'success');
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * RENDER ADMIN PORTAL
 * Simulated dashboard for a specific sub-admin
 */
async function renderAdminPortal(adminSlug, subTab = 'overview') {
  const container = document.getElementById('app');
  if (!container) return;

  const isRoot = currentUser && parseInt(currentUser.id) === 1;
  const mySlug = currentUser.name.toLowerCase().replace(/\s+/g, '-');

  container.innerHTML = `<div class="loading-spinner"><div class="spinner"></div></div>`;

  try {
    // Fetch target admin details
    let targetAdmin = null;
    const adminsData = await api('/admin/sub-admins');

    if (!adminsData || !adminsData.admins) {
      throw new Error('Failed to load administrator data');
    }

    // Resolve slug to admin
    targetAdmin = adminsData.admins.find(a =>
      a.unique_id === adminSlug ||
      a.id === parseInt(adminSlug) ||
      a.name.toLowerCase().replace(/\s+/g, '-') === adminSlug
    );

    if (!targetAdmin) {
      showToast('Admin not found', 'error');
      navigateTo(isRoot ? '/system-admin' : '/admin');
      return;
    }

    const viewingSelf = parseInt(currentUser.id) === targetAdmin.id;

    container.innerHTML = `
      ${isRoot && !viewingSelf ? `
        <div class="portal-indicator">
          <div class="portal-text">
            <div class="portal-badge">${t('simulatedView')}</div>
            <span>${t('viewingPortal')} ${targetAdmin.name}</span>
          </div>
          <div class="portal-actions">
            <button class="btn btn-sm btn-primary" onclick="loginAsUser(${targetAdmin.id})">
              ${t('loginAsAdmin')}
            </button>
            <button class="btn btn-sm btn-danger" onclick="confirmDeleteAdminPortal(${targetAdmin.id}, '${targetAdmin.name.replace(/'/g, "\\'")}')">
              ${t('deleteAdmin')}
            </button>
            <button class="btn btn-sm btn-outline" onclick="navigateTo('/system-admin')">
              ${t('back')}
            </button>
          </div>
        </div>
      ` : `
        <div class="page-header">
          <div>
            <h1 class="page-title">${viewingSelf ? t('adminDashboard') : `Admin Portal (${targetAdmin.name})`}</h1>
            <p class="page-subtitle">${viewingSelf ? t('adminSubtitle') : 'Manage users, transactions, and system operations'}</p>
          </div>
        </div>
      `}

      <div class="card portal-card">
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <div class="tab-container" style="flex:1;">
            <button class="tab-btn ${subTab === 'overview' ? 'active' : ''}" onclick="navigateTo('/portal/admin-${adminSlug}/overview')">
              ${t('navOverview')}
            </button>
            <button class="tab-btn ${subTab === 'users' ? 'active' : ''}" onclick="navigateTo('/portal/admin-${adminSlug}/users')">
              ${t('navUsers')}
            </button>
            <button class="tab-btn ${subTab === 'transactions' ? 'active' : ''}" onclick="navigateTo('/portal/admin-${adminSlug}/transactions')">
              ${t('navTransactions')}
            </button>
            <button class="tab-btn ${subTab === 'chat' ? 'active' : ''}" onclick="navigateTo('/portal/admin-${adminSlug}/chat')" style="position:relative;">
              💬 Chat
              <span id="chat-badge" class="chat-badge" style="top:-8px; right:-8px; border-color:transparent;">0</span>
            </button>
          </div>
        </div>
        
        <div id="portal-content" style="margin-top: var(--space-xl);"></div>
      </div>
    `;

    const subContainer = document.getElementById('portal-content');

    // Pass the portal ID to the rendering functions to filter data
    if (subTab === 'overview') {
      renderAdminOverview(subContainer, targetAdmin.id);
    } else if (subTab === 'users') {
      renderAdminUsers(subContainer, targetAdmin.id);
    } else if (subTab === 'transactions') {
      renderAdminTransactions(subContainer, targetAdmin.id);
    } else if (subTab === 'chat') {
      renderAdminChatInline(subContainer);
    }

  } catch (err) {
    showToast(err.message, 'error');
    navigateTo(isRoot ? '/system-admin' : '/');
  }
}

/**
 * OPEN ADMIN PORTAL MODAL
 */
function openAdminPortalModal(adminId) {
  openModal('Admin Portal', '<div id="admin-portal-modal-container"></div>', true);
  const container = document.getElementById('admin-portal-modal-container');
  renderAdminPortal(adminId.toString(), 'overview', container);
}

/**
 * SWITCH MODAL TAB
 */
function switchModalTab(adminId, tabName) {
  const container = document.getElementById('admin-portal-modal-container');
  if (container) {
    renderAdminPortal(adminId.toString(), tabName, container);
  }
}

/**
 * CONFIRM DELETE ADMIN PORTAL
 */
function confirmDeleteAdminPortal(adminId, adminName) {
  showConfirmModal(
    t('confirmDeleteAdmin'),
    t('deleteAdminWarning').replace('{name}', adminName),
    async () => {
      try {
        const res = await api('/admin/users/' + adminId, { method: 'DELETE' });
        closeModal();
        showToast(t('adminDeletedSuccess'), 'success');
        navigateTo('/system-admin');
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    'danger'
  );
}

// --- Admin Bitcoin Chart (Market Context) ---

async function updateAdminBitcoinTimeframe(days, btn) {
  if (btn) {
    document.querySelectorAll('.time-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  }
  await loadAdminBitcoinChart(days);
}

async function loadAdminBitcoinChart() {
  const container = document.getElementById('admin_tradingview_container');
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
    const priceBox = document.getElementById('admin-chart-price-box');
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

    const timestampBox = document.getElementById('admin-chart-timestamp');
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
      "container_id": "admin_tradingview_container"
    });

  } catch (err) {
    console.error('Admin Chart Error:', err);
    const priceBox = document.getElementById('admin-chart-price-box');
    if (priceBox) priceBox.innerHTML = `
      <div style="color: var(--accent-danger); font-size: var(--font-sm); display: flex; align-items: center; gap: 8px;">
        ⚠️ Failed to load data
        <button type="button" class="btn btn-xs btn-outline" style="padding: 2px 8px; font-size: 10px; cursor: pointer;" onclick="loadAdminBitcoinChart()">Retry</button>
      </div>
    `;
  }
}

// --- System Admin: Global Users List Modal ---
async function showSystemUsersModal() {
  openModal(t('globalUserList'), `<div class="loading-spinner"><div class="spinner"></div></div>`, 'wide');
  const modalBody = document.querySelector('.modal-body');

  try {
    const data = await api('/admin/system/users');

    modalBody.innerHTML = `
      <div class="table-container" style="max-height: 70vh; overflow-y: auto;">
        <table class="table">
          <thead>
            <tr>
              <th style="width: 80px;">ID</th>
              <th>User</th>
              <th style="text-align: right;">Registered By</th>
            </tr>
          </thead>
          <tbody>
            ${data.users.map(u => `
              <tr class="clickable-row" onclick="closeModal(); showUserDetailModal(${u.id})">
                <td style="vertical-align: top;">
                  <div style="font-weight: 700; color: var(--text-muted); padding-top: 4px;">#${u.id}</div>
                </td>
                <td>
                  <div style="font-weight: 800; color: var(--text-primary); font-size: 1.05rem;">${escapeHtml(u.name)}</div>
                  <div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 2px;">${escapeHtml(u.email)}</div>
                </td>
                <td style="text-align: right; vertical-align: top;">
                  <div style="font-weight: 700; color: var(--accent-primary);">${escapeHtml(u.moderator_name || 'System Admin')}</div>
                  <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">${formatDate(u.created_at)}</div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    modalBody.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

// --- Audit Log Modal ---
let _auditLogPage = 1;

function getActionMeta(action) {
  const map = {
    user_created: { icon: '👤', label: 'User Created', color: '#22c55e' },
    user_updated: { icon: '✏️', label: 'User Updated', color: '#f59e0b' },
    user_deleted: { icon: '🗑️', label: 'User Deleted', color: '#ef4444' },
    admin_enabled: { icon: '✅', label: 'Admin Enabled', color: '#22c55e' },
    admin_disabled: { icon: '⛔', label: 'Admin Disabled', color: '#ef4444' },
    tx_approved: { icon: '✅', label: 'Tx Approved', color: '#22c55e' },
    tx_rejected: { icon: '❌', label: 'Tx Rejected', color: '#ef4444' },
    tx_created: { icon: '💰', label: 'Transaction', color: '#6366f1' },
    invoice_created: { icon: '📄', label: 'Invoice Created', color: '#8b5cf6' },
    invoice_sent: { icon: '📤', label: 'Invoice Sent', color: '#06b6d4' },
    login: { icon: '🔐', label: 'Login', color: '#3b82f6' },
    profit_added: { icon: '📈', label: 'Profit Added', color: '#10b981' },
    whatsapp_init: { icon: '🤖', label: 'WhatsApp Init', color: '#25d366' },
    whatsapp_disconnect: { icon: '📵', label: 'WhatsApp Off', color: '#ef4444' },
    // -- Chat Actions --
    delete_chat_message: { icon: '🗑️', label: 'Chat Delete', color: '#f43f5e' },
    star_message: { icon: '⭐', label: 'Message Star', color: '#eab308' },
    unstar_message: { icon: '⚪', label: 'Message Unstar', color: '#94a3b8' },
    pin_message: { icon: '📌', label: 'Message Pin', color: '#6366f1' },
    unpin_message: { icon: '📍', label: 'Message Unpin', color: '#94a3b8' },
    // -- User Actions --
    deposit_requested: { icon: '📥', label: 'Deposit Req', color: '#10b981' },
    withdrawal_requested: { icon: '📤', label: 'Withdrawal Req', color: '#f43f5e' },
    settings_updated: { icon: '⚙️', label: 'Profile Update', color: '#0ea5e9' },
    password_changed: { icon: '🔑', label: 'Pwd Changed', color: '#8b5cf6' },
  };
  return map[action] || { icon: '📝', label: action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), color: '#888' };
}

async function showAuditLogModal(page = 1, filter = '') {
  _auditLogPage = page;

  openModal('📋 System Activity Logs', `
    <div style="margin-bottom: var(--space-md);">
      <div id="audit-filter-chips" style="display: flex; gap: 8px; margin-bottom: var(--space-md); overflow-x: auto; padding-bottom: 4px;">
        <button class="btn btn-sm ${!filter ? 'btn-primary' : 'btn-outline'}" onclick="showAuditLogModal(1, '')">🏷️ All</button>
        <button class="btn btn-sm ${filter === 'user' ? 'btn-primary' : 'btn-outline'}" onclick="showAuditLogModal(1, 'user')">👥 Users</button>
        <button class="btn btn-sm ${filter === 'tx|profit|invoice' ? 'btn-primary' : 'btn-outline'}" onclick="showAuditLogModal(1, 'tx|profit|invoice')">💰 Money</button>
        <button class="btn btn-sm ${filter === 'admin|login' ? 'btn-primary' : 'btn-outline'}" onclick="showAuditLogModal(1, 'admin|login')">⚙️ System</button>
      </div>
      <input type="text" id="audit-log-search" class="form-input" placeholder="🔍 Search logs..." 
        value="${filter && !filter.includes('|') && filter !== 'user' ? filter : ''}" 
        onkeydown="if(event.key==='Enter') showAuditLogModal(1, this.value)"
        style="width: 100%; background: var(--bg-primary); border: 1px solid var(--border-color); color: var(--text-primary);">
    </div>
    <div id="audit-log-content" class="text-center" style="padding: var(--space-md) 0;">
      <div class="loading-spinner"><div class="spinner"></div></div>
    </div>
  `);

  try {
    const params = new URLSearchParams({ page, limit: 30 });
    if (filter) params.append('filter', filter);

    const data = await api(`/admin/audit-logs?${params}`);
    const container = document.getElementById('audit-log-content');

    if (!data.logs || data.logs.length === 0) {
      container.innerHTML = `
        <div style="padding: 40px 0; opacity: 0.5;">
          <div style="font-size: 3rem; margin-bottom: var(--space-sm);">📋</div>
          <p>No activity logs yet</p>
        </div>
      `;
      return;
    }

    const logsHtml = data.logs.map(log => {
      const meta = getActionMeta(log.action);
      const time = new Date(log.created_at + 'Z');
      const timeStr = time.toLocaleString('en-MY', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: true
      });

      return `
        <div style="display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border-color); align-items: flex-start; text-align: left;">
          <div style="width: 36px; height: 36px; border-radius: 8px; background: ${meta.color}18; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 1.1rem;">
            ${meta.icon}
          </div>
          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;">
              <span style="font-size: 11px; font-weight: 600; color: ${meta.color}; text-transform: uppercase; letter-spacing: 0.5px;">${meta.label}</span>
              <span style="font-size: 10px; color: var(--text-muted); white-space: nowrap;">${timeStr}</span>
            </div>
            <div style="font-size: 13px; color: var(--text-primary); margin-top: 3px; line-height: 1.4;">${log.details || '—'}</div>
            <div style="font-size: 10px; color: var(--text-muted); margin-top: 3px;">
              by <strong>${log.actor_name || 'System'}</strong>
              ${log.entity_type ? ' · ' + log.entity_type + (log.entity_id ? ' #' + log.entity_id : '') : ''}
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Pagination
    let paginationHtml = '';
    if (data.totalPages > 1) {
      paginationHtml = `<div style="display: flex; justify-content: center; gap: 8px; margin-top: var(--space-md); padding-top: var(--space-md); border-top: 1px solid var(--border-color);">`;
      if (page > 1) {
        paginationHtml += `<button class="btn btn-outline btn-sm" onclick="showAuditLogModal(${page - 1}, document.getElementById('audit-log-search')?.value || '')">← Prev</button>`;
      }
      paginationHtml += `<span style="display: flex; align-items: center; font-size: 12px; color: var(--text-muted);">Page ${page} of ${data.totalPages} · ${data.total} entries</span>`;
      if (page < data.totalPages) {
        paginationHtml += `<button class="btn btn-outline btn-sm" onclick="showAuditLogModal(${page + 1}, document.getElementById('audit-log-search')?.value || '')">Next →</button>`;
      }
      paginationHtml += `</div>`;
    } else {
      paginationHtml = `<div style="text-align: center; font-size: 11px; color: var(--text-muted); margin-top: var(--space-md);">${data.total} entries</div>`;
    }

    container.innerHTML = `
      <div style="max-height: 500px; overflow-y: auto; padding-right: 4px;">
        ${logsHtml}
      </div>
      ${paginationHtml}
    `;
  } catch (e) {
    const container = document.getElementById('audit-log-content');
    if (container) {
      container.innerHTML = `<div style="color: var(--danger); padding: 20px;">Failed to load logs: ${e.message}</div>`;
    }
  }
}

// --- WhatsApp Bot Modal ---
let _waStatusPoller = null;

async function showWhatsAppBotModal() {
  openModal('🤖 WhatsApp Bot Setup', `
    <div id="wa-bot-container" class="text-center" style="padding: var(--space-md) 0;">
      <div class="loading-spinner"><div class="spinner"></div></div>
    </div>
  `);

  if (_waStatusPoller) clearInterval(_waStatusPoller);

  const updateUI = (data) => {
    const container = document.getElementById('wa-bot-container');
    if (!container) return;

    if (data.status === 'READY') {
      container.innerHTML = `
        <div style="font-size: 3rem; margin-bottom: var(--space-sm);">✅</div>
        <div style="font-size: 1.2rem; font-weight: 700; color: var(--accent-success); margin-bottom: var(--space-xs);">Bot is Connected</div>
        <div class="text-muted mb-lg">Ready to send automated invoices.</div>
        <button class="btn btn-danger btn-block" onclick="disconnectWhatsAppBot()">${t('logout')}</button>
      `;
      if (_waStatusPoller) clearInterval(_waStatusPoller);
    } else if (data.status === 'QR_READY' && data.qr) {
      container.innerHTML = `
        <div style="font-size: 1.1rem; font-weight: 700; margin-bottom: var(--space-sm);">Scan QR Code with WhatsApp</div>
        <div style="background: white; padding: 15px; border-radius: 12px; display: inline-block; margin-bottom: var(--space-md);">
          <img src="${data.qr}" style="display: block; width: 220px; height: 220px;">
        </div>
        <div class="text-muted">Go to WhatsApp > Settings > Linked Devices</div>
      `;
    } else {
      container.innerHTML = `
        <div class="loading-spinner"><div class="spinner"></div></div>
        <div class="mt-md text-muted">Status: ${data.status}...</div>
        ${data.status === 'DISCONNECTED' ? `<button class="btn btn-primary btn-sm mt-lg" onclick="initWhatsAppBot()">Start Bot Initialization</button>` : ''}
      `;
    }
  };

  const poll = async () => {
    try {
      const data = await api('/admin/whatsapp/status');
      updateUI(data);
    } catch (e) {
      console.error('Status poll error', e);
      updateUI({ status: 'DISCONNECTED', qr: null });
    }
  };

  poll();
  _waStatusPoller = setInterval(poll, 3000);
}

async function initWhatsAppBot() {
  try {
    await api('/admin/whatsapp/init', { method: 'POST' });
    showToast('Initializing Bot...', 'info');
  } catch (e) {
    showToast(e.message, 'error');
  }
}

async function disconnectWhatsAppBot() {
  showConfirmModal('Disconnect Bot?', 'This will log you out and clear the session.', async () => {
    try {
      await api('/admin/whatsapp/disconnect', { method: 'POST' });
      showToast('Bot disconnected', 'info');
      showWhatsAppBotModal(); // Reload modal UI
    } catch (e) {
      showToast(e.message, 'error');
    }
  });
}

async function renderAdminChatInline(container) {
  container.innerHTML = `
    <div id="inline-chat-container" class="two-pane-chat-grid">
    </div>
  `;
  
  const mount = () => {
    try {
      const container = document.getElementById('inline-chat-container');
      if (typeof adminChat !== 'undefined' && adminChat && container) {
        // Prevent double mounting if already initialized
        if (container.querySelector('.chat-pane')) return true;
        
        adminChat.mountInline(container);
        return true;
      }
    } catch (e) {
      console.error('Poller mount failed:', e);
    }
    return false;
  };

  if (!mount()) {
    const poller = setInterval(() => {
      try {
        if (mount()) clearInterval(poller);
      } catch (e) {
        clearInterval(poller);
      }
    }, 100);
    setTimeout(() => clearInterval(poller), 5000); // Fail-safe
  }
}
