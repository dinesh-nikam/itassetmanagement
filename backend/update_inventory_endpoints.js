// Add error handling to inventory endpoints
// Replace the inventory endpoints with these versions

/*
// Get inventory stats
app.get('/api/inventory/stats', auth, async (req, res) => {
  try {
    // Check if table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'in_house_inventory'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      return res.json({
        stats: { total: 0, unique_makes: 0, users_assigned: 0 },
        byMake: [],
        recentItems: []
      });
    }
    
    const statsResult = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(DISTINCT make) as unique_makes,
        COUNT(DISTINCT user_name) as users_assigned
      FROM in_house_inventory 
      WHERE status = 'active'
    `);
    
    const makeResult = await pool.query(`
      SELECT make, COUNT(*) as count
      FROM in_house_inventory 
      WHERE status = 'active' AND make IS NOT NULL
      GROUP BY make
      ORDER BY count DESC
    `);
    
    const recentResult = await pool.query(`
      SELECT * FROM in_house_inventory 
      WHERE status = 'active'
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    res.json({
      stats: statsResult.rows[0],
      byMake: makeResult.rows,
      recentItems: recentResult.rows
    });
  } catch (error) {
    console.error('Error:', error);
    res.json({
      stats: { total: 0, unique_makes: 0, users_assigned: 0 },
      byMake: [],
      recentItems: []
    });
  }
});

// Get inventory items
app.get('/api/inventory', auth, async (req, res) => {
  const { search, page = 1, limit = 10 } = req.query;
  
  try {
    // Check if table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'in_house_inventory'
      );
    `);
    
    if (!tableCheck.rows[0].exists) {
      return res.json({ items: [], total: 0 });
    }
    
    let query = 'SELECT * FROM in_house_inventory WHERE status = \'active\'';
    const values = [];
    let paramCount = 1;
    
    if (search) {
      query += ` AND (asset_id ILIKE $${paramCount} OR user_name ILIKE $${paramCount} OR make ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }
    
    query += ' ORDER BY created_at DESC';
    
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(parseInt(limit), parseInt(offset));
    
    const result = await pool.query(query, values);
    
    const countResult = await pool.query('SELECT COUNT(*) FROM in_house_inventory WHERE status = \'active\'');
    
    res.json({
      items: result.rows,
      total: parseInt(countResult.rows[0].count)
    });
  } catch (error) {
    console.error('Error:', error);
    res.json({ items: [], total: 0 });
  }
});
*/
