/* ============================================
   INVESTFLOW — Login Page
   ============================================ */

function renderLogin() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="login-container">
      <div class="login-card">
        <div class="login-header">
          <span class="login-icon">💎</span>
          <h1>InvestFlow</h1>
          <p>Sign in to your investment account</p>
        </div>
        <form id="login-form" onsubmit="handleLogin(event)">
          <div class="form-group">
            <label class="form-label" for="login-email">Email Address</label>
            <input
              class="form-input"
              type="email"
              id="login-email"
              placeholder="you@example.com"
              required
              autocomplete="email"
            >
          </div>
          <div class="form-group">
            <label class="form-label" for="login-password">Password</label>
            <input
              class="form-input"
              type="password"
              id="login-password"
              placeholder="Enter your password"
              required
              autocomplete="current-password"
            >
          </div>
          <button type="submit" class="btn btn-primary btn-lg btn-block" id="login-btn">
            Sign In
          </button>
        </form>
        <div class="mt-lg text-center">
          <p class="form-hint">Demo: admin@invest.com / admin123</p>
        </div>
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
  btn.textContent = 'Signing in...';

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
    btn.textContent = 'Sign In';
  }
}
