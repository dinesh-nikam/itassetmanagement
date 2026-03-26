const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

const users = [
  { username: 'john_engineer', email: 'john@company.com', password: 'engineer123', role: 'user' },
  { username: 'jane_engineer', email: 'jane@company.com', password: 'engineer123', role: 'user' },
  { username: 'mike_tech', email: 'mike@company.com', password: 'engineer123', role: 'user' }
];

async function addUsers() {
  try {
    console.log('👥 Adding users...\n');
    
    for (const userData of users) {
      const hashedPassword = await bcrypt.hash(userData.password, 10);
      
      const result = await pool.query(
        `INSERT INTO users (username, email, password, role) 
         VALUES ($1, $2, $3, $4) 
         ON CONFLICT (username) DO NOTHING
         RETURNING id, username, role`,
        [userData.username, userData.email, hashedPassword, userData.role]
      );
      
      if (result.rows.length > 0) {
        console.log(`✅ Created: ${userData.username} (${userData.role})`);
      } else {
        console.log(`⚠️ Already exists: ${userData.username}`);
      }
    }
    
    console.log('\n📋 All users:');
    const allUsers = await pool.query('SELECT username, email, role FROM users ORDER BY id');
    allUsers.rows.forEach(user => {
      console.log(`   - ${user.username} (${user.role})`);
    });
    
    await pool.end();
    console.log('\n🎉 Users added successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

addUsers();
