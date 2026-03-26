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

async function importAll() {
  try {
    await pool.connect();
    console.log('✅ Connected to database\n');
    
    const filePath = 'Final Demo Unit List.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    const worksheet = workbook.Sheets['Sheet3'];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    console.log('📊 Reading from Sheet3...\n');
    
    let imported = 0;
    let updated = 0;
    let skipped = 0;
    let missingData = [];
    
    // First, clear existing data to reimport fresh
    await pool.query('TRUNCATE materials RESTART IDENTITY CASCADE');
    console.log('🗑️ Cleared existing data\n');
    
    // Process each row
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 2) continue;
      
      // Get all fields
      const sr_no = row[0] ? parseInt(row[0]) : i;
      const customer_name = row[1] ? row[1].toString().trim() : '';
      const invoice_no = row[2] ? row[2].toString().trim() : 'NA';
      const material_description = row[3] ? row[3].toString().trim() : '';
      const make = row[4] ? row[4].toString().trim() : '';
      const part_no = row[5] ? row[5].toString().trim() : '';
      const serial_no = row[6] ? row[6].toString().trim() : '';
      const quantity = row[7] ? parseInt(row[7]) || 1 : 1;
      const assigned_engineer = row[8] ? row[8].toString().trim() : '';
      const engineer_email = row[9] ? row[9].toString().trim() : '';
      const status_raw = row[10] ? row[10].toString().toLowerCase().trim() : 'pending';
      const remarks = row[11] ? row[11].toString().trim() : '';
      
      // Map status
      let status = 'pending';
      if (status_raw === 'active') status = 'pending';
      else if (status_raw === 'return') status = 'received';
      else if (status_raw === 'delayed') status = 'delayed';
      
      // Generate serial if missing
      let final_serial = serial_no;
      if (!final_serial || final_serial === '') {
        final_serial = `IMP-${Date.now()}-${i}`;
      }
      
      // Check if we have required fields
      if (!customer_name && !material_description) {
        skipped++;
        continue;
      }
      
      // Create material record
      try {
        const result = await pool.query(
          `INSERT INTO materials (
            sr_no, customer_name, invoice_no, material_description, make, part_no,
            serial_no, quantity, status, assigned_engineer, engineer_email, remarks
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING id, customer_name, material_description`,
          [
            sr_no, customer_name || 'Unknown', invoice_no, 
            material_description || 'Not Specified', make, part_no,
            final_serial, quantity, status, assigned_engineer, engineer_email, remarks
          ]
        );
        
        imported++;
        
        // Track missing data for manual filling
        if (!customer_name || customer_name === '') {
          missingData.push({ id: result.rows[0].id, field: 'customer_name', value: 'Unknown' });
        }
        if (!material_description || material_description === '') {
          missingData.push({ id: result.rows[0].id, field: 'material_description', value: 'Not Specified' });
        }
        
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} records...`);
        }
        
      } catch (err) {
        skipped++;
        if (skipped < 20) {
          console.log(`⚠️ Skip row ${i}: ${err.message.substring(0, 100)}`);
        }
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 IMPORT SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Successfully imported: ${imported} materials`);
    console.log(`⚠️ Skipped: ${skipped}`);
    
    // Get final stats
    const stats = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed
      FROM materials
    `);
    
    console.log('\n📈 DATABASE STATISTICS:');
    console.log(`   Total: ${stats.rows[0].total}`);
    console.log(`   Pending: ${stats.rows[0].pending}`);
    console.log(`   Received: ${stats.rows[0].received}`);
    console.log(`   Delayed: ${stats.rows[0].delayed}`);
    
    // Show missing data report
    console.log('\n📋 MATERIALS WITH MISSING DATA:');
    const missingReport = await pool.query(`
      SELECT id, sr_no, customer_name, material_description, serial_no 
      FROM materials 
      WHERE customer_name = 'Unknown' OR material_description = 'Not Specified'
      LIMIT 20
    `);
    
    if (missingReport.rows.length > 0) {
      console.log(`Found ${missingReport.rows.length} materials with missing data:`);
      missingReport.rows.forEach(m => {
        console.log(`   ID ${m.id}: ${m.customer_name} / ${m.material_description} (${m.serial_no})`);
      });
    }
    
    // Create a CSV file for manual update
    const missingCSV = missingReport.rows.map(m => `${m.id},${m.sr_no},${m.customer_name},${m.material_description},${m.serial_no}`).join('\n');
    fs.writeFileSync('missing_data.csv', 'id,sr_no,customer_name,material_description,serial_no\n' + missingCSV);
    console.log('\n📄 Missing data list saved to: missing_data.csv');
    
    await pool.end();
    console.log('\n🎉 Import completed!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await pool.end();
  }
}

importAll();
