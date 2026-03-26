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

async function importInventory() {
  try {
    await pool.connect();
    console.log('✅ Connected to database');
    
    const filePath = 'ITHPL inventory.xlsx';
    if (!fs.existsSync(filePath)) {
      console.log('⚠️ ITHPL inventory file not found');
      await pool.end();
      return;
    }
    
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet);
    
    console.log(`📊 Found ${data.length} records in Excel`);
    
    let imported = 0;
    let skipped = 0;
    
    for (const row of data) {
      try {
        const asset_id = row['Asset ID'];
        if (!asset_id || asset_id === '') {
          skipped++;
          continue;
        }
        
        // Check if already exists
        const existing = await pool.query(
          'SELECT id FROM in_house_inventory WHERE asset_id = $1',
          [asset_id]
        );
        
        if (existing.rows.length > 0) {
          skipped++;
          continue;
        }
        
        await pool.query(
          `INSERT INTO in_house_inventory (
            asset_id, user_name, host_name, make, model_no, laptop_serial,
            adapter_serial, processor, ram, hdd, windows_version,
            windows_lic_key, ms_office_version, ms_office_lic_key,
            mouse, laptop_bag, head_phone_make, external_device, ms_office_mac_email
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)`,
          [
            asset_id,
            row['User Name'] || null,
            row['Host Name'] || null,
            row['Make'] || null,
            row['Model No'] || null,
            row['Laptop Serial No'] || null,
            row['Adapter Serial No'] || null,
            row['Processor'] || null,
            row['Ram'] || null,
            row['Hdd'] || null,
            row['Windows'] || null,
            row['Windows Lic Key'] || null,
            row['MS Office'] || null,
            row['MS Office Lic key'] || null,
            row['Mouse'] || null,
            row['Laptop Bag'] || null,
            row['Head Phone Make'] || null,
            row['External Device'] || null,
            row['MS Office MAC Base used mail id'] || null
          ]
        );
        
        imported++;
        if (imported % 20 === 0) {
          console.log(`📊 Imported ${imported} assets...`);
        }
        
      } catch (error) {
        skipped++;
        console.error(`Error importing ${row['Asset ID']}:`, error.message);
      }
    }
    
    console.log('\n📊 IMPORT SUMMARY:');
    console.log(`   Imported: ${imported}`);
    console.log(`   Skipped: ${skipped}`);
    
    // Get final count
    const count = await pool.query('SELECT COUNT(*) FROM in_house_inventory');
    console.log(`\n📈 Total IT assets in database: ${count.rows[0].count}`);
    
    // Show sample
    const sample = await pool.query('SELECT asset_id, user_name, make, model_no FROM in_house_inventory LIMIT 5');
    console.log('\n📋 Sample assets:');
    sample.rows.forEach(row => {
      console.log(`   ${row.asset_id}: ${row.user_name || 'No user'} - ${row.make} ${row.model_no}`);
    });
    
    await pool.end();
    console.log('\n🎉 Inventory import completed!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await pool.end();
  }
}

importInventory();
