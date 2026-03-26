const { Client } = require('pg');
const bcrypt = require('bcryptjs');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function createAdmin() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Check if admin exists
    const existing = await client.query('SELECT id FROM users WHERE username = $1', ['admin']);
    
    if (existing.rows.length === 0) {
      await client.query(
        `INSERT INTO users (username, email, password, role) 
         VALUES ($1, $2, $3, $4)`,
        ['admin', 'admin@example.com', hashedPassword, 'admin']
      );
      console.log('✅ Admin user created');
    } else {
      await client.query(
        'UPDATE users SET password = $1 WHERE username = $2',
        [hashedPassword, 'admin']
      );
      console.log('✅ Admin password reset');
    }
    
    // Verify
    const result = await client.query('SELECT id, username, email, role FROM users');
    console.log('\n📋 Users in database:');
    result.rows.forEach(u => {
      console.log(`   - ${u.username} (${u.role}) - ${u.email}`);
    });
    
    await client.end();
    console.log('\n🎉 You can now login with: admin / admin123');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

createAdmin();
