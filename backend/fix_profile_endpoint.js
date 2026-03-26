const { Client } = require('pg');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function fixEndpoints() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Check if columns exist
    const columns = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users'
    `);
    
    console.log('📋 Existing columns:', columns.rows.map(c => c.column_name).join(', '));
    
    // Add updated_at if missing
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    `);
    console.log('✅ updated_at column added');
    
    // Add created_by if missing
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by INTEGER
    `);
    console.log('✅ created_by column added');
    
    console.log('\n🎉 Database schema updated');
    
    await client.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

fixEndpoints();
