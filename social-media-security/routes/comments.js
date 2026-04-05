const express = require('express');
const router = express.Router();
const auth = require('../middleware/authMiddleware');

// Get comments for a post
router.get('/:postId', async (req, res) => {
  const db = req.db;
  try {
    const [rows] = await db.query(`SELECT comments.*, users.username, users.avatar_color FROM comments JOIN users ON comments.user_id = users.id WHERE comments.post_id = ? ORDER BY comments.created_at ASC`, [req.params.postId]);
    res.json(rows);
  } catch (err) {
    console.error('Fetch comments error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add comment
router.post('/', auth, async (req, res) => {
  const db = req.db;
  try {
    const { postId, content } = req.body;
    // [VULNERABILITY: XSS] — intentionally unsanitized
    const [result] = await db.query('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)', [postId, req.session.user.id, content]);
    const [rows] = await db.query('SELECT comments.*, users.username, users.avatar_color FROM comments JOIN users ON comments.user_id = users.id WHERE comments.id = ?', [result.insertId]);
    console.log(`Comment added by user ${req.session.user.username}`);
    res.json(rows[0]);
  } catch (err) {
    console.error('Add comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
