const { Pool } = require('pg');
const { importDemoUnits } = require('./import_demo_complete');
const { importInventory } = require('./import_inventory_complete');

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function importAll() {
  try {
    console.log('\n' + '='.repeat(60));
    console.log('🚀 STARTING FINAL DATA IMPORT');
    console.log('='.repeat(60) + '\n');
    
    // Import Demo Units
    console.log('📦 Importing Demo Units...');
    const demoCount = await importDemoUnits();
    
    // Import IT Inventory
    console.log('\n💻 Importing IT Inventory...');
    const inventoryCount = await importInventory();
    
    // Final verification
    console.log('\n' + '='.repeat(60));
    console.log('📊 FINAL DATABASE STATISTICS');
    console.log('='.repeat(60));
    
    const finalDemo = await pool.query('SELECT COUNT(*) FROM materials');
    const finalInventory = await pool.query('SELECT COUNT(*) FROM in_house_inventory');
    const statusDemo = await pool.query('SELECT status, COUNT(*) FROM materials GROUP BY status');
    const makeInv = await pool.query('SELECT make, COUNT(*) FROM in_house_inventory WHERE make IS NOT NULL GROUP BY make ORDER BY COUNT(*) DESC LIMIT 10');
    
    console.log(`✅ Demo Units: ${finalDemo.rows[0].count} records`);
    console.log(`✅ IT Inventory: ${finalInventory.rows[0].count} records`);
    console.log(`📊 Total Assets: ${parseInt(finalDemo.rows[0].count) + parseInt(finalInventory.rows[0].count)} records`);
    
    console.log('\n📋 Demo Unit Status Distribution:');
    statusDemo.rows.forEach(row => {
      console.log(`   ${row.status}: ${row.count}`);
    });
    
    console.log('\n📋 Top 10 Manufacturers in IT Inventory:');
    makeInv.rows.forEach(row => {
      console.log(`   ${row.make || 'Unknown'}: ${row.count}`);
    });
    
    // Show sample data
    console.log('\n📋 Sample Demo Units:');
    const sampleDemo = await pool.query('SELECT sr_no, customer_name, material_description, status FROM materials LIMIT 5');
    sampleDemo.rows.forEach(row => {
      console.log(`   ${row.sr_no}. ${row.customer_name} - ${row.material_description} (${row.status})`);
    });
    
    console.log('\n📋 Sample IT Assets:');
    const sampleInv = await pool.query('SELECT asset_id, user_name, make, model_no FROM in_house_inventory LIMIT 5');
    sampleInv.rows.forEach(row => {
      console.log(`   ${row.asset_id}: ${row.user_name || 'No user'} - ${row.make} ${row.model_no}`);
    });
    
    await pool.end();
    console.log('\n🎉 FINAL IMPORT COMPLETED SUCCESSFULLY!');
    
  } catch (error) {
    console.error('❌ Import failed:', error.message);
    await pool.end();
    process.exit(1);
  }
}

importAll();
