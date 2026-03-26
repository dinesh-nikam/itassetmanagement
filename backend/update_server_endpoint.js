const { Client } = require('pg');

async function addEngineersToStats() {
  const client = new Client({
    user: 'admin_user',
    host: 'localhost',
    database: 'demo_unit_db',
    password: 'admin123',
    port: 5432,
  });
  
  try {
    await client.connect();
    
    // Check if engineers data exists
    const engineers = await client.query(`
      SELECT assigned_engineer, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false AND assigned_engineer IS NOT NULL AND assigned_engineer != ''
      GROUP BY assigned_engineer
      ORDER BY count DESC
    `);
    
    console.log('\n✅ Engineers data is available:');
    engineers.rows.slice(0, 10).forEach(e => {
      console.log(`   ${e.assigned_engineer}: ${e.count}`);
    });
    
    await client.end();
  } catch (error) {
    console.error('Error:', error.message);
    await client.end();
  }
}

addEngineersToStats();
