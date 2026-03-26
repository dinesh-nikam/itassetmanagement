const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

// Database connection
const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function createAdmin() {
  try {
    console.log('📡 Connecting to PostgreSQL...');
    
    // First, ensure users table exists
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'user',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    console.log('✅ Users table ready');
    
    // Hash password
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Create or update admin user
    const result = await pool.query(
      `INSERT INTO users (username, email, password, role) 
       VALUES ($1, $2, $3, $4) 
       ON CONFLICT (username) DO UPDATE SET 
         password = EXCLUDED.password,
         role = EXCLUDED.role
       RETURNING id, username, email, role`,
      ['admin', 'admin@example.com', hashedPassword, 'admin']
    );
    
    console.log('\n✅ Admin user ready!');
    console.log('=====================================');
    console.log('📝 Login Credentials:');
    console.log(`   Username: ${result.rows[0].username}`);
    console.log(`   Password: admin123`);
    console.log(`   Role: ${result.rows[0].role}`);
    console.log('=====================================\n');
    
    await pool.end();
    console.log('🎉 Setup complete! You can now login with admin/admin123');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Troubleshooting:');
    console.log('1. Start PostgreSQL: brew services start postgresql');
    console.log('2. Create database: psql postgres -c "CREATE DATABASE demo_unit_db;"');
    console.log('3. Create user: psql postgres -c "CREATE USER admin_user WITH PASSWORD \'admin123\';"');
    console.log('4. Grant privileges: psql postgres -c "GRANT ALL PRIVILEGES ON DATABASE demo_unit_db TO admin_user;"');
    process.exit(1);
  }
}

createAdmin();
