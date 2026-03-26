const { Pool } = require('pg');
const XLSX = require('xlsx');
const fs = require('fs');

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function exportMissing() {
  try {
    await pool.connect();
    
    const result = await pool.query(`
      SELECT id, sr_no, serial_no, customer_name, material_description, make, part_no, status
      FROM materials 
      WHERE customer_name = 'Unknown' 
         OR material_description = 'Not Specified'
         OR customer_name IS NULL 
         OR material_description IS NULL
      ORDER BY id
    `);
    
    if (result.rows.length === 0) {
      console.log('✅ No missing data found!');
      await pool.end();
      return;
    }
    
    console.log(`📊 Found ${result.rows.length} records with missing data`);
    
    // Create worksheet
    const ws = XLSX.utils.json_to_sheet(result.rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Missing Data');
    
    // Save file
    XLSX.writeFile(wb, 'missing_data_to_fill.xlsx');
    console.log('📄 Exported to: missing_data_to_fill.xlsx');
    
    // Show sample
    console.log('\n📋 Records to fix:');
    result.rows.slice(0, 10).forEach(row => {
      console.log(`   ID ${row.id}: ${row.customer_name} / ${row.material_description}`);
    });
    
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    await pool.end();
  }
}

exportMissing();
