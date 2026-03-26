const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const Material = require('../models/Material');
const auth = require('../middleware/auth');

// Get dashboard statistics
router.get('/stats', auth, async (req, res) => {
  try {
    const stats = await Material.getStats();
    const topCustomers = await Material.getTopCustomers(10);
    const statusOverTime = await Material.getStatusOverTime(30);
    
    // Get recent activities
    const activitiesQuery = `
      SELECT al.*, u.username, m.material_description
      FROM activity_logs al
      LEFT JOIN users u ON al.user_id = u.id
      LEFT JOIN materials m ON al.material_id = m.id
      ORDER BY al.created_at DESC
      LIMIT 20
    `;
    const activities = await pool.query(activitiesQuery);
    
    // Get materials by engineer
    const engineersQuery = `
      SELECT assigned_engineer, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false AND assigned_engineer IS NOT NULL
      GROUP BY assigned_engineer
      ORDER BY count DESC
    `;
    const engineers = await pool.query(engineersQuery);
    
    res.json({
      stats,
      topCustomers,
      statusOverTime,
      recentActivities: activities.rows,
      engineers: engineers.rows
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get materials by status (for drill-down)
router.get('/status/:status', auth, async (req, res) => {
  try {
    const materials = await Material.findAll({ 
      status: req.params.status,
      limit: 100
    });
    res.json(materials);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get materials by customer (for drill-down)
router.get('/customer/:customer', auth, async (req, res) => {
  try {
    const query = `
      SELECT * FROM materials 
      WHERE customer_name = $1 AND is_deleted = false
      ORDER BY created_at DESC
    `;
    const result = await pool.query(query, [req.params.customer]);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get materials by engineer (for drill-down)
router.get('/engineer/:engineer', auth, async (req, res) => {
  try {
    const query = `
      SELECT * FROM materials 
      WHERE assigned_engineer = $1 AND is_deleted = false
      ORDER BY created_at DESC
    `;
    const result = await pool.query(query, [req.params.engineer]);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;