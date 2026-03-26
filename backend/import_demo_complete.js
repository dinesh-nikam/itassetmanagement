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

async function importDemoUnits() {
  try {
    await pool.connect();
    console.log('✅ Connected to database\n');
    
    const filePath = 'Converted_Demo_Unit_List.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      console.log('Please copy Converted_Demo_Unit_List.xlsx to this directory');
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    console.log('📊 Reading demo units from:', sheetName);
    console.log(`📋 Found ${data.length - 1} rows to process\n`);
    
    let imported = 0;
    let skipped = 0;
    let duplicateCount = 0;
    
    // Skip header row (row 0)
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;
      
      // Check if row has any data
      const hasData = row.some(cell => cell && cell.toString().trim());
      if (!hasData) {
        skipped++;
        continue;
      }
      
      try {
        const sr_no = row[0] ? parseInt(row[0]) : i;
        const customer_name = row[1] ? row[1].toString().trim() : '';
        const invoice_no = row[2] ? row[2].toString().trim() : 'NA';
        const material_description = row[3] ? row[3].toString().trim() : '';
        const make = row[4] ? row[4].toString().trim() : '';
        const part_no = row[5] ? row[5].toString().trim() : '';
        let serial_no = row[6] ? row[6].toString().trim() : '';
        const quantity = row[7] ? parseInt(row[7]) || 1 : 1;
        const assigned_engineer = row[8] ? row[8].toString().trim() : '';
        const engineer_email = row[9] ? row[9].toString().trim() : '';
        let status_raw = row[10] ? row[10].toString().toLowerCase().trim() : 'pending';
        const remarks = row[11] ? row[11].toString().trim() : '';
        const issued_date = row[12] ? row[12] : null;
        const return_date = row[13] ? row[13] : null;
        
        // Skip if no customer name and no material description
        if (!customer_name && !material_description) {
          skipped++;
          continue;
        }
        
        // Generate serial if empty
        if (!serial_no || serial_no === '') {
          serial_no = `IMP-${Date.now()}-${i}`;
        }
        
        // Map status
        let status = 'pending';
        if (status_raw === 'active') status = 'pending';
        else if (status_raw === 'return') status = 'received';
        else if (status_raw === 'delayed') status = 'delayed';
        else status = status_raw;
        
        // Check for duplicate serial
        const existing = await pool.query(
          'SELECT id FROM materials WHERE serial_no = $1',
          [serial_no]
        );
        
        if (existing.rows.length > 0) {
          duplicateCount++;
          continue;
        }
        
        // Get next SR number if not provided
        let final_sr_no = sr_no;
        if (!final_sr_no || final_sr_no === '') {
          const srResult = await pool.query('SELECT COALESCE(MAX(sr_no), 0) + 1 as next_sr FROM materials');
          final_sr_no = srResult.rows[0].next_sr;
        }
        
        await pool.query(
          `INSERT INTO materials (
            sr_no, customer_name, invoice_no, material_description, make, part_no,
            serial_no, quantity, status, assigned_engineer, engineer_email, remarks,
            issued_date, actual_return_date
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [final_sr_no, customer_name || 'Unknown', invoice_no, material_description || 'Not Specified',
           make, part_no, serial_no, quantity, status, assigned_engineer, engineer_email, remarks,
           issued_date, return_date]
        );
        
        imported++;
        
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} demo units...`);
        }
        
      } catch (error) {
        skipped++;
        if (skipped < 20) {
          console.log(`⚠️ Row ${i} error:`, error.message.substring(0, 100));
        }
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 DEMO UNITS IMPORT SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Successfully imported: ${imported}`);
    console.log(`⚠️ Skipped (empty rows): ${skipped}`);
    console.log(`🔄 Duplicates skipped: ${duplicateCount}`);
    
    const count = await pool.query('SELECT COUNT(*) FROM materials');
    console.log(`\n📈 Total demo units in database: ${count.rows[0].count}`);
    
    return imported;
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  }
}

module.exports = { importDemoUnits };
