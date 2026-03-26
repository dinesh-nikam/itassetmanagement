const { Client } = require('pg');

async function testImport() {
  const client = new Client({
    user: 'admin_user',
    host: 'localhost',
    database: 'demo_unit_db',
    password: 'admin123',
    port: 5432,
  });
  
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Check if materials table exists
    const tableCheck = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'materials'
      );
    `);
    
    if (tableCheck.rows[0].exists) {
      console.log('✅ Materials table exists');
      
      // Get count of materials
      const count = await client.query('SELECT COUNT(*) FROM materials');
      console.log(`📊 Current materials count: ${count.rows[0].count}`);
      
      // Show sample materials
      const sample = await client.query('SELECT id, customer_name, material_description, serial_no FROM materials LIMIT 5');
      console.log('\n📋 Sample materials:');
      sample.rows.forEach(m => {
        console.log(`   - ${m.customer_name}: ${m.material_description} (${m.serial_no})`);
      });
    } else {
      console.log('❌ Materials table does not exist');
    }
    
    await client.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

testImport();
