const { Client } = require('pg');
const bcrypt = require('bcryptjs');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function addAdmin() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Check if admin exists
    const checkResult = await client.query(
      'SELECT * FROM users WHERE username = $1',
      ['admin']
    );
    
    if (checkResult.rows.length === 0) {
      // Create admin user
      await client.query(
        'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4)',
        ['admin', 'admin@example.com', hashedPassword, 'admin']
      );
      console.log('✅ Admin user created successfully!');
    } else {
      // Update existing admin
      await client.query(
        'UPDATE users SET password = $1 WHERE username = $2',
        [hashedPassword, 'admin']
      );
      console.log('✅ Admin user updated successfully!');
    }
    
    // Verify user
    const result = await client.query('SELECT username, role FROM users');
    console.log('\n📋 Users in database:');
    result.rows.forEach(user => {
      console.log(`   - ${user.username} (${user.role})`);
    });
    
    await client.end();
    console.log('\n🎉 Setup complete! Login with: admin / admin123');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
    process.exit(1);
  }
}

addAdmin();
