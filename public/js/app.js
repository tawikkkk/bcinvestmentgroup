/* ============================================
   BC INVESTMENT GROUP — App Core (Router, Utils, Toast)
   ============================================ */

// --- State ---
var currentUser = null;
var adminChat = null; // Globally available for all scripts
var authToken = localStorage.getItem('bc_invest_token');
var currentTheme = localStorage.getItem('bc_invest_theme') || 'dark';
let isDisableModalActive = false; // Prevent duplicate modals
let deferredPrompt = null; // PWA Install prompt
let ptrStartY = 0; // Pull to Refresh start y
let ptrMoving = false; // Pull to Refresh state

// --- PWA Discovery ---
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIOS = () => {
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(userAgent);
};
const isSafari = () => {
  const userAgent = window.navigator.userAgent.toLowerCase();
  return /safari/.test(userAgent) && !/chrome|crios|fxios/.test(userAgent);
};

// --- Theme Management ---
function initTheme() {
  if (currentTheme === 'light') {
    document.body.classList.add('light-theme');
  } else {
    document.body.classList.remove('light-theme');
  }
}

function toggleTheme() {
  currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('bc_invest_theme', currentTheme);
  initTheme();

  // Re-render settings modal to update icons
  if (document.getElementById('modal-overlay').classList.contains('active')) {
    showSettingsModal();
  }
}

