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
    console.log('✅ Connected to database\n');
    
    const filePath = 'Converted_IT_Inventory.xlsx';
    if (!fs.existsSync(filePath)) {
      console.error('❌ File not found:', filePath);
      console.log('Please copy Converted_IT_Inventory.xlsx to this directory');
      process.exit(1);
    }
    
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    console.log('📊 Reading IT inventory from:', sheetName);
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
        const asset_id = row[1] ? row[1].toString().trim() : '';
        const user_name = row[2] ? row[2].toString().trim() : '';
        const host_name = row[3] ? row[3].toString().trim() : '';
        const make = row[4] ? row[4].toString().trim() : '';
        const model_no = row[5] ? row[5].toString().trim() : '';
        const laptop_serial = row[6] ? row[6].toString().trim() : '';
        const adapter_serial = row[7] ? row[7].toString().trim() : '';
        const processor = row[8] ? row[8].toString().trim() : '';
        const ram = row[9] ? row[9].toString().trim() : '';
        const hdd = row[10] ? row[10].toString().trim() : '';
        const windows_version = row[11] ? row[11].toString().trim() : '';
        const windows_lic_key = row[12] ? row[12].toString().trim() : '';
        const ms_office_version = row[13] ? row[13].toString().trim() : '';
        const ms_office_lic_key = row[14] ? row[14].toString().trim() : '';
        const mouse = row[15] ? row[15].toString().trim() : '';
        const laptop_bag = row[16] ? row[16].toString().trim() : '';
        const head_phone_make = row[17] ? row[17].toString().trim() : '';
        const external_device = row[18] ? row[18].toString().trim() : '';
        const status = row[19] ? row[19].toString().toLowerCase().trim() : 'active';
        const added_date = row[20] ? row[20] : null;
        
        // Skip if no asset_id
        if (!asset_id || asset_id === '') {
          skipped++;
          continue;
        }
        
        // Check for duplicate asset_id
        const existing = await pool.query(
          'SELECT id FROM in_house_inventory WHERE asset_id = $1',
          [asset_id]
        );
        
        if (existing.rows.length > 0) {
          duplicateCount++;
          continue;
        }
        
        await pool.query(
          `INSERT INTO in_house_inventory (
            asset_id, user_name, host_name, make, model_no, laptop_serial,
            adapter_serial, processor, ram, hdd, windows_version,
            windows_lic_key, ms_office_version, ms_office_lic_key,
            mouse, laptop_bag, head_phone_make, external_device, status,
            created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)`,
          [asset_id, user_name, host_name, make, model_no, laptop_serial,
           adapter_serial, processor, ram, hdd, windows_version,
           windows_lic_key, ms_office_version, ms_office_lic_key,
           mouse, laptop_bag, head_phone_make, external_device, status,
           added_date || new Date()]
        );
        
        imported++;
        
        if (imported % 50 === 0) {
          console.log(`📊 Imported ${imported} IT assets...`);
        }
        
      } catch (error) {
        skipped++;
        if (skipped < 20) {
          console.log(`⚠️ Row ${i} error:`, error.message.substring(0, 100));
        }
      }
    }
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 IT INVENTORY IMPORT SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Successfully imported: ${imported}`);
    console.log(`⚠️ Skipped (empty rows): ${skipped}`);
    console.log(`🔄 Duplicates skipped: ${duplicateCount}`);
    
    const count = await pool.query('SELECT COUNT(*) FROM in_house_inventory');
    console.log(`\n📈 Total IT assets in database: ${count.rows[0].count}`);
    
    return imported;
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    throw error;
  }
}

module.exports = { importInventory };
