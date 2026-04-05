const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');
const { uploadPostImage } = require('../middleware/uploadMiddleware');
const path = require('path');

// Get all posts
router.get('/', async (req, res) => {
  const db = req.db;
  try {
    const [rows] = await db.query(`SELECT posts.*, users.username, users.avatar_color, users.profile_photo FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.created_at DESC`);
    res.json(rows);
  } catch (err) {
    console.error('Fetch posts error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create post (with optional image)
router.post('/', auth, uploadPostImage.single('image'), async (req, res) => {
  const db = req.db;
  try {
    const { content } = req.body;
    let imageUrl = null;
    if (req.file) {
      imageUrl = '/uploads/' + req.file.filename;
    }
    // [VULNERABILITY: XSS] — intentionally unsanitized
    const [result] = await db.query('INSERT INTO posts (user_id, content, image_url) VALUES (?, ?, ?)', [req.session.user.id, content, imageUrl]);
    const [rows] = await db.query('SELECT posts.*, users.username, users.avatar_color, users.profile_photo FROM posts JOIN users ON posts.user_id = users.id WHERE posts.id = ?', [result.insertId]);
    console.log(`Post created by user ${req.session.user.username}`);
    res.json(rows[0]);
  } catch (err) {
    console.error('Create post error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete post
router.delete('/:id', auth, async (req, res) => {
  const db = req.db;
  try {
    const [rows] = await db.query('SELECT * FROM posts WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Post not found' });
    if (rows[0].user_id !== req.session.user.id) return res.status(403).json({ error: 'Forbidden' });
    await db.query('DELETE FROM posts WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete post error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
