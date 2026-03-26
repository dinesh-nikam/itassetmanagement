const { Pool } = require('pg');

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

const initDatabase = async () => {
  const client = await pool.connect();
  try {
    console.log('✅ Connected to PostgreSQL');
  } catch (error) {
    console.error('Database connection error:', error);
  } finally {
    client.release();
  }
};

module.exports = { pool, initDatabase };
