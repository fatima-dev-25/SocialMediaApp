async function handleLogin(e) {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const btn = document.getElementById('login-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (res.status === 200) {
      localStorage.setItem('username', data.username);
      window.location.href = 'feed.html';
    } else if (res.status === 423) {
      showToast('Account locked for 15 minutes', 'error');
    } else {
      showToast(data.error || 'Login failed', 'error');
    }
  } catch (err) {
    showToast('Server error', 'error');
  }
  btn.disabled = false;
  btn.innerHTML = 'Sign In';
}

async function handleRegister(e) {
  e.preventDefault();
  const username = document.getElementById('register-username').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  const confirm = document.getElementById('register-confirm').value;
  const btn = document.getElementById('register-btn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';
  if (password !== confirm) {
    showToast('Passwords do not match', 'error');
    btn.disabled = false;
    btn.innerHTML = 'Register';
    return;
  }
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ username, email, password })
    });
    const data = await res.json();
    if (res.status === 200) {
      showToast('Registration successful! Please login.', 'success');
      setTimeout(() => window.location.href = 'login.html', 1200);
    } else {
      showToast(data.error || 'Registration failed', 'error');
    }
  } catch (err) {
    showToast('Server error', 'error');
  }
  btn.disabled = false;
  btn.innerHTML = 'Register';
}

async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me', {
      credentials: 'include'
    });
    if (res.status !== 200) {
      window.location.href = 'login.html';
    }
  } catch {
    window.location.href = 'login.html';
  }
}

async function handleLogout() {
  await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include'
  });
  localStorage.removeItem('username');
  window.location.href = 'login.html';
}
