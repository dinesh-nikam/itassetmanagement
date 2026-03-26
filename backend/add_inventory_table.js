const { Client } = require('pg');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function addInventoryTable() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Create in_house_inventory table
    await client.query(`
      CREATE TABLE IF NOT EXISTS in_house_inventory (
        id SERIAL PRIMARY KEY,
        asset_id VARCHAR(100) UNIQUE NOT NULL,
        user_name VARCHAR(255),
        host_name VARCHAR(255),
        make VARCHAR(100),
        model_no VARCHAR(255),
        laptop_serial VARCHAR(255),
        adapter_serial VARCHAR(255),
        processor VARCHAR(255),
        ram VARCHAR(50),
        hdd VARCHAR(100),
        windows_version VARCHAR(100),
        windows_lic_key TEXT,
        ms_office_version VARCHAR(100),
        ms_office_lic_key TEXT,
        mouse VARCHAR(100),
        laptop_bag VARCHAR(100),
        head_phone_make VARCHAR(100),
        external_device TEXT,
        ms_office_mac_email VARCHAR(255),
        status VARCHAR(50) DEFAULT 'active',
        assigned_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ In-house inventory table created');
    
    console.log('\n🎉 Setup complete!');
    await client.end();
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

addInventoryTable();