function renderThemeToggle() {
  const isLight = currentTheme === 'light';
  return `
    <div class="theme-toggle" onclick="toggleTheme()" title="${isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'}">
      <div class="theme-toggle-track">
        <div class="theme-toggle-thumb">
          ${isLight ? '☀️' : '🌙'}
        </div>
      </div>
    </div>
  `;
}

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

    // Catch Admin Disabled error
    if (err.message === 'Admin access disabled by system administrator.') {
      showAccountDisabledModal();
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

/**
 * showConfirmModal
 * @param {string} title - The title of the modal
 * @param {string} message - The message body
 * @param {function} onConfirm - Callback when "Yes" clicked
 * @param {string} type - 'danger' | 'warning' | 'primary'
 */
function showConfirmModal(title, message, onConfirm, type = 'primary') {
  const btnClass = type === 'danger' ? 'btn-danger' : type === 'warning' ? 'btn-warning' : 'btn-primary';

  openModal(title || t('confirm'), `
    <div style="text-align: center; padding: var(--space-md) 0;">
      <p style="font-size: var(--font-lg); margin-bottom: var(--space-xl); color: var(--text-secondary);">
        ${message}
      </p>
      <div style="display: flex; gap: var(--space-md); justify-content: center;">
        <button type="button" class="btn btn-outline" onclick="closeModal()" style="flex: 1;">${t('noCancel')}</button>
        <button type="button" class="btn ${btnClass}" id="confirm-modal-yes" style="flex: 1;">${t('yesConfirm')}</button>
      </div>
    </div>
  `);

  const yesBtn = document.getElementById('confirm-modal-yes');
  yesBtn.onclick = () => {
    onConfirm();
    // Usually onConfirm might close the modal itself, but we ensure it here if needed
  };
}

function showAccountDisabledModal() {
  if (isDisableModalActive) return; // Only show once
  isDisableModalActive = true;

  openModal(t('accountDisabledTitle'), `
    <div style="text-align: center; padding: var(--space-md) 0;">
      <div style="font-size: 3rem; margin-bottom: var(--space-md);">🚫</div>
      <p style="font-size: var(--font-lg); margin-bottom: var(--space-xl); color: var(--text-secondary);">
        ${t('accountDisabledMessage')}
      </p>
      <button type="button" class="btn btn-primary btn-block" onclick="logout(); location.reload();">
        ${t('close')}
      </button>
    </div>
  `);

  // Disable clicks outside to close
  const overlay = document.getElementById('modal-overlay');
  overlay.style.pointerEvents = 'auto'; // Default but being explicit

  // Override the overlay click listener to DO NOTHING if it's the disable modal
  const oldOverlayListener = overlay.onclick;
  overlay.onclick = (e) => {
    if (isDisableModalActive) {
      e.stopPropagation();
      return;
    }
  };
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
  localStorage.setItem('bc_invest_token', token);
}

function setCurrentUser(user) {
  currentUser = user;
  renderNavbar(!!currentUser);
}

function logout() {
  authToken = null;
  currentUser = null;
  localStorage.removeItem('bc_invest_token');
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
  initTheme();
  initPWAInstall();
  initPullToRefresh();
  // Check for payment query params
  const urlParams = new URLSearchParams(window.location.search);
  const payment = urlParams.get('payment');
  if (payment) {
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    setTimeout(() => {
      if (payment === 'success') showToast(t('paymentSuccess'), 'success');
      else if (payment === 'cancelled') showToast(t('paymentCancelled'), 'warning');
      else if (payment === 'error') showToast(t('paymentError'), 'error');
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
        if (match[1] === 'success') showToast(t('paymentSuccess'), 'success');
        else if (match[1] === 'cancelled') showToast(t('paymentCancelled'), 'warning');
        else if (match[1] === 'error') showToast(t('paymentError'), 'error');
      }, 500);
    }
  }

  await router();

  // Hide splash screen
  const splash = document.getElementById('splash-screen');
  if (splash) {
    splash.classList.add('fade-out');
    setTimeout(() => splash.remove(), 500);
  }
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

  // Route matching for guests
  if (!authToken || !currentUser) {
    renderNavbar(false);
    if (path === '/login') {
      renderLogin();
    } else if (path === '/forgot-password') {
      renderForgotPassword();
    } else if (path.startsWith('/reset-password')) {
      const parts = path.split('?');
      const params = new URLSearchParams(parts[1] || '');
      renderResetPassword(params.get('token'));
    } else {
      renderLandingPage();
    }
    return;
  }

  renderNavbar(true);

  if (currentUser.role === 'admin') {
    const isRoot = parseInt(currentUser.id) === 1;
    const adminUniqueId = currentUser.unique_id || currentUser.id;
    const myPortalPath = `/portal/admin-${adminUniqueId}`;

    // Redirect /admin or / to appropriate dashboard
    if (path === '/' || path === '/admin') {
      if (isRoot) {
        navigateTo('/system-admin');
      } else {
        navigateTo(myPortalPath);
      }
      return;
    }

    if (path.startsWith('/portal/admin-')) {
      const parts = path.split('/');
      const adminSlug = parts[2].replace('admin-', '');
      const subTab = parts[3] || 'overview';
      renderAdminPortal(adminSlug, subTab);
    } else if (path.startsWith('/system-admin')) {
      if (!isRoot) { navigateTo(myPortalPath); return; }
      renderAdminDashboard();
    } else {
      navigateTo(isRoot ? '/system-admin' : myPortalPath);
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

function renderLandingPage() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="landing-hero">
      <h1>${t('heroTitle')}</h1>
      <p>${t('heroSubtitle')}</p>
      <button class="btn btn-primary btn-lg" onclick="navigateTo('/login')">${t('getStarted')}</button>
    </div>

    <div class="landing-benefits">
      <div class="benefit-card">
        <div class="benefit-icon">🛡️</div>
        <h3>${t('benefitSecure')}</h3>
        <p>${t('benefitSecureDesc')}</p>
      </div>
      <div class="benefit-card">
        <div class="benefit-icon">📈</div>
        <h3>${t('benefitEasy')}</h3>
        <p>${t('benefitEasyDesc')}</p>
      </div>
      <div class="benefit-card">
        <div class="benefit-icon">🇲🇾</div>
        <h3>${t('benefitLocal')}</h3>
        <p>${t('benefitLocalDesc')}</p>
      </div>
    </div>

    <div class="landing-faq">
      <h2 style="text-align: center; margin-bottom: var(--space-xl); color: #fff;">${t('faqTitle')}</h2>
      <div class="faq-item">
        <h4>${t('faq1Q')}</h4>
        <p>${t('faq1A')}</p>
      </div>
      <div class="faq-item">
        <h4>${t('faq2Q')}</h4>
        <p>${t('faq2A')}</p>
      </div>
    </div>
  `;
}


function renderNavbar(loggedIn) {
  const navMenu = document.getElementById('nav-menu');
  const navUser = document.getElementById('nav-user');

  if (!loggedIn) {
    navMenu.innerHTML = '';
    navUser.innerHTML = renderLangSwitcher();
    return;
  }

  // Header navigation links removed as requested (redundant with dashboard tabs)
  navMenu.innerHTML = '';

  const isRoot = parseInt(currentUser.id) === 1;
  const adminUniqueId = currentUser.unique_id || currentUser.id;
  const dashboardPath = currentUser.role === 'admin'
    ? (isRoot ? '/system-admin' : `/portal/admin-${adminUniqueId}`)
    : '/dashboard';

  const initials = currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
  navUser.innerHTML = `
    <div class="nav-user-info">
      <div class="nav-user-name">${escapeHtml(currentUser.name)}</div>
      <div class="nav-user-role">${currentUser.role.toUpperCase()}</div>
    </div>
    <div class="profile-dropdown-container">
      <div class="nav-avatar" onclick="toggleProfileMenu(event)" title="${t('settings')}">${initials}</div>
      <div class="profile-dropdown" id="profile-dropdown">
        <div class="profile-dropdown-item" onclick="closeMenu(); navigateTo('${dashboardPath}')">🏠 ${t('dashboard')}</div>
        <div class="profile-dropdown-item" onclick="showSettingsModal()">⚙️ ${t('settings')}</div>
        <div class="profile-dropdown-item" onclick="showPasswordModal()">🔑 ${t('changePassword')}</div>
        <div class="profile-dropdown-divider"></div>
        <div class="profile-dropdown-item text-danger" onclick="closeMenu(); logout()">🚪 ${t('logout')}</div>
      </div>
    </div>
  `;

  // Update brand link
  const brand = document.getElementById('nav-brand');
  if (brand) {
    brand.onclick = (e) => {
      e.preventDefault();
      navigateTo(dashboardPath);
    };
  }
}

function closeMenu() {
  const dropdown = document.getElementById('profile-dropdown');
  if (dropdown) dropdown.classList.remove('active');
}

function toggleProfileMenu(e) {
  e.stopPropagation();
  const dropdown = document.getElementById('profile-dropdown');
  dropdown.classList.toggle('active');
  
  // Close on next click anywhere
  const onDocClick = () => {
    closeMenu();
    document.removeEventListener('click', onDocClick);
  };
  
  setTimeout(() => {
    document.addEventListener('click', onDocClick);
  }, 10);
}

// --- Modals ---
function showSettingsModal() {
  closeMenu();
  const user = currentUser;
  let bankName = '';
  let accNo = '';
  if (user.bank_detail) {
    const parts = user.bank_detail.split(' - ');
    bankName = parts[0] || '';
    accNo = parts[1] || '';
  }

  openModal(t('settings'), `
    <div style="display: flex; justify-content: flex-end; align-items: center; gap: var(--space-md); margin-bottom: var(--space-lg);">
      ${renderThemeToggle()}
      ${renderLangSwitcher()}
    </div>
    <form id="settings-form" onsubmit="handleUpdateSettings(event)">
      <div class="page-subtitle mb-lg">${t('personalDetails')}</div>
      <div class="form-group">
        <label class="form-label">${t('name')}</label>
        <input class="form-input" type="text" id="set-name" value="${escapeHtml(user.name)}" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('email')}</label>
        <input class="form-input" type="email" id="set-email" value="${escapeHtml(user.email)}" required>
      </div>
      <div class="form-group mb-xl">
        <label class="form-label">${t('phone')}</label>
        <input class="form-input" type="text" id="set-phone" value="${escapeHtml(user.phone || '')}">
      </div>

      <div class="page-subtitle mb-lg">${t('bankDetails')}</div>
      <div class="form-group">
        <label class="form-label">${t('bankName')}</label>
        <input class="form-input" type="text" id="set-bank-name" value="${escapeHtml(bankName)}" placeholder="e.g. Maybank">
      </div>
      <div class="form-group mb-xl">
        <label class="form-label">${t('accountNumber')}</label>
        <input class="form-input" type="text" id="set-acc-no" value="${escapeHtml(accNo)}" placeholder="1234567890">
      </div>

      <button type="submit" class="btn btn-primary btn-block" id="set-btn">${t('updateSettings')}</button>
    </form>
  `);
}

async function handleUpdateSettings(event) {
  event.preventDefault();
  const btn = document.getElementById('set-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  try {
    const data = await api('/user/settings', {
      method: 'PUT',
      body: {
        name: document.getElementById('set-name').value,
        email: document.getElementById('set-email').value,
        phone: document.getElementById('set-phone').value,
        bank_detail: document.getElementById('set-bank-name').value + ' - ' + document.getElementById('set-acc-no').value,
      },
    });

    // Update local user state
    currentUser = data.user;
    renderNavbar(true);
    showToast(data.message, 'success');
    closeModal();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('updateSettings');
  }
}

// --- PWA & PTR Logic ---
function initPWAInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (document.getElementById('modal-overlay')?.classList.contains('active')) {
      showSettingsModal();
    }
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    showToast('App installed successfully!', 'success');
    if (document.getElementById('modal-overlay')?.classList.contains('active')) {
      showSettingsModal();
    }
  });
}

async function installPWA() {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === 'accepted') {
    deferredPrompt = null;
    if (document.getElementById('modal-overlay')?.classList.contains('active')) {
      showSettingsModal();
    }
  }
}

function initPullToRefresh() {
  const container = document.getElementById('app');
  let ptrIndicator = document.getElementById('ptr-indicator');

  if (!ptrIndicator) {
    ptrIndicator = document.createElement('div');
    ptrIndicator.id = 'ptr-indicator';
    ptrIndicator.innerHTML = '<div class="ptr-spinner"></div>';
    document.body.prepend(ptrIndicator);
  }

  container.addEventListener('touchstart', (e) => {
    if (window.scrollY === 0) {
      ptrStartY = e.touches[0].pageY;
      ptrMoving = true;
    }
  });

  container.addEventListener('touchmove', (e) => {
    if (!ptrMoving) return;
    const y = e.touches[0].pageY;
    const diff = y - ptrStartY;

    if (diff > 0 && diff < 80) {
      ptrIndicator.style.transform = `translateY(${diff}px)`;
      const spinner = ptrIndicator.querySelector('.ptr-spinner');
      if (diff > 60) spinner.classList.add('spinning');
      else spinner.classList.remove('spinning');
    }
  });

  container.addEventListener('touchend', async (e) => {
    if (!ptrMoving) return;
    const y = e.changedTouches[0].pageY;
    const diff = y - ptrStartY;

    ptrMoving = false;

    if (diff > 60) {
      ptrIndicator.style.transform = `translateY(60px)`;
      ptrIndicator.querySelector('.ptr-spinner').classList.add('spinning');

      // Refresh current content
      await router();

      showToast(t('refreshComplete') || 'Content refreshed', 'info');
    }

    ptrIndicator.style.transform = `translateY(0)`;
    ptrIndicator.querySelector('.ptr-spinner').classList.remove('spinning');
  });
}

function showInstallInstructions() {
  const isApple = isIOS();
  openModal(t('installApp') || 'Install App', `
    <div class="install-instructions">
      <div class="text-center mb-lg">
        <div style="font-size: 3rem; margin-bottom: var(--space-md);">📲</div>
        <div class="detail-name">${t('installTitle') || 'Get the BCIG App'}</div>
        <p class="text-muted">${t('installSubtitle') || 'Add this app to your home screen for the best experience.'}</p>
      </div>
      
      <div class="instruction-steps">
        ${isApple ? `
          <div class="step">
            <div class="step-num">1</div>
            <div class="step-content">Tap the <strong>Share</strong> button <span class="ios-icon share"></span> at the bottom of Safari.</div>
          </div>
          <div class="step">
            <div class="step-num">2</div>
            <div class="step-content">Scroll down and select <strong>Add to Home Screen</strong> <span class="ios-icon plus"></span>.</div>
          </div>
          <div class="step">
            <div class="step-num">3</div>
            <div class="step-content">Tap <strong>Add</strong> in the top-right corner to finish.</div>
          </div>
        ` : `
          <div class="step">
            <div class="step-num">1</div>
            <div class="step-content">Open your browser menu (usually three dots ⋮ or ≡).</div>
          </div>
          <div class="step">
            <div class="step-num">2</div>
            <div class="step-content">Select <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</div>
          </div>
        `}
      </div>

      <div class="mt-xl">
        <button class="btn btn-primary btn-block" onclick="closeModal()">${t('gotIt') || 'Got it'}</button>
      </div>
    </div>
  `);
}

function showPasswordModal() {
  closeMenu();
  openModal(t('changePassword'), `
    <form id="password-form" onsubmit="handleUpdatePassword(event)">
      <div class="form-group">
        <label class="form-label">${t('currentPassword')}</label>
        <input class="form-input" type="password" id="pwd-current" required>
      </div>
      <div class="form-group">
        <label class="form-label">${t('newPassword')}</label>
        <input class="form-input" type="password" id="pwd-new" minlength="6" required>
      </div>
      <button type="submit" class="btn btn-warning btn-block" id="pwd-btn">${t('updatePassword')}</button>
    </form>
  `);
}

async function handleUpdatePassword(event) {
  event.preventDefault();
  const btn = document.getElementById('pwd-btn');
  btn.disabled = true;
  btn.textContent = t('processing');

  try {
    const data = await api('/user/password', {
      method: 'PUT',
      body: {
        currentPassword: document.getElementById('pwd-current').value,
        newPassword: document.getElementById('pwd-new').value,
      },
    });

    showToast(data.message, 'success');
    closeModal();
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('updatePassword');
  }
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
