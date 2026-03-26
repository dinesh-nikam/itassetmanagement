#!/bin/bash

echo "🔧 Fixing Database Schema..."

# Run SQL commands as postgres
psql postgres << 'SQLEOF'
-- Drop and recreate the database with proper permissions
DROP DATABASE IF EXISTS demo_unit_db;
CREATE DATABASE demo_unit_db;

-- Create user if not exists
DO $$ 
BEGIN
   IF NOT EXISTS (SELECT FROM pg_user WHERE usename = 'admin_user') THEN
      CREATE USER admin_user WITH PASSWORD 'admin123';
   END IF;
END
$$;

-- Grant all privileges
GRANT ALL PRIVILEGES ON DATABASE demo_unit_db TO admin_user;

-- Connect to the database
\c demo_unit_db;

-- Grant schema permissions
GRANT ALL ON SCHEMA public TO admin_user;
GRANT CREATE ON SCHEMA public TO admin_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO admin_user;

-- Create users table with all columns
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) UNIQUE NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'user',
  is_active BOOLEAN DEFAULT true,
  created_by INTEGER,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create materials table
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
);

-- Create activity_logs table
CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  action VARCHAR(255) NOT NULL,
  user_id INTEGER,
  username VARCHAR(100),
  material_id INTEGER,
  details JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create deleted_materials table
CREATE TABLE IF NOT EXISTS deleted_materials (
  id SERIAL PRIMARY KEY,
  original_id INTEGER,
  material_data JSONB,
  deleted_by INTEGER,
  deleted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  restored_at TIMESTAMP,
  restored_by INTEGER
);

-- Grant all permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO admin_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO admin_user;

\q
SQLEOF

echo "✅ Database schema fixed"
