const { Client } = require('pg');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function createTables() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Create activity_logs table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id SERIAL PRIMARY KEY,
        action VARCHAR(255) NOT NULL,
        user_id INTEGER,
        username VARCHAR(100),
        material_id INTEGER,
        details JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Activity logs table created');
    
    // Create deleted_materials table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS deleted_materials (
        id SERIAL PRIMARY KEY,
        original_id INTEGER,
        material_data JSONB,
        deleted_by INTEGER,
        deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        restored_at TIMESTAMP,
        restored_by INTEGER
      )
    `);
    console.log('✅ Deleted materials table created');
    
    console.log('\n🎉 All tables are ready!');
    
    await client.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

createTables();
