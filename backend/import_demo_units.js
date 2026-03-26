const { Client } = require('pg');
const XLSX = require('xlsx');
const fs = require('fs');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function importDemoUnits() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Read Excel file
    const filePath = 'Final Demo Unit List.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      console.log('Please copy the file to:', filePath);
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    console.log('📊 Available sheets:', workbook.SheetNames);
    
    // Use Sheet3 (the detailed data sheet)
    const sheetName = workbook.SheetNames.find(name => name === 'Sheet3') || workbook.SheetNames[0];
    console.log(`📋 Using sheet: ${sheetName}`);
    
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    // Get headers from first row
    const headers = data[0];
    console.log('\n📋 Headers found:', headers);
    
    let imported = 0;
    let skipped = 0;
    let errors = [];
    
    // Process each row (skip header row)
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;
      
      try {
        // Map columns based on position
        const material = {
          sr_no: row[0] || null,
          customer_name: row[1] ? row[1].toString().trim() : '',
          invoice_no: row[2] ? row[2].toString().trim() : 'NA',
          material_description: row[3] ? row[3].toString().trim() : '',
          make: row[4] ? row[4].toString().trim() : '',
          part_no: row[5] ? row[5].toString().trim() : '',
          serial_no: row[6] ? row[6].toString().trim() : '',
          quantity: row[7] ? parseInt(row[7]) || 1 : 1,
          assigned_engineer: row[8] ? row[8].toString().trim() : '',
          engineer_email: row[9] ? row[9].toString().trim() : '',
          status: row[10] ? row[10].toString().toLowerCase().trim() : 'pending',
          remarks: row[11] ? row[11].toString().trim() : ''
        };
        
        // Skip if no customer name or material description
        if (!material.customer_name || !material.material_description) {
          skipped++;
          continue;
        }
        
        // Generate serial number if empty
        if (!material.serial_no || material.serial_no === '') {
          material.serial_no = `IMP-${Date.now()}-${i}`;
        }
        
        // Map status to our system
        let status = 'pending';
        if (material.status === 'active' || material.status === 'Active') {
          status = 'pending';
        } else if (material.status === 'return' || material.status === 'Return') {
          status = 'received';
        } else if (material.status === 'delayed' || material.status === 'Delayed') {
          status = 'delayed';
        } else {
          status = material.status;
        }
        
        // Check if serial number exists
        const existing = await client.query(
          'SELECT id FROM materials WHERE serial_no = $1',
          [material.serial_no]
        );
        
        if (existing.rows.length > 0) {
          skipped++;
          errors.push(`Duplicate serial: ${material.serial_no}`);
          continue;
        }
        
        // Get next SR number if not provided
        let sr_no = material.sr_no;
        if (!sr_no || sr_no === '') {
          const srResult = await client.query('SELECT COALESCE(MAX(sr_no), 0) + 1 as next_sr FROM materials');
          sr_no = srResult.rows[0].next_sr;
        }
        
        // Insert material
        await client.query(
          `INSERT INTO materials (
            sr_no, customer_name, invoice_no, material_description, make, part_no,
            serial_no, quantity, reference, status, assigned_engineer, engineer_email, remarks
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            sr_no, 
            material.customer_name, 
            material.invoice_no, 
            material.material_description,
            material.make, 
            material.part_no, 
            material.serial_no, 
            material.quantity,
            material.remarks, 
            status, 
            material.assigned_engineer, 
            material.engineer_email,
            material.remarks
          ]
        );
        
        imported++;
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} materials...`);
        }
        
      } catch (error) {
        skipped++;
        errors.push(`Row ${i}: ${error.message}`);
        if (errors.length <= 10) {
          console.error(`❌ Error at row ${i}:`, error.message);
        }
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 IMPORT SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Successfully imported: ${imported}`);
    console.log(`⚠️ Skipped: ${skipped}`);
    if (errors.length > 0) {
      console.log(`📝 First 5 errors:`);
      errors.slice(0, 5).forEach(e => console.log(`   - ${e}`));
    }
    
    // Get updated statistics
    const stats = await client.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed
      FROM materials 
      WHERE is_deleted = false
    `);
    
    console.log('\n📈 Current Database Statistics:');
    console.log(`   Total Materials: ${stats.rows[0].total}`);
    console.log(`   Pending: ${stats.rows[0].pending}`);
    console.log(`   Received: ${stats.rows[0].received}`);
    console.log(`   Delayed: ${stats.rows[0].delayed}`);
    
    // Show sample of imported data
    const sample = await client.query(`
      SELECT sr_no, customer_name, material_description, status 
      FROM materials 
      WHERE is_deleted = false 
      ORDER BY created_at DESC 
      LIMIT 5
    `);
    
    console.log('\n📋 Recently Added Materials:');
    sample.rows.forEach(m => {
      console.log(`   ${m.sr_no}. ${m.customer_name} - ${m.material_description} (${m.status})`);
    });
    
    await client.end();
    console.log('\n🎉 Import completed successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
    process.exit(1);
  }
}

importDemoUnits();
