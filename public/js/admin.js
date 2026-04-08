/* ============================================
   INVESTFLOW — Admin Dashboard
   ============================================ */

let adminCurrentTab = 'overview';

function switchAdminTab(tab) {
  adminCurrentTab = tab;

  // Update nav active state
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    if (
      (tab === 'overview' && link.textContent.includes('Overview')) ||
      (tab === 'users' && link.textContent.includes('Users')) ||
      (tab === 'transactions' && link.textContent.includes('Transactions'))
    ) {
      link.classList.add('active');
    }
  });

  renderAdminDashboard();
}

async function renderAdminDashboard() {
  const app = document.getElementById('app');

  app.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">Admin Dashboard</h1>
        <p class="page-subtitle">Manage users, transactions, and system operations</p>
      </div>
    </div>
    <div class="tabs">
      <button class="tab ${adminCurrentTab === 'overview' ? 'active' : ''}" onclick="switchAdminTab('overview')">📊 Overview</button>
      <button class="tab ${adminCurrentTab === 'users' ? 'active' : ''}" onclick="switchAdminTab('users')">👥 Users</button>
      <button class="tab ${adminCurrentTab === 'transactions' ? 'active' : ''}" onclick="switchAdminTab('transactions')">💳 Transactions</button>
    </div>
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
    }
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">${err.message}</div></div>`;
  }
}

