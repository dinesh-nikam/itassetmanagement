const { pool } = require('../config/database');

class Material {
  static async create(materialData, userId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Get next SR number
      const srResult = await client.query('SELECT COALESCE(MAX(sr_no), 0) + 1 as next_sr FROM materials');
      const srNo = srResult.rows[0].next_sr;
      
      const query = `
        INSERT INTO materials (
          sr_no, customer_name, invoice_no, material_description, make, part_no,
          serial_no, quantity, reference, status, remarks, assigned_engineer,
          engineer_email, expected_return_date, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING *
      `;
      
      const values = [
        srNo, materialData.customer_name, materialData.invoice_no,
        materialData.material_description, materialData.make, materialData.part_no,
        materialData.serial_no, materialData.quantity, materialData.reference,
        materialData.status || 'pending', materialData.remarks,
        materialData.assigned_engineer, materialData.engineer_email,
        materialData.expected_return_date, userId
      ];
      
      const result = await client.query(query, values);
      
      // Log activity
      await client.query(`
        INSERT INTO activity_logs (action, user_id, material_id, details)
        VALUES ($1, $2, $3, $4)
      `, ['MATERIAL_CREATED', userId, result.rows[0].id, { material: materialData.material_description }]);
      
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async findAll(filters = {}) {
    let query = 'SELECT * FROM materials WHERE is_deleted = false';
    const values = [];
    let paramCount = 1;

    if (filters.status) {
      query += ` AND status = $${paramCount}`;
      values.push(filters.status);
      paramCount++;
    }

    if (filters.search) {
      query += ` AND (customer_name ILIKE $${paramCount} OR material_description ILIKE $${paramCount} OR serial_no ILIKE $${paramCount})`;
      values.push(`%${filters.search}%`);
      paramCount++;
    }

    if (filters.assigned_engineer) {
      query += ` AND assigned_engineer ILIKE $${paramCount}`;
      values.push(`%${filters.assigned_engineer}%`);
      paramCount++;
    }

    query += ' ORDER BY created_at DESC';
    
    if (filters.limit) {
      query += ` LIMIT $${paramCount}`;
      values.push(filters.limit);
      paramCount++;
      
      if (filters.offset) {
        query += ` OFFSET $${paramCount}`;
        values.push(filters.offset);
      }
    }
    
    const result = await pool.query(query, values);
    return result.rows;
  }

  static async findById(id) {
    const query = 'SELECT * FROM materials WHERE id = $1 AND is_deleted = false';
    const result = await pool.query(query, [id]);
    return result.rows[0];
  }

  static async update(id, updates, userId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const allowedUpdates = [
        'customer_name', 'invoice_no', 'material_description', 'make', 'part_no',
        'serial_no', 'quantity', 'reference', 'status', 'remarks', 'assigned_engineer',
        'engineer_email', 'expected_return_date'
      ];
      
      const setClauses = [];
      const values = [];
      let paramCount = 1;

      for (const [key, value] of Object.entries(updates)) {
        if (allowedUpdates.includes(key) && value !== undefined) {
          setClauses.push(`${key} = $${paramCount}`);
          values.push(value);
          paramCount++;
        }
      }

      if (setClauses.length === 0) return null;

      values.push(id);
      const query = `
        UPDATE materials 
        SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP
        WHERE id = $${paramCount} AND is_deleted = false
        RETURNING *
      `;
      
      const result = await client.query(query, values);
      
      // Log activity
      await client.query(`
        INSERT INTO activity_logs (action, user_id, material_id, details)
        VALUES ($1, $2, $3, $4)
      `, ['MATERIAL_UPDATED', userId, id, { updates }]);
      
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async softDelete(id, userId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Get material data before deletion
      const materialQuery = 'SELECT * FROM materials WHERE id = $1';
      const materialResult = await client.query(materialQuery, [id]);
      const materialData = materialResult.rows[0];
      
      if (!materialData) return null;
      
      // Soft delete material
      const deleteQuery = `
        UPDATE materials 
        SET is_deleted = true, deleted_at = CURRENT_TIMESTAMP, deleted_by = $2
        WHERE id = $1
        RETURNING id
      `;
      await client.query(deleteQuery, [id, userId]);
      
      // Store in deleted materials table for recovery
      await client.query(`
        INSERT INTO deleted_materials (original_id, material_data, deleted_by)
        VALUES ($1, $2, $3)
      `, [id, materialData, userId]);
      
      // Log activity
      await client.query(`
        INSERT INTO activity_logs (action, user_id, material_id, details)
        VALUES ($1, $2, $3, $4)
      `, ['MATERIAL_DELETED', userId, id, { material: materialData.material_description }]);
      
      await client.query('COMMIT');
      return { id, materialData };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async restore(id, userId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Get deleted material
      const deletedQuery = 'SELECT * FROM deleted_materials WHERE original_id = $1 ORDER BY deleted_at DESC LIMIT 1';
      const deletedResult = await client.query(deletedQuery, [id]);
      
      if (deletedResult.rows.length === 0) return null;
      
      const deletedMaterial = deletedResult.rows[0];
      
      // Restore material
      const restoreQuery = `
        UPDATE materials 
        SET is_deleted = false, deleted_at = NULL, deleted_by = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
      `;
      const materialResult = await client.query(restoreQuery, [id]);
      
      // Update deleted materials record
      await client.query(`
        UPDATE deleted_materials 
        SET restored_at = CURRENT_TIMESTAMP, restored_by = $2
        WHERE original_id = $1
      `, [id, userId]);
      
      // Log activity
      await client.query(`
        INSERT INTO activity_logs (action, user_id, material_id, details)
        VALUES ($1, $2, $3, $4)
      `, ['MATERIAL_RESTORED', userId, id, { material: materialResult.rows[0].material_description }]);
      
      await client.query('COMMIT');
      return materialResult.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async markAsReceived(id, userId) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const query = `
        UPDATE materials 
        SET status = 'received', actual_return_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND is_deleted = false
        RETURNING *
      `;
      const result = await client.query(query, [id]);
      
      // Log activity
      await client.query(`
        INSERT INTO activity_logs (action, user_id, material_id, details)
        VALUES ($1, $2, $3, $4)
      `, ['MATERIAL_RECEIVED', userId, id, { received_date: new Date() }]);
      
      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  static async getStats() {
    const query = `
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed,
        COUNT(DISTINCT customer_name) as unique_customers,
        COUNT(DISTINCT assigned_engineer) as engineers
      FROM materials 
      WHERE is_deleted = false
    `;
    const result = await pool.query(query);
    return result.rows[0];
  }

  static async getTopCustomers(limit = 5) {
    const query = `
      SELECT customer_name, COUNT(*) as count
      FROM materials 
      WHERE is_deleted = false
      GROUP BY customer_name
      ORDER BY count DESC
      LIMIT $1
    `;
    const result = await pool.query(query, [limit]);
    return result.rows;
  }

  static async getStatusOverTime(days = 30) {
    const query = `
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'received' THEN 1 END) as received,
        COUNT(CASE WHEN status = 'delayed' THEN 1 END) as delayed
      FROM materials 
      WHERE created_at >= CURRENT_DATE - INTERVAL '${days} days'
        AND is_deleted = false
      GROUP BY DATE(created_at)
      ORDER BY date DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  }
}

module.exports = Material;