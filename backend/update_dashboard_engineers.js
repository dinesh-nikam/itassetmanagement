const { Client } = require('pg');

const client = new Client({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

async function updateDashboardEndpoints() {
  try {
    await client.connect();
    console.log('✅ Connected to database');
    
    // Check engineers data
    const engineers = await client.query(`
      SELECT assigned_engineer, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false AND assigned_engineer IS NOT NULL AND assigned_engineer != ''
      GROUP BY assigned_engineer
      ORDER BY count DESC
      LIMIT 10
    `);
    
    console.log('\n👨‍💻 Engineers with assets:');
    engineers.rows.forEach(e => {
      console.log(`   ${e.assigned_engineer}: ${e.count} assets`);
    });
    
    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    await client.end();
  }
}

updateDashboardEndpoints();
