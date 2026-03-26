const { Client } = require('pg');
const bcrypt = require('bcryptjs');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function resetAdmin() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Hash the password
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Check if admin exists
    const checkAdmin = await client.query(
      'SELECT id FROM users WHERE username = $1',
      ['admin']
    );
    
    if (checkAdmin.rows.length === 0) {
      // Create admin if not exists
      await client.query(
        `INSERT INTO users (username, email, password, role) 
         VALUES ($1, $2, $3, $4)`,
        ['admin', 'admin@example.com', hashedPassword, 'admin']
      );
      console.log('✅ Admin user created');
    } else {
      // Update existing admin password
      await client.query(
        'UPDATE users SET password = $1 WHERE username = $2',
        [hashedPassword, 'admin']
      );
      console.log('✅ Admin password reset to: admin123');
    }
    
    // Verify the user
    const user = await client.query(
      'SELECT username, role FROM users WHERE username = $1',
      ['admin']
    );
    
    console.log('\n📋 Admin user details:');
    console.log(`   Username: ${user.rows[0].username}`);
    console.log(`   Role: ${user.rows[0].role}`);
    console.log(`   Password: admin123`);
    
    await client.end();
    console.log('\n🎉 You can now login with: admin / admin123');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

resetAdmin();
