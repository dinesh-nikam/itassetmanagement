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

async function importExcelData() {
  try {
    await pool.connect();
    console.log('✅ Connected to database\n');
    
    const filePath = 'Final Demo Unit List.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      console.log('Please copy your Excel file to this directory');
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    const worksheet = workbook.Sheets['Sheet3'];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    let imported = 0;
    let skipped = 0;
    
    console.log('📊 Importing materials from Excel...\n');
    
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 2) continue;
      
      const customer_name = row[1] ? String(row[1]).trim() : '';
      const material_desc = row[3] ? String(row[3]).trim() : '';
      
      if (!customer_name && !material_desc) {
        skipped++;
        continue;
      }
      
      const sr_no = row[0] ? parseInt(row[0]) : i;
      const invoice_no = row[2] ? String(row[2]).trim() : 'NA';
      const make = row[4] ? String(row[4]).trim() : '';
      const part_no = row[5] ? String(row[5]).trim() : '';
      let serial_no = row[6] ? String(row[6]).trim() : '';
      const quantity = row[7] ? parseInt(row[7]) || 1 : 1;
      const assigned_engineer = row[8] ? String(row[8]).trim() : '';
      const engineer_email = row[9] ? String(row[9]).trim() : '';
      const status_raw = row[10] ? String(row[10]).toLowerCase().trim() : 'pending';
      const remarks = row[11] ? String(row[11]).trim() : '';
      
      // Generate serial if missing
      if (!serial_no) {
        serial_no = `IMP-${Date.now()}-${i}`;
      }
      
      let status = 'pending';
      if (status_raw === 'active') status = 'pending';
      else if (status_raw === 'return') status = 'received';
      else if (status_raw === 'delayed') status = 'delayed';
      
      try {
        // Check if serial already exists
        const existing = await pool.query(
          'SELECT id FROM materials WHERE serial_no = $1',
          [serial_no]
        );
        
        if (existing.rows.length > 0) {
          skipped++;
          continue;
        }
        
        await pool.query(
          `INSERT INTO materials (
            sr_no, customer_name, invoice_no, material_description, make, part_no,
            serial_no, quantity, status, assigned_engineer, engineer_email, remarks
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [sr_no, customer_name || 'Unknown', invoice_no, material_desc || 'Not Specified',
           make, part_no, serial_no, quantity, status, assigned_engineer, engineer_email, remarks]
        );
        
        imported++;
        
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} materials...`);
        }
        
      } catch (err) {
        skipped++;
      }
    }
    
    console.log('\n✅ Import Summary:');
    console.log(`   Imported: ${imported}`);
    console.log(`   Skipped: ${skipped}`);
    
    const count = await pool.query('SELECT COUNT(*) FROM materials');
    console.log(`\n📊 Total materials in database: ${count.rows[0].count}`);
    
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    await pool.end();
  }
}

importExcelData();
