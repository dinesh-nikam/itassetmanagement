// Add this to your server.js materials endpoint
// Replace the existing /api/materials endpoint with this paginated version

/*
app.get('/api/materials', auth, async (req, res) => {
  const { status, search, page = 1, limit = 10 } = req.query;
  
  try {
    let query = 'SELECT * FROM materials WHERE is_deleted = false';
    const values = [];
    let paramCount = 1;
    
    if (status && status !== 'all') {
      query += ` AND status = $${paramCount}`;
      values.push(status);
      paramCount++;
    }
    
    if (search) {
      query += ` AND (customer_name ILIKE $${paramCount} OR material_description ILIKE $${paramCount} OR serial_no ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }
    
    query += ' ORDER BY created_at DESC';
    
    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(parseInt(limit), parseInt(offset));
    
    const result = await pool.query(query, values);
    
    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) FROM materials WHERE is_deleted = false';
    const countValues = [];
    let countParam = 1;
    
    if (status && status !== 'all') {
      countQuery += ` AND status = $${countParam}`;
      countValues.push(status);
      countParam++;
    }
    
    if (search) {
      countQuery += ` AND (customer_name ILIKE $${countParam} OR material_description ILIKE $${countParam} OR serial_no ILIKE $${countParam})`;
      countValues.push(`%${search}%`);
    }
    
    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      materials: result.rows,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: 'Error fetching materials' });
  }
});
*/
