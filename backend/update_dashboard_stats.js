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
    console.log('✅ Connected to database\n');
    
    // Get counts
    const total = await client.query('SELECT COUNT(*) FROM materials WHERE is_deleted = false');
    const pending = await client.query('SELECT COUNT(*) FROM materials WHERE is_deleted = false AND status = \'pending\'');
    const received = await client.query('SELECT COUNT(*) FROM materials WHERE is_deleted = false AND status = \'received\'');
    const delayed = await client.query('SELECT COUNT(*) FROM materials WHERE is_deleted = false AND status = \'delayed\'');
    
    console.log('📊 DATABASE STATISTICS:');
    console.log('='.repeat(40));
    console.log(`Total Materials: ${total.rows[0].count}`);
    console.log(`Pending: ${pending.rows[0].count}`);
    console.log(`Received: ${received.rows[0].count}`);
    console.log(`Delayed: ${delayed.rows[0].count}`);
    
    // Get top customers
    const customers = await client.query(`
      SELECT customer_name, COUNT(*) 
      FROM materials 
      WHERE is_deleted = false 
      GROUP BY customer_name 
      ORDER BY COUNT(*) DESC 
      LIMIT 10
    `);
    
    console.log('\n🏆 TOP 10 CUSTOMERS:');
    customers.rows.forEach((c, i) => {
      console.log(`   ${i+1}. ${c.customer_name.substring(0, 40)}: ${c.count}`);
    });
    
    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    await client.end();
  }
}

updateStats();
