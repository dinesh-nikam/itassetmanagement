const fs = require('fs');

// Read current server.js
let serverContent = fs.readFileSync('server.js', 'utf8');

// Check if endpoints exist
if (!serverContent.includes('/api/deleted-materials')) {
  // Add deleted materials endpoint before app.listen
  const deletedEndpoint = `
// Get deleted materials
app.get('/api/deleted-materials', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  
  try {
    const result = await pool.query(\`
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
    \`);
    
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching deleted materials:', error);
    res.status(500).json({ message: error.message });
  }
});

`;

  // Find the position before app.listen
  const listenPos = serverContent.lastIndexOf('app.listen');
  if (listenPos !== -1) {
    serverContent = serverContent.slice(0, listenPos) + deletedEndpoint + '\n' + serverContent.slice(listenPos);
    fs.writeFileSync('server.js', serverContent);
    console.log('✅ Deleted materials endpoint added');
  }
}

// Check audit logs endpoint
if (!serverContent.includes('/api/audit-logs')) {
  const auditEndpoint = `
// Get audit logs
app.get('/api/audit-logs', auth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin only' });
  }
  
  const { limit = 100, action } = req.query;
  
  try {
    let query = \`
      SELECT 
        al.id,
        al.action,
        al.user_id,
        al.username,
        al.material_id,
        al.details,
        al.created_at,
        m.material_description
      FROM activity_logs al
      LEFT JOIN materials m ON al.material_id = m.id
      WHERE 1=1
    \`;
    const values = [];
    let paramCount = 1;
    
    if (action) {
      query += \` AND al.action = $\${paramCount}\`;
      values.push(action);
      paramCount++;
    }
    
    query += ' ORDER BY al.created_at DESC LIMIT $' + paramCount;
    values.push(parseInt(limit));
    
    const result = await pool.query(query, values);
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    res.status(500).json({ message: error.message });
  }
});

`;
  
  const listenPos = serverContent.lastIndexOf('app.listen');
  if (listenPos !== -1) {
    serverContent = serverContent.slice(0, listenPos) + auditEndpoint + '\n' + serverContent.slice(listenPos);
    fs.writeFileSync('server.js', serverContent);
    console.log('✅ Audit logs endpoint added');
  }
}

console.log('✅ Endpoints fixed');
