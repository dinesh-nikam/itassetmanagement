// Add this to server.js or update existing endpoint
// This is the correct endpoint for deleted materials
/*
app.get('/api/deleted-materials', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  
  try {
    const result = await pool.query(`
      SELECT 
        dm.id,
        dm.original_id,
        dm.material_data,
        dm.deleted_at,
        dm.restored_at,
        u.username as deleted_by_name
      FROM deleted_materials dm
      LEFT JOIN users u ON dm.deleted_by = u.id
      WHERE dm.restored_at IS NULL
      ORDER BY dm.deleted_at DESC
    `);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching deleted materials:', error);
    res.status(500).json({ message: error.message });
  }
});
*/
