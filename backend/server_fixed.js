// Add this function to check if table exists
const tableExists = async (tableName) => {
  const result = await pool.query(`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_name = $1
    );
  `, [tableName]);
  return result.rows[0].exists;
};

// Update inventory stats endpoint
app.get('/api/inventory/stats', auth, async (req, res) => {
  try {
    const exists = await tableExists('in_house_inventory');
    if (!exists) {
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
      WHERE status = 'active' AND make IS NOT NULL AND make != ''
      GROUP BY make
      ORDER BY count DESC
      LIMIT 10
    `);
    
    const recentResult = await pool.query(`
      SELECT * FROM in_house_inventory 
      WHERE status = 'active'
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    res.json({
      stats: statsResult.rows[0] || { total: 0, unique_makes: 0, users_assigned: 0 },
      byMake: makeResult.rows || [],
      recentItems: recentResult.rows || []
    });
  } catch (error) {
    console.error('Inventory stats error:', error);
    res.json({
      stats: { total: 0, unique_makes: 0, users_assigned: 0 },
      byMake: [],
      recentItems: []
    });
  }
});

// Update inventory items endpoint
app.get('/api/inventory', auth, async (req, res) => {
  const { search, page = 1, limit = 10 } = req.query;
  
  try {
    const exists = await tableExists('in_house_inventory');
    if (!exists) {
      return res.json({ items: [], total: 0 });
    }
    
    let query = 'SELECT * FROM in_house_inventory WHERE status = $1';
    const values = ['active'];
    let paramCount = 2;
    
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
    
    let countQuery = 'SELECT COUNT(*) FROM in_house_inventory WHERE status = $1';
    const countValues = ['active'];
    if (search) {
      countQuery += ` AND (asset_id ILIKE $2 OR user_name ILIKE $2 OR make ILIKE $2)`;
      countValues.push(`%${search}%`);
    }
    
    const countResult = await pool.query(countQuery, countValues);
    
    res.json({
      items: result.rows,
      total: parseInt(countResult.rows[0].count)
    });
  } catch (error) {
    console.error('Inventory error:', error);
    res.json({ items: [], total: 0 });
  }
});
