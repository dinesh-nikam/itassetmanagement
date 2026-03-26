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

async function importComplete() {
  try {
    await client.connect();
    console.log('✅ Connected to database\n');
    
    // Read Excel file
    const filePath = 'Final Demo Unit List.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      console.log('Please copy the file to:', filePath);
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    console.log('📊 Available sheets:', workbook.SheetNames);
    
    // Use Sheet3 (contains detailed data)
    let sheetName = 'Sheet3';
    if (!workbook.Sheets[sheetName]) {
      sheetName = workbook.SheetNames[0];
    }
    
    console.log(`📋 Using sheet: ${sheetName}\n`);
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON with header row
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    // Get headers from first row
    const headers = data[0];
    console.log('📋 Headers found:');
    headers.forEach((h, i) => console.log(`   Column ${i}: ${h}`));
    console.log('');
    
    let imported = 0;
    let skipped = 0;
    let errors = [];
    let srCounter = 1;
    
    // Process each row (skip header row)
    for (let i = 1; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length === 0) continue;
      
      // Skip empty rows (all cells empty)
      const hasData = row.some(cell => cell && cell.toString().trim());
      if (!hasData) continue;
      
      try {
        // Map columns based on position in your Excel
        // Column 0: Sr. No.
        // Column 1: Customer Name
        // Column 2: Invoice no.
        // Column 3: Material Description
        // Column 4: Make
        // Column 5: Part No.
        // Column 6: S/N
        // Column 7: Qty
        // Column 8: Assigned Engineer
        // Column 9: Engineer Email
        // Column 10: Status
        // Column 11: Remarks
        
        const sr_no_value = row[0] ? parseInt(row[0]) || null : null;
        const customer_name = row[1] ? row[1].toString().trim() : '';
        const invoice_no = row[2] ? row[2].toString().trim() : 'NA';
        const material_description = row[3] ? row[3].toString().trim() : '';
        const make = row[4] ? row[4].toString().trim() : '';
        const part_no = row[5] ? row[5].toString().trim() : '';
        let serial_no = row[6] ? row[6].toString().trim() : '';
        let quantity = row[7] ? parseInt(row[7]) || 1 : 1;
        const assigned_engineer = row[8] ? row[8].toString().trim() : '';
        const engineer_email = row[9] ? row[9].toString().trim() : '';
        let status_raw = row[10] ? row[10].toString().trim() : '';
        const remarks = row[11] ? row[11].toString().trim() : '';
        
        // Skip if no customer name or material description
        if (!customer_name || !material_description) {
          skipped++;
          continue;
        }
        
        // Generate serial number if empty
        if (!serial_no || serial_no === '') {
          serial_no = `IMP-${Date.now()}-${i}`;
        }
        
        // Clean quantity
        if (isNaN(quantity) || quantity < 1) quantity = 1;
        
        // Map status
        let status = 'pending';
        const statusLower = status_raw.toLowerCase();
        if (statusLower === 'active') {
          status = 'pending';
        } else if (statusLower === 'return' || statusLower === 'returned') {
          status = 'received';
        } else if (statusLower === 'delayed') {
          status = 'delayed';
        } else {
          status = 'pending';
        }
        
        // Check if serial number already exists
        const existing = await client.query(
          'SELECT id FROM materials WHERE serial_no = $1',
          [serial_no]
        );
        
        if (existing.rows.length > 0) {
          skipped++;
          if (errors.length < 10) {
            errors.push(`Duplicate serial: ${serial_no}`);
          }
          continue;
        }
        
        // Get next SR number if not provided
        let sr_no = sr_no_value;
        if (!sr_no) {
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
            customer_name, 
            invoice_no, 
            material_description,
            make, 
            part_no, 
            serial_no, 
            quantity,
            remarks, 
            status, 
            assigned_engineer, 
            engineer_email,
            remarks
          ]
        );
        
        imported++;
        
        // Show progress every 20 records
        if (imported % 20 === 0) {
          console.log(`📊 Imported ${imported} materials...`);
        }
        
      } catch (error) {
        skipped++;
        if (errors.length < 20) {
          errors.push(`Row ${i}: ${error.message}`);
        }
      }
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('📊 IMPORT SUMMARY');
    console.log('='.repeat(60));
    console.log(`✅ Successfully imported: ${imported}`);
    console.log(`⚠️ Skipped: ${skipped}`);
    
    if (errors.length > 0) {
      console.log(`\n📝 First 10 errors:`);
      errors.slice(0, 10).forEach(e => console.log(`   - ${e}`));
    }
    
    // Get final statistics
    const stats = await client.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed
      FROM materials 
      WHERE is_deleted = false
    `);
    
    console.log('\n📈 CURRENT DATABASE STATISTICS:');
    console.log('='.repeat(40));
    console.log(`   Total Materials: ${stats.rows[0].total}`);
    console.log(`   Pending: ${stats.rows[0].pending}`);
    console.log(`   Received: ${stats.rows[0].received}`);
    console.log(`   Delayed: ${stats.rows[0].delayed}`);
    
    // Show top customers
    const topCustomers = await client.query(`
      SELECT customer_name, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false
      GROUP BY customer_name
      ORDER BY count DESC
      LIMIT 10
    `);
    
    console.log('\n🏆 TOP 10 CUSTOMERS:');
    topCustomers.rows.forEach((c, i) => {
      console.log(`   ${i+1}. ${c.customer_name}: ${c.count} units`);
    });
    
    // Show materials by engineer
    const engineers = await client.query(`
      SELECT assigned_engineer, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false AND assigned_engineer IS NOT NULL AND assigned_engineer != ''
      GROUP BY assigned_engineer
      ORDER BY count DESC
      LIMIT 10
    `);
    
    console.log('\n👨‍💻 TOP 10 ENGINEERS:');
    engineers.rows.forEach((e, i) => {
      console.log(`   ${i+1}. ${e.assigned_engineer}: ${e.count} units`);
    });
    
    // Show sample of imported data
    const sample = await client.query(`
      SELECT sr_no, customer_name, material_description, status 
      FROM materials 
      WHERE is_deleted = false 
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    console.log('\n📋 RECENTLY ADDED MATERIALS:');
    sample.rows.forEach(m => {
      console.log(`   ${m.sr_no}. ${m.customer_name.substring(0, 30)} - ${m.material_description.substring(0, 40)} (${m.status})`);
    });
    
    await client.end();
    console.log('\n🎉 Import completed successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (client) await client.end();
    process.exit(1);
  }
}

importComplete();
