const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1 AND is_active = true',
      [username]
    );
    
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      'secret',
      { expiresIn: '7d' }
    );
    
    res.json({ token, user: { id: user.id, username: user.username, role: user.role } });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Auth middleware
const auth = (req, res, next) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token' });
  try {
    const decoded = jwt.verify(token, 'secret');
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

// Deleted materials
app.get('/api/deleted-materials', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        original_id,
        material_data,
        deleted_at,
        'System' as deleted_by_name
      FROM deleted_materials
      ORDER BY deleted_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.json([]);
  }
});

// Audit logs
app.get('/api/audit-logs', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        id,
        action,
        username,
        details,
        created_at
      FROM activity_logs
      ORDER BY created_at DESC
      LIMIT 50
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.json([]);
  }
});

// Materials
app.get('/api/materials', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM materials 
      WHERE is_deleted = false 
      ORDER BY created_at DESC 
      LIMIT 100
    `);
    res.json({ materials: result.rows });
  } catch (error) {
    res.json({ materials: [] });
  }
});

// Dashboard stats
app.get('/api/dashboard/stats', auth, async (req, res) => {
  try {
    const statsResult = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed
      FROM materials 
      WHERE is_deleted = false
    `);
    res.json({ stats: statsResult.rows[0], topCustomers: [] });
  } catch (error) {
    res.json({ stats: { total: 0, pending: 0, received: 0, delayed: 0 } });
  }
});

// Inventory stats
app.get('/api/inventory/stats', auth, async (req, res) => {
  try {
    const statsResult = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(DISTINCT make) as unique_makes,
        COUNT(DISTINCT user_name) as users_assigned
      FROM in_house_inventory 
      WHERE status = 'active'
    `);
    res.json({ stats: statsResult.rows[0] || { total: 0, unique_makes: 0, users_assigned: 0 }, byMake: [], recentItems: [] });
  } catch (error) {
    res.json({ stats: { total: 0, unique_makes: 0, users_assigned: 0 }, byMake: [], recentItems: [] });
  }
});

const PORT = 5001;
app.listen(PORT, () => {
  console.log(`\n✅ Server running on http://localhost:${PORT}`);
  console.log(`🔑 Login: POST http://localhost:${PORT}/api/auth/login`);
  console.log(`🗑️ Deleted: GET http://localhost:${PORT}/api/deleted-materials`);
  console.log(`📋 Audit: GET http://localhost:${PORT}/api/audit-logs\n`);
});
