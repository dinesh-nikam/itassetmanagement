const { Client } = require('pg');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function updateStats() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Get material statistics
    const materialStats = await client.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed
      FROM materials 
      WHERE is_deleted = false
    `);
    
    // Get top customers
    const topCustomers = await client.query(`
      SELECT customer_name, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false
      GROUP BY customer_name
      ORDER BY count DESC
      LIMIT 10
    `);
    
    // Get materials by engineer
    const engineers = await client.query(`
      SELECT assigned_engineer, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false AND assigned_engineer IS NOT NULL AND assigned_engineer != ''
      GROUP BY assigned_engineer
      ORDER BY count DESC
      LIMIT 10
    `);
    
    console.log('\n📊 MATERIALS STATISTICS');
    console.log('='.repeat(40));
    console.log(`Total Materials: ${materialStats.rows[0].total}`);
    console.log(`Pending: ${materialStats.rows[0].pending}`);
    console.log(`Received: ${materialStats.rows[0].received}`);
    console.log(`Delayed: ${materialStats.rows[0].delayed}`);
    
    console.log('\n🏆 TOP CUSTOMERS:');
    topCustomers.rows.slice(0, 5).forEach((c, i) => {
      console.log(`   ${i+1}. ${c.customer_name}: ${c.count} units`);
    });
    
    console.log('\n👨‍💻 MATERIALS BY ENGINEER:');
    engineers.rows.slice(0, 5).forEach((e, i) => {
      if (e.assigned_engineer) {
        console.log(`   ${i+1}. ${e.assigned_engineer}: ${e.count} units`);
      }
    });
    
    await client.end();
    console.log('\n✅ Statistics updated!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    await client.end();
  }
}

updateStats();
