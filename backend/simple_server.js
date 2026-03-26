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

// Simple auth for testing
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  if (username === 'admin' && password === 'admin123') {
    res.json({ 
      token: 'test-token',
      user: { id: 1, username: 'admin', role: 'admin' }
    });
  } else {
    res.status(401).json({ message: 'Invalid credentials' });
  }
});

// Middleware to check auth
const auth = (req, res, next) => {
  const token = req.header('x-auth-token');
  if (!token) {
    return res.status(401).json({ message: 'No token' });
  }
  req.user = { id: 1, username: 'admin', role: 'admin' };
  next();
};

// Deleted materials endpoint
app.get('/api/deleted-materials', auth, async (req, res) => {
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

const PORT = 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
