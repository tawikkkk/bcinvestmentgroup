/* ============================================
   INVESTFLOW — App Core (Router, Utils, Toast)
   ============================================ */

// --- State ---
let currentUser = null;
let authToken = localStorage.getItem('investflow_token');

// --- API Helper ---
async function api(endpoint, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  try {
    const res = await fetch(`/api${endpoint}`, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong');
    }

    return data;
  } catch (err) {
    if (err.message === 'Invalid or expired token' || err.message === 'Access token required') {
      logout();
    }
    throw err;
  }
}

// --- Currency Formatting ---
function formatMoney(cents) {
  const amount = (cents / 100).toFixed(2);
  return `MYR ${parseFloat(amount).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMoneyShort(cents) {
  const amount = cents / 100;
  if (amount >= 1000000) return `MYR ${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `MYR ${(amount / 1000).toFixed(1)}K`;
  return `MYR ${amount.toFixed(2)}`;
}

// --- Date Formatting ---
function formatDate(dateStr) {
  const d = new Date(dateStr + (dateStr.includes('Z') || dateStr.includes('+') ? '' : 'Z'));
  return d.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(dateStr) {
  const d = new Date(dateStr + (dateStr.includes('Z') || dateStr.includes('+') ? '' : 'Z'));
  return d.toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// --- Toast Notifications ---
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = 'toastOut 0.3s ease forwards';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// --- Modal ---
function openModal(title, bodyHtml) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = bodyHtml;
  document.getElementById('modal-overlay').classList.add('active');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
}

// Close modal on overlay click
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});

// Close modal on Escape
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeModal();
});

// --- Auth ---
function setAuth(token, user) {
  authToken = token;
  currentUser = user;
  localStorage.setItem('investflow_token', token);
}

function logout() {
  authToken = null;
  currentUser = null;
  localStorage.removeItem('investflow_token');
  navigateTo('/login');
}

// --- Router ---
function getHash() {
  return window.location.hash.slice(1) || '/login';
}

function navigateTo(path) {
  window.location.hash = '#' + path;
}

async function initApp() {
  // Check for payment query params
  const urlParams = new URLSearchParams(window.location.search);
  const payment = urlParams.get('payment');
  if (payment) {
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    setTimeout(() => {
      if (payment === 'success') showToast('Payment completed successfully!', 'success');
      else if (payment === 'cancelled') showToast('Payment was cancelled', 'warning');
      else if (payment === 'error') showToast('Payment error occurred', 'error');
    }, 500);
  }

  // Check hash params for payment status
  const hash = window.location.hash;
  if (hash.includes('payment=')) {
    const match = hash.match(/payment=(\w+)/);
    if (match) {
      const cleanHash = hash.replace(/[?&]payment=\w+/, '');
      window.location.hash = cleanHash;
      setTimeout(() => {
        if (match[1] === 'success') showToast('Payment completed successfully!', 'success');
        else if (match[1] === 'cancelled') showToast('Payment was cancelled', 'warning');
        else if (match[1] === 'error') showToast('Payment error occurred', 'error');
      }, 500);
    }
  }

  await router();
}

async function router() {
  const path = getHash();
  const app = document.getElementById('app');

  // If we have a token but no user data, fetch it
  if (authToken && !currentUser) {
    try {
      const data = await api('/auth/me');
      currentUser = data.user;
    } catch (err) {
      logout();
      return;
    }
  }

  // Route matching
  if (!authToken || !currentUser) {
    renderNavbar(false);
    renderLogin();
    return;
  }

  renderNavbar(true);

  if (currentUser.role === 'admin') {
    if (path.startsWith('/admin') || path === '/') {
      renderAdminDashboard();
    } else {
      navigateTo('/admin');
    }
  } else {
    if (path.startsWith('/dashboard') || path === '/') {
      renderUserDashboard();
    } else if (path === '/login') {
      navigateTo('/dashboard');
    } else {
      navigateTo('/dashboard');
    }
  }
}

function renderNavbar(loggedIn) {
  const navMenu = document.getElementById('nav-menu');
  const navUser = document.getElementById('nav-user');

  if (!loggedIn) {
    navMenu.innerHTML = '';
    navUser.innerHTML = '';
    return;
  }

  if (currentUser.role === 'admin') {
    navMenu.innerHTML = `
      <div class="nav-link active" onclick="switchAdminTab('overview')">📊 Overview</div>
      <div class="nav-link" onclick="switchAdminTab('users')">👥 Users</div>
      <div class="nav-link" onclick="switchAdminTab('transactions')">💳 Transactions</div>
    `;
  } else {
    navMenu.innerHTML = `
      <div class="nav-link active" onclick="switchUserTab('overview')">📊 Dashboard</div>
      <div class="nav-link" onclick="switchUserTab('transactions')">📋 History</div>
    `;
  }

  const initials = currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  navUser.innerHTML = `
    <div class="nav-user-info">
      <div class="nav-user-name">${escapeHtml(currentUser.name)}</div>
      <div class="nav-user-role">${currentUser.role}</div>
    </div>
    <div class="nav-avatar" onclick="logout()" title="Logout">${initials}</div>
  `;
}

// --- Utilities ---
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// --- Hash change listener ---
window.addEventListener('hashchange', router);

// --- Init ---
document.addEventListener('DOMContentLoaded', initApp);
