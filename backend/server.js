const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());

console.log('Attempting to connect to PostgreSQL...');

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

// Test database connection
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Database connection error:', err.message);
    console.log('\n💡 To fix database issues:');
    console.log('1. Start PostgreSQL: brew services start postgresql');
    console.log('2. Create database: psql postgres -c "CREATE DATABASE demo_unit_db;"');
    console.log('3. Create user: psql postgres -c "CREATE USER admin_user WITH PASSWORD \'admin123\';"');
    console.log('4. Grant privileges: psql postgres -c "GRANT ALL PRIVILEGES ON DATABASE demo_unit_db TO admin_user;"');
  } else {
    console.log('✅ Connected to PostgreSQL');
    release();
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Login endpoint
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1',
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

// Materials endpoint
app.get('/api/materials', async (req, res) => {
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

const PORT = 5001;
app.listen(PORT, () => {
  console.log(`\n✅ Server running on http://localhost:${PORT}`);
  console.log(`🔑 Login: POST http://localhost:${PORT}/api/auth/login`);
  console.log(`📊 Health: http://localhost:${PORT}/api/health\n`);
});
