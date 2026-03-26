const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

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

// Login endpoint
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
    
    const bcrypt = require('bcryptjs');
    const isValid = await bcrypt.compare(password, user.password);
    
    if (!isValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const jwt = require('jsonwebtoken');
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      'your-secret-key',
      { expiresIn: '7d' }
    );
    
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Auth middleware
const auth = (req, res, next) => {
  const token = req.header('x-auth-token');
  if (!token) {
    return res.status(401).json({ message: 'No token' });
  }
  try {
    const jwt = require('jsonwebtoken');
    const decoded = jwt.verify(token, 'your-secret-key');
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

// Deleted materials endpoint
app.get('/api/deleted-materials', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  
  try {
    const result = await pool.query(`
      SELECT 
        dm.id,
        dm.original_id,
        dm.material_data,
        dm.deleted_at,
        u.username as deleted_by_name
      FROM deleted_materials dm
      LEFT JOIN users u ON dm.deleted_by = u.id
      ORDER BY dm.deleted_at DESC
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.json([]);
  }
});

// Audit logs endpoint
app.get('/api/audit-logs', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  
  try {
    const result = await pool.query(`
      SELECT 
        al.id,
        al.action,
        al.username,
        al.material_id,
        al.details,
        al.created_at
      FROM activity_logs al
      ORDER BY al.created_at DESC
      LIMIT 50
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.json([]);
  }
});

// Materials endpoint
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
    console.error('Error:', error);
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
    
    const customersResult = await pool.query(`
      SELECT customer_name, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false
      GROUP BY customer_name
      ORDER BY count DESC
      LIMIT 10
    `);
    
    res.json({
      stats: statsResult.rows[0],
      topCustomers: customersResult.rows,
      engineers: []
    });
  } catch (error) {
    console.error('Error:', error);
    res.json({ stats: { total: 0, pending: 0, received: 0, delayed: 0 }, topCustomers: [] });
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
    
    const makeResult = await pool.query(`
      SELECT make, COUNT(*) as count
      FROM in_house_inventory 
      WHERE status = 'active' AND make IS NOT NULL
      GROUP BY make
      ORDER BY count DESC
    `);
    
    const recentResult = await pool.query(`
      SELECT * FROM in_house_inventory 
      WHERE status = 'active'
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    res.json({
      stats: statsResult.rows[0] || { total: 0, unique_makes: 0, users_assigned: 0 },
      byMake: makeResult.rows || [],
      recentItems: recentResult.rows || []
    });
  } catch (error) {
    console.error('Error:', error);
    res.json({ stats: { total: 0, unique_makes: 0, users_assigned: 0 }, byMake: [], recentItems: [] });
  }
});

// Inventory items
app.get('/api/inventory', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM in_house_inventory 
      WHERE status = 'active'
      ORDER BY created_at DESC 
      LIMIT 100
    `);
    res.json({ items: result.rows, total: result.rows.length });
  } catch (error) {
    console.error('Error:', error);
    res.json({ items: [], total: 0 });
  }
});

const PORT = 5002;
app.listen(PORT, () => {
  console.log(`\n✅ Server running on http://localhost:${PORT}`);
  console.log(`🔑 Login: POST http://localhost:${PORT}/api/auth/login`);
  console.log(`🗑️ Deleted items: GET http://localhost:${PORT}/api/deleted-materials`);
  console.log(`📋 Audit logs: GET http://localhost:${PORT}/api/audit-logs\n`);
});
