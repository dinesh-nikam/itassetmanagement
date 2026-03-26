const { Pool } = require('pg');

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function fixDeletedEndpoint() {
  try {
    await pool.connect();
    console.log('✅ Connected to database');
    
    // Check if deleted_materials table exists and has data
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'deleted_materials'
      );
    `);
    
    if (tableCheck.rows[0].exists) {
      const count = await pool.query('SELECT COUNT(*) FROM deleted_materials');
      console.log(`📊 Deleted materials table has ${count.rows[0].count} records`);
      
      // Show sample
      const sample = await pool.query('SELECT * FROM deleted_materials LIMIT 3');
      console.log('\n📋 Sample deleted items:');
      sample.rows.forEach(row => {
        console.log(`   ID: ${row.id}, Original ID: ${row.original_id}, Data: ${JSON.stringify(row.material_data).substring(0, 100)}`);
      });
    } else {
      console.log('⚠️ Deleted materials table does not exist');
    }
    
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    await pool.end();
  }
}

fixDeletedEndpoint();
