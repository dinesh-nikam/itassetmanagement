const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const auth = require('../middleware/auth');

// Get all deleted materials (Admin only)
router.get('/deleted-materials', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin only.' });
  }

  try {
    const query = `
      SELECT dm.*, u.username as deleted_by_name
      FROM deleted_materials dm
      LEFT JOIN users u ON dm.deleted_by = u.id
      ORDER BY dm.deleted_at DESC
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get activity logs
router.get('/logs', auth, async (req, res) => {
  try {
    const { limit = 50, offset = 0, action } = req.query;
    let query = `
      SELECT al.*, u.username, m.material_description
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN materials m ON al.material_id = m.id
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;
    
    if (action) {
      query += ` AND al.action = $${paramCount}`;
      values.push(action);
      paramCount++;
    }
    
    query += ` ORDER BY al.created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(limit, offset);
    
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;