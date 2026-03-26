const { pool } = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
  static async create(userData) {
    const { username, email, password, role, created_by } = userData;
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const query = `
      INSERT INTO users (username, email, password, role, created_by)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, username, email, role, created_at
    `;
    const values = [username, email, hashedPassword, role || 'user', created_by];
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async findByUsername(username) {
    const query = 'SELECT * FROM users WHERE username = $1 AND is_active = true';
    const result = await pool.query(query, [username]);
    return result.rows[0];
  }

  static async findById(id) {
    const query = 'SELECT id, username, email, role, created_at, created_by FROM users WHERE id = $1 AND is_active = true';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async findAll(filters = {}) {
    let query = 'SELECT id, username, email, role, created_at, created_by FROM users WHERE is_active = true';
    const values = [];
    let paramCount = 1;

    if (filters.role) {
      query += ` AND role = $${paramCount}`;
      values.push(filters.role);
      paramCount++;
    }

    query += ' ORDER BY created_at DESC';
    
    if (filters.limit) {
      query += ` LIMIT $${paramCount}`;
      values.push(filters.limit);
    }
    
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async update(id, updates) {
    const allowedUpdates = ['email', 'role', 'is_active'];
    const setClauses = [];
    const values = [];
    let paramCount = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (allowedUpdates.includes(key)) {
        setClauses.push(`${key} = $${paramCount}`);
        values.push(value);
        paramCount++;
      }
    }

    if (setClauses.length === 0) return null;

    values.push(id);
    const query = `
      UPDATE users 
      SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${paramCount} AND is_active = true
      RETURNING id, username, email, role
    `;
    
    const result = await pool.query(query, values);
    return result.rows[0];
  }

  static async delete(id, deletedBy) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Soft delete user
      const updateQuery = `
        UPDATE users 
        SET is_active = false, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, username
      `;
      const result = await client.query(updateQuery, [id]);
      
      // Log the deletion
      await client.query(`
        INSERT INTO activity_logs (action, user_id, details)
        VALUES ($1, $2, $3)
      `, ['USER_DELETED', deletedBy, { deleted_user_id: id }]);
      
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async comparePassword(password, hashedPassword) {
    return await bcrypt.compare(password, hashedPassword);
  }
}

module.exports = User;