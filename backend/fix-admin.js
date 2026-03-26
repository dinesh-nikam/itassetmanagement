const { Client } = require('pg');
const bcrypt = require('bcryptjs');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function fixAdmin() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // First, add missing columns if they don't exist
    try {
      await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by INTEGER');
      await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
      console.log('✅ Added missing columns to users table');
    } catch (e) {
      console.log('Columns already exist or error:', e.message);
    }
    
    try {
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS created_by INTEGER');
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS expected_return_date TIMESTAMP');
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS actual_return_date TIMESTAMP');
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS email_sent_two_week BOOLEAN DEFAULT false');
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS email_sent_one_month BOOLEAN DEFAULT false');
      await client.query('ALTER TABLE materials ADD COLUMN IF NOT EXISTS reminder_count INTEGER DEFAULT 0');
      console.log('✅ Added missing columns to materials table');
    } catch (e) {
      console.log('Columns already exist or error:', e.message);
    }
    
    // Check if admin exists
    const existing = await client.query('SELECT id FROM users WHERE username = $1', ['admin']);
    
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    if (existing.rows.length === 0) {
      await client.query(
        'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4)',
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
    
    // Show all users
    const users = await client.query('SELECT id, username, role FROM users WHERE is_active = true');
    console.log('\n📋 Users in database:');
    users.rows.forEach(u => console.log(`   - ${u.username} (${u.role})`));
    
    await client.end();
    console.log('\n🎉 Setup complete!');
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
    process.exit(1);
  }
}

fixAdmin();
