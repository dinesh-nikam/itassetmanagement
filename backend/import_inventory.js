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
    
    const filePath = 'ITHPL inventory.xlsx';
    if (!fs.existsSync(filePath)) {
      console.log('No inventory file found');
      await pool.end();
      return;
    }
    
    const workbook = XLSX.readFile(filePath);
    const worksheet = workbook.Sheets[workbook.SheetNames[0]];
    const data = XLSX.utils.sheet_to_json(worksheet);
    
    let imported = 0;
    
    for (const row of data) {
      const asset_id = row['Asset ID'];
      if (!asset_id) continue;
      
      try {
        await pool.query(
          `INSERT INTO in_house_inventory (asset_id, user_name, host_name, make, model_no, laptop_serial, ram, hdd, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (asset_id) DO NOTHING`,
          [asset_id, row['User Name'] || null, row['Host Name'] || null, 
           row['Make'] || null, row['Model No'] || null, row['Laptop Serial No'] || null,
           row['Ram'] || null, row['Hdd'] || null, 'active']
        );
        imported++;
      } catch (err) {
        // Skip duplicates
      }
    }
    
    console.log(`✅ Imported ${imported} IT assets`);
    await pool.end();
  } catch (error) {
    console.error('Error:', error.message);
    await pool.end();
  }
}

importInventory();
