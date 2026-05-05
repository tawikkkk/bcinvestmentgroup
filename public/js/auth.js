/* ============================================
   BC INVESTMENT GROUP — Login Page
   ============================================ */

function renderLogin() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <img src="/logo.png" alt="Logo" style="height: 100px; width: auto; margin-bottom: 30px;">
          <p>${t('signInSubtitle')}</p>
        </div>
        <form id="login-form" onsubmit="handleLogin(event)">
          <div class="form-group">
            <label class="form-label" for="login-email">${t('email')}</label>
            <input
              class="form-input"
              type="email"
              id="login-email"
              required
              autocomplete="email"
            >
          </div>
          <div class="form-group">
            <label class="form-label" for="login-password">${t('password')}</label>
            <input
              class="form-input"
              type="password"
              id="login-password"
              required
              autocomplete="current-password"
            >
          </div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" id="login-btn">
            ${t('signIn')}
          </button>
          <div class="login-footer" style="margin-top: var(--space-md); text-align: center;">
            <a href="#/forgot-password" class="login-link">${t('forgotPassword')}</a>
          </div>
        </form>
      </div>
    </div>
  `;

  // Focus email input
  setTimeout(() => {
    const emailInput = document.getElementById('login-email');
    if (emailInput) emailInput.focus();
  }, 100);
}

async function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const btn = document.getElementById('login-btn');

  if (!email || !password) {
    showToast('Please enter email and password', 'warning');
    return;
  }

  btn.disabled = true;
  btn.textContent = t('signingIn');

  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
    });

    setAuth(data.token, data.user);
    showToast(`Welcome back, ${data.user.name}!`, 'success');

    if (data.user.role === 'admin') {
      navigateTo('/admin');
    } else {
      navigateTo('/dashboard');
    }
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('signIn');
  }
}

// --- Forgot Password ---
function renderForgotPassword() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <span class="login-icon">🔒</span>
          <h1>${t('resetPassword')}</h1>
          <p>${t('enterEmailReset')}</p>
        </div>
        <form id="forgot-password-form" onsubmit="handleForgotPassword(event)">
          <div class="form-group">
            <label class="form-label" for="forgot-email">${t('email')}</label>
            <input class="form-input" type="email" id="forgot-email" required autocomplete="email">
          </div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" id="forgot-btn">
            ${t('sendResetLink')}
          </button>
          <div class="login-footer" style="margin-top: var(--space-md); text-align: center;">
            <a href="#/login" class="login-link">← ${t('backToLogin')}</a>
          </div>
        </form>
      </div>
    </div>
  `;
}

async function handleForgotPassword(event) {
  event.preventDefault();
  const email = document.getElementById('forgot-email').value.trim();
  const btn = document.getElementById('forgot-btn');

  btn.disabled = true;
  btn.textContent = t('processing');

  try {
    const data = await api('/auth/forgot-password', {
      method: 'POST',
      body: { email },
    });
    showToast(data.message, 'success');
    btn.textContent = t('resetLinkSent');
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('sendResetLink');
  }
}

// --- Reset Password ---
function renderResetPassword(token) {
  const app = document.getElementById('app');
  if (!token) {
    app.innerHTML = `<div class="login-container"><div class="login-card"><p class="text-danger">Invalid or missing reset token.</p></div></div>`;
    return;
  }

  app.innerHTML = `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <span class="login-icon">🔑</span>
          <h1>${t('newPassword')}</h1>
          <p>${t('signInSubtitle')}</p>
        </div>
        <form id="reset-password-form" onsubmit="handleResetPassword(event, '${token}')">
          <div class="form-group">
            <label class="form-label" for="reset-password">${t('newPassword')}</label>
            <input class="form-input" type="password" id="reset-password" minlength="6" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="reset-confirm">${t('confirmNewPassword')}</label>
            <input class="form-input" type="password" id="reset-confirm" minlength="6" required>
          </div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" id="reset-btn">
            ${t('resetPassword')}
          </button>
        </form>
      </div>
    </div>
  `;
}

async function handleResetPassword(event, token) {
  event.preventDefault();
  const newPassword = document.getElementById('reset-password').value;
  const confirmPassword = document.getElementById('reset-confirm').value;
  const btn = document.getElementById('reset-btn');

  if (newPassword !== confirmPassword) {
    showToast(t('passwordsDoNotMatch'), 'warning');
    return;
  }

  btn.disabled = true;
  btn.textContent = t('processing');

  try {
    const data = await api('/auth/reset-password', {
      method: 'POST',
      body: { token, newPassword },
    });
    showToast(data.message, 'success');
    setTimeout(() => navigateTo('/login'), 2000);
  } catch (err) {
    showToast(err.message, 'error');
    btn.disabled = false;
    btn.textContent = t('resetPassword');
  }
}
