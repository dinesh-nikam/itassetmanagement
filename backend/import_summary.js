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

async function importSummary() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    const workbook = XLSX.readFile('Final Demo Unit List.xlsx');
    
    // Create summary table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS summary_stats (
        id SERIAL PRIMARY KEY,
        user_name VARCHAR(255),
        active_count INTEGER DEFAULT 0,
        return_count INTEGER DEFAULT 0,
        total_count INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // Read Sheet4 (summary data)
    const worksheet = workbook.Sheets['Sheet4'];
    const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
    
    let imported = 0;
    
    // Find where the actual data starts (after the pivot table header)
    let startRow = -1;
    for (let i = 0; i < data.length; i++) {
      const row = data[i];
      if (row && row[0] && row[0].toString().includes('Row Labels')) {
        startRow = i + 1;
        break;
      }
    }
    
    if (startRow === -1) startRow = 5; // Fallback
    
    console.log(`Starting from row: ${startRow}`);
    
    for (let i = startRow; i < data.length; i++) {
      const row = data[i];
      if (!row || row.length < 2) continue;
      
      const userName = row[0] ? row[0].toString().trim() : '';
      const active = row[1] ? parseInt(row[1]) || 0 : 0;
      const returned = row[2] ? parseInt(row[2]) || 0 : 0;
      const total = row[3] ? parseInt(row[3]) || 0 : 0;
      
      if (!userName || userName === '' || userName === '(blank)') continue;
      if (userName.includes('Grand Total')) break;
      
      await client.query(
        `INSERT INTO summary_stats (user_name, active_count, return_count, total_count)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [userName, active, returned, total]
      );
      
      imported++;
      console.log(`✅ Imported: ${userName} - Active: ${active}, Return: ${returned}, Total: ${total}`);
    }
    
    console.log(`\n📊 Imported ${imported} summary records`);
    
    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    await client.end();
  }
}

importSummary();
