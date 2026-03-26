const { Client } = require('pg');

async function setupDatabase() {
  // First connect as postgres to create database
  const adminClient = new Client({
    user: 'postgres',
    host: 'localhost',
    database: 'postgres',
    password: '', // Usually empty on Mac
    port: 5432,
  });

  try {
    console.log('🔧 Setting up database...\n');
    
    // Try to connect as postgres
    await adminClient.connect();
    console.log('✅ Connected as postgres');
    
    // Create database if not exists
    await adminClient.query('DROP DATABASE IF EXISTS demo_unit_db');
    await adminClient.query('CREATE DATABASE demo_unit_db');
    console.log('✅ Database created');
    
    // Create user if not exists
    await adminClient.query('DROP USER IF EXISTS admin_user');
    await adminClient.query("CREATE USER admin_user WITH PASSWORD 'admin123'");
    await adminClient.query('GRANT ALL PRIVILEGES ON DATABASE demo_unit_db TO admin_user');
    console.log('✅ User created with privileges');
    
    await adminClient.end();
    
    // Now connect as admin_user to create tables
    const userClient = new Client({
      user: 'admin_user',
      host: 'localhost',
      database: 'demo_unit_db',
      password: 'admin123',
      port: 5432,
    });
    
    await userClient.connect();
    console.log('✅ Connected as admin_user');
    
    // Create tables
    await userClient.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(100) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'user',
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Users table created');
    
    await userClient.query(`
      CREATE TABLE IF NOT EXISTS materials (
        id SERIAL PRIMARY KEY,
        sr_no INTEGER,
        customer_name VARCHAR(255) NOT NULL,
        invoice_no VARCHAR(100) NOT NULL,
        material_description TEXT NOT NULL,
        make VARCHAR(100),
        part_no VARCHAR(100),
        serial_no VARCHAR(100) UNIQUE NOT NULL,
        quantity INTEGER DEFAULT 1,
        reference TEXT,
        status VARCHAR(50) DEFAULT 'pending',
        remarks TEXT,
        assigned_engineer VARCHAR(255),
        engineer_email VARCHAR(255),
        issued_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        expected_return_date TIMESTAMP,
        actual_return_date TIMESTAMP,
        email_sent_two_week BOOLEAN DEFAULT false,
        email_sent_one_month BOOLEAN DEFAULT false,
        reminder_count INTEGER DEFAULT 0,
        is_deleted BOOLEAN DEFAULT false,
        deleted_at TIMESTAMP,
        deleted_by INTEGER,
        created_by INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Materials table created');
    
    await userClient.query(`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id SERIAL PRIMARY KEY,
        action VARCHAR(255) NOT NULL,
        user_id INTEGER,
        username VARCHAR(100),
        material_id INTEGER,
        details JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✅ Activity logs table created');
    
    await userClient.query(`
      CREATE TABLE IF NOT EXISTS deleted_materials (
        id SERIAL PRIMARY KEY,
        original_id INTEGER,
        material_data JSONB,
        deleted_by INTEGER,
        deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        restored_at TIMESTAMP,
        restored_by INTEGER
      )
    `);
    console.log('✅ Deleted materials table created');
    
    console.log('\n🎉 Database setup complete!');
    await userClient.end();
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n💡 Alternative method:');
    console.log('Run these commands manually:');
    console.log('1. psql postgres -c "CREATE DATABASE demo_unit_db;"');
    console.log('2. psql postgres -c "CREATE USER admin_user WITH PASSWORD \'admin123\';"');
    console.log('3. psql postgres -c "GRANT ALL PRIVILEGES ON DATABASE demo_unit_db TO admin_user;"');
    console.log('4. psql -d demo_unit_db -U admin_user -f scripts/create_tables.sql');
    
    if (adminClient) await adminClient.end();
    process.exit(1);
  }
}

setupDatabase();
