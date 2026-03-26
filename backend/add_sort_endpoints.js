// Add to server_final.js - materials endpoint with sort
// Replace the materials endpoint with this version that supports sorting

// And add these endpoints for full export:

/*
// Get all materials (no pagination) for export
app.get('/api/materials/all', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM materials 
      WHERE is_deleted = false 
      ORDER BY created_at DESC
    `);
    res.json({ materials: result.rows });
  } catch (error) {
    res.json({ materials: [] });
  }
});

// Get all inventory items (no pagination) for export
app.get('/api/inventory/all', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM in_house_inventory 
      WHERE status = 'active'
      ORDER BY created_at DESC
    `);
    res.json({ items: result.rows });
  } catch (error) {
    res.json({ items: [] });
  }
});
*/
