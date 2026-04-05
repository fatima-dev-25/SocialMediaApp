const express = require('express');
const bcrypt = require('bcrypt');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const saltRounds = 10;
const { uploadProfilePhoto } = require('../middleware/uploadMiddleware');
const path = require('path');

// Get profile
router.get('/profile', auth, async (req, res) => {
  const db = req.db;
  try {
    const [rows] = await db.query('SELECT id, username, email, avatar_color, bio, created_at, profile_photo FROM users WHERE id = ?', [req.session.user.id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    // Posts and comments count
    const [[postCount]] = await db.query('SELECT COUNT(*) AS count FROM posts WHERE user_id = ?', [req.session.user.id]);
    const [[commentCount]] = await db.query('SELECT COUNT(*) AS count FROM comments WHERE user_id = ?', [req.session.user.id]);
    res.json({ ...rows[0], posts: postCount.count, comments: commentCount.count });
  } catch (err) {
    console.error('Profile error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload profile photo
router.post('/profile-photo', auth, uploadProfilePhoto.single('photo'), async (req, res) => {
  const db = req.db;
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const photoPath = '/uploads/' + req.file.filename;
    await db.query('UPDATE users SET profile_photo = ? WHERE id = ?', [photoPath, req.session.user.id]);
    res.json({ success: true, profile_photo: photoPath });
  } catch (err) {
    console.error('Profile photo upload error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Change password
router.post('/change-password', auth, async (req, res) => {
  const db = req.db;
  try {
    const { currentPassword, newPassword } = req.body;
    // [VULNERABILITY: CSRF] — no token validation
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.session.user.id]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    const user = rows[0];
    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) return res.status(401).json({ error: 'Current password incorrect' });
    const hash = await bcrypt.hash(newPassword, saltRounds);
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hash, user.id]);
    console.log(`Password changed for user ${user.username}`);
    res.json({ success: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update bio
router.post('/update-bio', auth, async (req, res) => {
  const db = req.db;
  try {
    const { bio } = req.body;
    await db.query('UPDATE users SET bio = ? WHERE id = ?', [bio, req.session.user.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Update bio error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Admin panel: get all users and login logs (no real auth)
router.get('/admin-data', async (req, res) => {
  const db = req.db;
  try {
    const [users] = await db.query('SELECT id, username, email, login_attempts, created_at FROM users');
    const [logs] = await db.query('SELECT username_attempted, ip_address, status, attempted_at FROM login_logs ORDER BY attempted_at DESC LIMIT 50');
    res.json({ users, logs });
  } catch (err) {
    console.error('Admin data error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
