// Add to server.js after the get materials endpoint
// Add this code block to server.js

/*
// Get materials with missing data
app.get('/api/materials/missing', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM materials 
      WHERE customer_name = 'Unknown' 
         OR material_description = 'Not Specified'
         OR customer_name IS NULL 
         OR material_description IS NULL
         OR customer_name = ''
         OR material_description = ''
      ORDER BY id
    `);
    res.json({ materials: result.rows });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: 'Error fetching missing data' });
  }
});
*/
