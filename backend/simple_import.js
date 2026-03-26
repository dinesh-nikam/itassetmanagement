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

async function importData() {
  try {
    await pool.connect();
    console.log('✅ Connected to database');
    
    // Read Excel file
    const filePath = 'Final Demo Unit List.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      console.log('Please copy the file to this directory');
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    console.log('📊 Available sheets:', workbook.SheetNames);
    
    // Use Sheet3
    const worksheet = workbook.Sheets['Sheet3'];
    if (!worksheet) {
      console.error('❌ Sheet3 not found');
      process.exit(1);
    }
    
    // Convert to JSON
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    let imported = 0;
    let skipped = 0;
    
    // Skip header row (row 0)
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 2) continue;
      
      const customer_name = row[1] ? String(row[1]).trim() : '';
      const material_desc = row[3] ? String(row[3]).trim() : '';
      
      if (!customer_name || !material_desc) {
        skipped++;
        continue;
      }
      
      const serial_no = row[6] ? String(row[6]).trim() : `IMP-${Date.now()}-${i}`;
      const quantity = row[7] ? parseInt(row[7]) || 1 : 1;
      const status_raw = row[10] ? String(row[10]).toLowerCase() : 'pending';
      let status = 'pending';
      if (status_raw === 'active') status = 'pending';
      else if (status_raw === 'return') status = 'received';
      else if (status_raw === 'delayed') status = 'delayed';
      
      try {
        await pool.query(
          `INSERT INTO materials (sr_no, customer_name, invoice_no, material_description, make, part_no, serial_no, quantity, status, assigned_engineer)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            i, 
            customer_name, 
            row[2] || 'NA', 
            material_desc,
            row[4] || '', 
            row[5] || '', 
            serial_no, 
            quantity, 
            status,
            row[8] || ''
          ]
        );
        imported++;
        
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} records...`);
        }
      } catch (err) {
        skipped++;
        if (skipped < 10) console.log(`⚠️ Skip row ${i}: ${err.message}`);
      }
    }
    
    console.log(`\n✅ Imported: ${imported} materials`);
    console.log(`⚠️ Skipped: ${skipped}`);
    
    // Verify import
    const count = await pool.query('SELECT COUNT(*) FROM materials');
    console.log(`\n📊 Total materials in database: ${count.rows[0].count}`);
    
    // Show sample
    const sample = await pool.query('SELECT customer_name, material_description, status FROM materials LIMIT 5');
    console.log('\n📋 Sample data:');
    sample.rows.forEach(row => {
      console.log(`   - ${row.customer_name}: ${row.material_description} (${row.status})`);
    });
    
    await pool.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await pool.end();
  }
}

importData();
