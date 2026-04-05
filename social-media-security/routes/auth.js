const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();
const saltRounds = 10;

// Helper: random color
function getRandomColor() {
  const colors = [
    '#8b5cf6', '#3b82f6', '#ec4899', '#22c55e', '#ef4444', '#f59e42', '#f1c40f', '#10b981', '#6366f1', '#f43f5e'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Register
router.post('/register', async (req, res) => {
  const db = req.db;
  try {
    let { username, email, password } = req.body;
    if (!username || !email || !password || password.length < 6) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    const [userRows] = await db.query('SELECT id FROM users WHERE username = ? OR email = ?', [username, email]);
    if (userRows.length > 0) {
      return res.status(409).json({ error: 'Username or email already exists' });
    }
    const hash = await bcrypt.hash(password, saltRounds);
    const avatar_color = getRandomColor();
    await db.query('INSERT INTO users (username, email, password, avatar_color) VALUES (?, ?, ?, ?)', [username, email, hash, avatar_color]);
    console.log(`User registered: ${username}`);
    res.json({ success: true });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login
router.post('/login', async (req, res) => {
  const db = req.db;
  try {
    const { username, password } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
    const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    if (rows.length === 0) {
      await db.query('INSERT INTO login_logs (username_attempted, ip_address, status) VALUES (?, ?, ?)', [username, ip, 'failed']);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const user = rows[0];
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      return res.status(423).json({ error: 'Account locked for 15 minutes' });
    }
    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      let attempts = user.login_attempts + 1;
      let locked_until = null;
      if (attempts >= 5) {
        locked_until = new Date(Date.now() + 15 * 60 * 1000);
        await db.query('UPDATE users SET login_attempts = ?, locked_until = ? WHERE id = ?', [attempts, locked_until, user.id]);
      } else {
        await db.query('UPDATE users SET login_attempts = ? WHERE id = ?', [attempts, user.id]);
      }
      await db.query('INSERT INTO login_logs (username_attempted, ip_address, status) VALUES (?, ?, ?)', [username, ip, 'failed']);
      return res.status(401).json({ error: attempts >= 5 ? 'Account locked for 15 minutes' : 'Invalid credentials', attempts });
    }
    await db.query('UPDATE users SET login_attempts = 0, locked_until = NULL WHERE id = ?', [user.id]);
    req.session.user = { id: user.id, username: user.username, avatar_color: user.avatar_color };
    await db.query('INSERT INTO login_logs (username_attempted, ip_address, status) VALUES (?, ?, ?)', [username, ip, 'success']);
    console.log(`User logged in: ${username}`);
    res.json({ id: user.id, username: user.username, avatar_color: user.avatar_color });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('sid');
    res.json({ success: true });
  });
});

// Me
router.get('/me', (req, res) => {
  if (req.session.user) {
    res.json(req.session.user);
  } else {
    res.status(401).json({ error: 'Not logged in' });
  }
});

module.exports = router;