// --- Overview Tab ---
async function renderAdminOverview(container) {
  const data = await api('/admin/stats');
  const txData = await api('/admin/transactions?status=pending&limit=5');

  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card accent-blue">
        <div class="stat-icon">👥</div>
        <div class="stat-value">${data.totalUsers}</div>
        <div class="stat-label">Total Users</div>
      </div>
      <div class="stat-card accent-green">
        <div class="stat-icon">💰</div>
        <div class="stat-value">${formatMoneyShort(data.totalBalance)}</div>
        <div class="stat-label">Total Balance (AUM)</div>
      </div>
      <div class="stat-card accent-orange">
        <div class="stat-icon">⏳</div>
        <div class="stat-value">${data.pendingTransactions}</div>
        <div class="stat-label">Pending Requests</div>
      </div>
      <div class="stat-card accent-red">
        <div class="stat-icon">📤</div>
        <div class="stat-value">${formatMoneyShort(data.totalWithdrawals)}</div>
        <div class="stat-label">Total Withdrawals</div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <div class="card-title">Pending Requests</div>
          <div class="card-subtitle">Transactions awaiting your approval</div>
        </div>
        ${data.pendingTransactions > 0 ? `<button class="btn btn-outline btn-sm" onclick="switchAdminTab('transactions')">View All</button>` : ''}
      </div>
      ${txData.transactions.length > 0 ? `
        <div class="table-container">
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>User</th>
                <th>Type</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${txData.transactions.map(tx => `
                <tr>
                  <td>#${tx.id}</td>
                  <td>${escapeHtml(tx.user_name)}</td>
                  <td><span class="badge badge-${tx.type}">${tx.type}</span></td>
                  <td class="${tx.type === 'deposit' ? 'amount-positive' : 'amount-negative'}">${formatMoney(tx.amount)}</td>
                  <td>${tx.payment_method}</td>
                  <td>${formatDateTime(tx.created_at)}</td>
                  <td>
                    <div class="btn-group">
                      <button class="btn btn-success btn-sm" onclick="approveTransaction(${tx.id})">✓ Approve</button>
                      <button class="btn btn-danger btn-sm" onclick="rejectTransaction(${tx.id})">✗ Reject</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `
        <div class="empty-state">
          <div class="empty-state-icon">✅</div>
          <div class="empty-state-text">No pending requests. All caught up!</div>
        </div>
      `}
    </div>
  `;
}

// --- Users Tab ---
async function renderAdminUsers(container) {
  const data = await api('/admin/users');

  container.innerHTML = `
    <div class="flex-between mb-lg">
      <div class="card-subtitle">${data.users.length} total accounts</div>
      <button class="btn btn-primary btn-sm" onclick="showCreateUserModal()">+ Create User</button>
    </div>
    <div class="table-container">
      <table class="table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Role</th>
            <th>Balance</th>
            <th>Status</th>
            <th>Joined</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${data.users.map(user => `
            <tr>
              <td>#${user.id}</td>
              <td>${escapeHtml(user.name)}</td>
              <td>${escapeHtml(user.email)}</td>
              <td><span class="badge badge-${user.role}">${user.role}</span></td>
              <td class="amount-positive">${formatMoney(user.balance)}</td>
              <td><span class="badge badge-${user.status}">${user.status}</span></td>
              <td>${formatDate(user.created_at)}</td>
              <td>
                <div class="btn-group">
                  ${user.role !== 'admin' ? `
                    <button class="btn btn-outline btn-sm" onclick="showEditUserModal(${user.id}, '${escapeHtml(user.name)}', '${escapeHtml(user.email)}', '${user.status}')">Edit</button>
                    <button class="btn btn-warning btn-sm" onclick="showAdjustBalanceModal(${user.id}, '${escapeHtml(user.name)}', ${user.balance})">Balance</button>
                  ` : `<span class="form-hint">System</span>`}
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// --- Transactions Tab ---
let txFilterStatus = '';
let txFilterType = '';

async function renderAdminTransactions(container) {
  let endpoint = '/admin/transactions?limit=50';
  if (txFilterStatus) endpoint += `&status=${txFilterStatus}`;
  if (txFilterType) endpoint += `&type=${txFilterType}`;

  const data = await api(endpoint);

  container.innerHTML = `
    <div class="filter-bar">
      <select class="form-select" id="filter-status" onchange="filterAdminTransactions()">
        <option value="">All Status</option>
        <option value="pending" ${txFilterStatus === 'pending' ? 'selected' : ''}>Pending</option>
        <option value="completed" ${txFilterStatus === 'completed' ? 'selected' : ''}>Completed</option>
        <option value="rejected" ${txFilterStatus === 'rejected' ? 'selected' : ''}>Rejected</option>
      </select>
      <select class="form-select" id="filter-type" onchange="filterAdminTransactions()">
        <option value="">All Types</option>
        <option value="deposit" ${txFilterType === 'deposit' ? 'selected' : ''}>Deposit</option>
        <option value="withdrawal" ${txFilterType === 'withdrawal' ? 'selected' : ''}>Withdrawal</option>
        <option value="adjustment" ${txFilterType === 'adjustment' ? 'selected' : ''}>Adjustment</option>
      </select>
      <div class="card-subtitle" style="margin-left:auto;">${data.total} transactions found</div>
    </div>

    ${data.transactions.length > 0 ? `
      <div class="table-container">
        <table class="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>User</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Status</th>
              <th>Note</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${data.transactions.map(tx => `
              <tr>
                <td>#${tx.id}</td>
                <td>${escapeHtml(tx.user_name || '')}</td>
                <td><span class="badge badge-${tx.type}">${tx.type}</span></td>
                <td class="${tx.type === 'deposit' || tx.type === 'adjustment' ? 'amount-positive' : 'amount-negative'}">
                  ${tx.type === 'withdrawal' ? '-' : '+'}${formatMoney(Math.abs(tx.amount))}
                </td>
                <td>${tx.payment_method}</td>
                <td><span class="badge badge-${tx.status}">${tx.status}</span></td>
                <td title="${escapeHtml(tx.note || '')}">${escapeHtml((tx.note || '').substring(0, 30))}${(tx.note || '').length > 30 ? '...' : ''}</td>
                <td>${formatDateTime(tx.created_at)}</td>
                <td>
                  ${tx.status === 'pending' ? `
                    <div class="btn-group">
                      <button class="btn btn-success btn-sm" onclick="approveTransaction(${tx.id})">✓</button>
                      <button class="btn btn-danger btn-sm" onclick="rejectTransaction(${tx.id})">✗</button>
                    </div>
                  ` : `<span class="form-hint">${tx.processor_name ? 'by ' + escapeHtml(tx.processor_name) : '—'}</span>`}
                </td>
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

function filterAdminTransactions() {
  txFilterStatus = document.getElementById('filter-status').value;
  txFilterType = document.getElementById('filter-type').value;
  const content = document.getElementById('admin-content');
  renderAdminTransactions(content);
}

// --- Modals ---

function showCreateUserModal() {
  openModal('Create New User', `
    <form id="create-user-form" onsubmit="handleCreateUser(event)">
      <div class="form-group">
        <label class="form-label" for="cu-name">Full Name</label>
        <input class="form-input" type="text" id="cu-name" placeholder="John Doe" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="cu-email">Email Address</label>
        <input class="form-input" type="email" id="cu-email" placeholder="john@example.com" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="cu-password">Password</label>
        <input class="form-input" type="password" id="cu-password" placeholder="Minimum 6 characters" required minlength="6">
      </div>
      <div class="form-group">
        <label class="form-label" for="cu-role">Role</label>
        <select class="form-select" id="cu-role">
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>
      <button type="submit" class="btn btn-primary btn-block" id="cu-btn">Create User</button>
    </form>
  `);
}

async function handleCreateUser(event) {
  event.preventDefault();
  const btn = document.getElementById('cu-btn');
  btn.disabled = true;
  btn.textContent = 'Creating...';

  try {
    await api('/admin/users', {
      method: 'POST',
      body: {
        name: document.getElementById('cu-name').value,
        email: document.getElementById('cu-email').value,
        password: document.getElementById('cu-password').value,
        role: document.getElementById('cu-role').value,
      },
    });
    showToast('User created successfully', 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Create User';
  }
}

function showEditUserModal(id, name, email, status) {
  openModal('Edit User', `
    <form id="edit-user-form" onsubmit="handleEditUser(event, ${id})">
      <div class="form-group">
        <label class="form-label" for="eu-name">Full Name</label>
        <input class="form-input" type="text" id="eu-name" value="${escapeHtml(name)}" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-email">Email Address</label>
        <input class="form-input" type="email" id="eu-email" value="${escapeHtml(email)}" required>
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-password">New Password (leave blank to keep)</label>
        <input class="form-input" type="password" id="eu-password" placeholder="Leave blank to keep current" minlength="6">
      </div>
      <div class="form-group">
        <label class="form-label" for="eu-status">Status</label>
        <select class="form-select" id="eu-status">
          <option value="active" ${status === 'active' ? 'selected' : ''}>Active</option>
          <option value="suspended" ${status === 'suspended' ? 'selected' : ''}>Suspended</option>
        </select>
      </div>
      <button type="submit" class="btn btn-primary btn-block" id="eu-btn">Save Changes</button>
    </form>
  `);
}

async function handleEditUser(event, id) {
  event.preventDefault();
  const btn = document.getElementById('eu-btn');
  btn.disabled = true;
  btn.textContent = 'Saving...';

  const body = {
    name: document.getElementById('eu-name').value,
    email: document.getElementById('eu-email').value,
    status: document.getElementById('eu-status').value,
  };

  const password = document.getElementById('eu-password').value;
  if (password) body.password = password;

  try {
    await api(`/admin/users/${id}`, { method: 'PUT', body });
    showToast('User updated successfully', 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Save Changes';
  }
}

function showAdjustBalanceModal(id, name, currentBalance) {
  openModal('Adjust Balance', `
    <div class="mb-lg">
      <div class="card-subtitle">User: <strong>${escapeHtml(name)}</strong></div>
      <div class="card-subtitle">Current Balance: <strong>${formatMoney(currentBalance)}</strong></div>
    </div>
    <form id="adjust-balance-form" onsubmit="handleAdjustBalance(event, ${id})">
      <div class="form-group">
        <label class="form-label" for="ab-amount">Adjustment Amount (MYR)</label>
        <input class="form-input" type="number" id="ab-amount" step="0.01" placeholder="e.g. 100 or -50" required>
        <div class="form-hint">Use positive for credit, negative for debit</div>
      </div>
      <div class="form-group">
        <label class="form-label" for="ab-note">Note</label>
        <textarea class="form-input" id="ab-note" placeholder="Reason for adjustment..."></textarea>
      </div>
      <button type="submit" class="btn btn-warning btn-block" id="ab-btn">Adjust Balance</button>
    </form>
  `);
}

async function handleAdjustBalance(event, id) {
  event.preventDefault();
  const btn = document.getElementById('ab-btn');
  btn.disabled = true;
  btn.textContent = 'Processing...';

  try {
    await api(`/admin/users/${id}/balance`, {
      method: 'PUT',
      body: {
        amount: parseFloat(document.getElementById('ab-amount').value),
        note: document.getElementById('ab-note').value,
      },
    });
    showToast('Balance adjusted successfully', 'success');
    closeModal();
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = 'Adjust Balance';
  }
}

// --- Transaction Actions ---
async function approveTransaction(id) {
  if (!confirm('Approve this transaction? This will update the user\'s balance.')) return;
  try {
    await api(`/admin/transactions/${id}/approve`, { method: 'PUT' });
    showToast('Transaction approved', 'success');
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function rejectTransaction(id) {
  const note = prompt('Rejection reason (optional):');
  if (note === null) return; // cancelled
  try {
    await api(`/admin/transactions/${id}/reject`, {
      method: 'PUT',
      body: { note: note || undefined },
    });
    showToast('Transaction rejected', 'info');
    renderAdminDashboard();
  } catch (err) {
    showToast(err.message, 'error');
  }
}
