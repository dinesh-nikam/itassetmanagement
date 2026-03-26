const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  user: 'admin_user',
  host: 'localhost',
  database: 'demo_unit_db',
  password: 'admin123',
  port: 5432,
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server running' });
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const result = await pool.query('SELECT * FROM users WHERE username = $1 AND is_active = true', [username]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: 'Invalid credentials' });
    
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) return res.status(401).json({ message: 'Invalid credentials' });
    
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, 'secret', { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role } });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Auth middleware
const auth = (req, res, next) => {
  const token = req.header('x-auth-token');
  if (!token) return res.status(401).json({ message: 'No token' });
  try {
    req.user = jwt.verify(token, 'secret');
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

// Log activity function
async function logActivity(action, userId, username, materialId, details) {
  try {
    await pool.query(
      'INSERT INTO activity_logs (action, user_id, username, material_id, details) VALUES ($1, $2, $3, $4, $5)',
      [action, userId, username, materialId, details]
    );
  } catch (error) {
    console.error('Log error:', error);
  }
}

// ==================== MATERIALS ====================
app.get('/api/materials', auth, async (req, res) => {
  const { status, search, page = 1, limit = 10, sortField = 'created_at', sortOrder = 'desc' } = req.query;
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
    
    const allowedSortFields = ['sr_no', 'customer_name', 'material_description', 'serial_no', 'quantity', 'assigned_engineer', 'status', 'created_at'];
    const validSortField = allowedSortFields.includes(sortField) ? sortField : 'created_at';
    const validSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY ${validSortField} ${validSortOrder}`;
    
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(parseInt(limit), parseInt(offset));
    
    const result = await pool.query(query, values);
    
    const countResult = await pool.query('SELECT COUNT(*) FROM materials WHERE is_deleted = false');
    const total = parseInt(countResult.rows[0].count);
    
    res.json({
      materials: result.rows,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Materials error:', error);
    res.json({ materials: [], total: 0 });
  }
});

app.get('/api/materials/all', auth, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM materials WHERE is_deleted = false ORDER BY created_at DESC');
    res.json({ materials: result.rows });
  } catch (error) {
    res.json({ materials: [] });
  }
});

app.get('/api/materials/:id', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM materials WHERE id = $1 AND is_deleted = false', [id]);
    if (result.rows.length === 0) return res.status(404).json({ message: 'Not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/materials', auth, async (req, res) => {
  const { customer_name, invoice_no, material_description, make, part_no, serial_no, quantity, assigned_engineer, engineer_email, remarks } = req.body;
  try {
    const srResult = await pool.query('SELECT COALESCE(MAX(sr_no), 0) + 1 as next_sr FROM materials');
    const sr_no = srResult.rows[0].next_sr;
    const result = await pool.query(
      `INSERT INTO materials (sr_no, customer_name, invoice_no, material_description, make, part_no, serial_no, quantity, assigned_engineer, engineer_email, remarks) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [sr_no, customer_name, invoice_no, material_description, make, part_no, serial_no, quantity || 1, assigned_engineer, engineer_email, remarks]
    );
    await logActivity('MATERIAL_CREATED', req.user.id, req.user.username, result.rows[0].id, { material: material_description });
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.put('/api/materials/:id', auth, async (req, res) => {
  const { id } = req.params;
  const { customer_name, invoice_no, material_description, make, part_no, quantity, status, assigned_engineer, engineer_email, remarks } = req.body;
  try {
    const result = await pool.query(
      `UPDATE materials SET customer_name=$1, invoice_no=$2, material_description=$3, make=$4, part_no=$5, quantity=$6, status=$7, assigned_engineer=$8, engineer_email=$9, remarks=$10 WHERE id=$11 RETURNING *`,
      [customer_name, invoice_no, material_description, make, part_no, quantity, status, assigned_engineer, engineer_email, remarks, id]
    );
    await logActivity('MATERIAL_UPDATED', req.user.id, req.user.username, id, { material: material_description });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.delete('/api/materials/:id', auth, async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE materials SET is_deleted = true, deleted_at = NOW(), deleted_by = $2 WHERE id = $1', [id, req.user.id]);
    await logActivity('MATERIAL_DELETED', req.user.id, req.user.username, id, {});
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.patch('/api/materials/:id/receive', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('UPDATE materials SET status = $1, actual_return_date = NOW() WHERE id = $2 RETURNING *', ['received', id]);
    await logActivity('MATERIAL_RECEIVED', req.user.id, req.user.username, id, {});
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/materials/:id/restore', auth, async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('UPDATE materials SET is_deleted = false, deleted_at = NULL, deleted_by = NULL WHERE id = $1', [id]);
    await logActivity('MATERIAL_RESTORED', req.user.id, req.user.username, id, {});
    res.json({ message: 'Restored' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==================== INVENTORY ====================
app.get('/api/inventory', auth, async (req, res) => {
  const { search, page = 1, limit = 10, sortField = 'created_at', sortOrder = 'desc' } = req.query;
  try {
    let query = 'SELECT * FROM in_house_inventory WHERE status = $1';
    const values = ['active'];
    let paramCount = 2;
    
    if (search) {
      query += ` AND (asset_id ILIKE $${paramCount} OR user_name ILIKE $${paramCount} OR make ILIKE $${paramCount})`;
      values.push(`%${search}%`);
      paramCount++;
    }
    
    const allowedSortFields = ['id', 'asset_id', 'user_name', 'make', 'ram', 'created_at'];
    const validSortField = allowedSortFields.includes(sortField) ? sortField : 'created_at';
    const validSortOrder = sortOrder === 'asc' ? 'ASC' : 'DESC';
    query += ` ORDER BY ${validSortField} ${validSortOrder}`;
    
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

app.get('/api/inventory/all', auth, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM in_house_inventory WHERE status = $1 ORDER BY created_at DESC', ['active']);
    res.json({ items: result.rows });
  } catch (error) {
    res.json({ items: [] });
  }
});

app.get('/api/inventory/:id', auth, async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM in_house_inventory WHERE id = $1', [id]);
    if (result.rows.length === 0) return res.status(404).json({ message: 'Not found' });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/inventory', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const { asset_id, user_name, host_name, make, model_no, laptop_serial, adapter_serial, processor, ram, hdd, windows_version, windows_lic_key, ms_office_version, ms_office_lic_key, mouse, laptop_bag, head_phone_make, external_device, ms_office_mac_email } = req.body;
  try {
    const result = await pool.query(
      `INSERT INTO in_house_inventory (asset_id, user_name, host_name, make, model_no, laptop_serial, adapter_serial, processor, ram, hdd, windows_version, windows_lic_key, ms_office_version, ms_office_lic_key, mouse, laptop_bag, head_phone_make, external_device, ms_office_mac_email) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19) RETURNING *`,
      [asset_id, user_name, host_name, make, model_no, laptop_serial, adapter_serial, processor, ram, hdd, windows_version, windows_lic_key, ms_office_version, ms_office_lic_key, mouse, laptop_bag, head_phone_make, external_device, ms_office_mac_email]
    );
    await logActivity('INVENTORY_ADDED', req.user.id, req.user.username, result.rows[0].id, { asset_id });
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.put('/api/inventory/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const { id } = req.params;
  const { user_name, host_name, make, model_no, laptop_serial, adapter_serial, processor, ram, hdd, windows_version, windows_lic_key, ms_office_version, ms_office_lic_key, mouse, laptop_bag, head_phone_make, external_device, ms_office_mac_email } = req.body;
  try {
    const result = await pool.query(
      `UPDATE in_house_inventory SET user_name=$1, host_name=$2, make=$3, model_no=$4, laptop_serial=$5, adapter_serial=$6, processor=$7, ram=$8, hdd=$9, windows_version=$10, windows_lic_key=$11, ms_office_version=$12, ms_office_lic_key=$13, mouse=$14, laptop_bag=$15, head_phone_make=$16, external_device=$17, ms_office_mac_email=$18 WHERE id=$19 RETURNING *`,
      [user_name, host_name, make, model_no, laptop_serial, adapter_serial, processor, ram, hdd, windows_version, windows_lic_key, ms_office_version, ms_office_lic_key, mouse, laptop_bag, head_phone_make, external_device, ms_office_mac_email, id]
    );
    await logActivity('INVENTORY_UPDATED', req.user.id, req.user.username, id, { asset_id: result.rows[0].asset_id });
    res.json(result.rows[0]);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

app.delete('/api/inventory/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const { id } = req.params;
  try {
    await pool.query('UPDATE in_house_inventory SET status = $1 WHERE id = $2', ['inactive', id]);
    await logActivity('INVENTORY_DELETED', req.user.id, req.user.username, id, {});
    res.json({ message: 'Deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==================== DASHBOARD ====================
app.get('/api/dashboard/stats', auth, async (req, res) => {
  try {
    const materialStats = await pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status='pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status='received' THEN 1 END) as received,
        COUNT(CASE WHEN status='delayed' THEN 1 END) as delayed
      FROM materials WHERE is_deleted = false
    `);
    
    const topCustomers = await pool.query(`
      SELECT customer_name, COUNT(*) as count 
      FROM materials 
      WHERE is_deleted = false AND customer_name IS NOT NULL AND customer_name != ''
      GROUP BY customer_name 
      ORDER BY count DESC 
      LIMIT 10
    `);
    
    const engineers = await pool.query(`
      SELECT assigned_engineer, COUNT(*) as count 
      FROM materials 
      WHERE is_deleted = false AND assigned_engineer IS NOT NULL AND assigned_engineer != ''
      GROUP BY assigned_engineer 
      ORDER BY count DESC 
      LIMIT 10
    `);
    
    const inventoryStats = await pool.query(`
      SELECT COUNT(*) as total, COUNT(DISTINCT make) as unique_makes
      FROM in_house_inventory WHERE status = 'active'
    `);
    
    const inventoryByMake = await pool.query(`
      SELECT make, COUNT(*) as count 
      FROM in_house_inventory WHERE status = 'active' AND make IS NOT NULL AND make != ''
      GROUP BY make 
      ORDER BY count DESC 
      LIMIT 10
    `);
    
    const recentInventory = await pool.query(`
      SELECT asset_id, user_name, make, model_no, created_at 
      FROM in_house_inventory WHERE status = 'active'
      ORDER BY created_at DESC 
      LIMIT 10
    `);
    
    const recentActivities = await pool.query(`
      SELECT id, action, username, details, created_at 
      FROM activity_logs 
      ORDER BY created_at DESC 
      LIMIT 20
    `);
    
    res.json({
      stats: materialStats.rows[0] || { total: 0, pending: 0, received: 0, delayed: 0 },
      topCustomers: topCustomers.rows || [],
      engineers: engineers.rows || [],
      inventoryStats: inventoryStats.rows[0] || { total: 0, unique_makes: 0 },
      inventoryByMake: inventoryByMake.rows || [],
      recentInventory: recentInventory.rows || [],
      recentActivities: recentActivities.rows || []
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.json({
      stats: { total: 0, pending: 0, received: 0, delayed: 0 },
      topCustomers: [],
      engineers: [],
      inventoryStats: { total: 0, unique_makes: 0 },
      inventoryByMake: [],
      recentInventory: [],
      recentActivities: []
    });
  }
});

// ==================== DELETED ITEMS ====================
app.get('/api/deleted-materials', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        m.id as original_id,
        m.customer_name,
        m.material_description,
        m.serial_no,
        m.deleted_at,
        u.username as deleted_by_name,
        row_to_json(m) as material_data
      FROM materials m
      LEFT JOIN users u ON m.deleted_by = u.id
      WHERE m.is_deleted = true
      ORDER BY m.deleted_at DESC
    `);
    
    const formatted = result.rows.map(row => ({
      id: row.original_id,
      original_id: row.original_id,
      material_data: {
        customer_name: row.customer_name,
        material_description: row.material_description,
        serial_no: row.serial_no
      },
      deleted_by_name: row.deleted_by_name || 'System',
      deleted_at: row.deleted_at
    }));
    
    res.json(formatted);
  } catch (error) {
    console.error('Deleted items error:', error);
    res.json([]);
  }
});

// ==================== AUDIT LOGS ====================
app.get('/api/audit-logs', auth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, action, username, details, created_at 
      FROM activity_logs 
      ORDER BY created_at DESC 
      LIMIT 100
    `);
    res.json(result.rows);
  } catch (error) {
    console.error('Audit logs error:', error);
    res.json([]);
  }
});

// ==================== USERS ====================
app.get('/api/users', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  try {
    const result = await pool.query('SELECT id, username, email, role, created_at FROM users WHERE is_active = true ORDER BY created_at DESC');
    res.json(result.rows);
  } catch (error) {
    res.json([]);
  }
});

app.post('/api/users', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const { username, email, password, role } = req.body;
  try {
    const existing = await pool.query('SELECT id FROM users WHERE username = $1 OR email = $2', [username, email]);
    if (existing.rows.length > 0) return res.status(400).json({ message: 'Username or email exists' });
    const hashed = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, username, email, role',
      [username, email, hashed, role || 'user']
    );
    await logActivity('USER_CREATED', req.user.id, req.user.username, null, { new_user: username });
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.delete('/api/users/:id', auth, async (req, res) => {
  if (req.user.role !== 'admin') return res.status(403).json({ message: 'Admin only' });
  const { id } = req.params;
  if (parseInt(id) === req.user.id) return res.status(400).json({ message: 'Cannot delete yourself' });
  try {
    const result = await pool.query('UPDATE users SET is_active = false WHERE id = $1 RETURNING username', [id]);
    await logActivity('USER_DELETED', req.user.id, req.user.username, null, { deleted_user: result.rows[0].username });
    res.json({ message: 'User deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.put('/api/users/profile', auth, async (req, res) => {
  const { username, email } = req.body;
  try {
    const result = await pool.query('UPDATE users SET username = $1, email = $2 WHERE id = $3 RETURNING id, username, email, role', [username, email, req.user.id]);
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/users/change-password', auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  try {
    const userResult = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    const user = userResult.rows[0];
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) return res.status(400).json({ message: 'Current password incorrect' });
    const hashed = await bcrypt.hash(newPassword, 10);
    await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashed, req.user.id]);
    await logActivity('PASSWORD_CHANGED', req.user.id, req.user.username, null, {});
    res.json({ message: 'Password changed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

const PORT = 5001;
app.listen(PORT, () => {
  console.log(`\n✅ Server running on http://localhost:${PORT}`);
  console.log(`🔑 Login: POST http://localhost:${PORT}/api/auth/login`);
  console.log(`📊 Health: http://localhost:${PORT}/api/health\n`);
});
