const db = require('../config/db');

function formatUser(u) {
  if (!u) return null;
  return {
    ...u,
    is_verified: Boolean(u.is_verified),
    is_approved: Boolean(u.is_approved),
    is_deleted: Boolean(u.deleted_at),
  };
}

const UserModel = {
  async findByEmail(email) {
    const [rows] = await db.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    return rows[0] || null;
  },

  async findById(id, includePassword = false) {
    const fields = includePassword
      ? '*'
      : 'id, email, role, name, phone, photo_url, is_verified, is_approved, deleted_at, partner_rejected_at, created_at, updated_at';
    const [rows] = await db.execute(`SELECT ${fields} FROM users WHERE id = ? LIMIT 1`, [id]);
    return rows[0] || null;
  },

  async create({
    email,
    password_hash,
    role,
    name = null,
    phone = null,
    photo_url = null,
    is_verified = false,
    is_approved = false,
  }) {
    const [result] = await db.execute(
      `INSERT INTO users (email, password_hash, role, name, phone, photo_url, is_verified, is_approved)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [email, password_hash, role, name, phone, photo_url, is_verified ? 1 : 0, is_approved ? 1 : 0]
    );
    return result.insertId;
  },

  async updateProfile(id, { name, phone, photo_url }) {
    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      values.push(phone);
    }
    if (photo_url !== undefined) {
      updates.push('photo_url = ?');
      values.push(photo_url);
    }

    if (updates.length === 0) return false;

    values.push(id);
    const [result] = await db.execute(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ?`,
      values
    );
    return result.affectedRows > 0;
  },

  async updatePassword(id, password_hash) {
    const [result] = await db.execute(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [password_hash, id]
    );
    return result.affectedRows > 0;
  },

  async setVerified(id, is_verified = true) {
    const [result] = await db.execute(
      'UPDATE users SET is_verified = ? WHERE id = ?',
      [is_verified ? 1 : 0, id]
    );
    return result.affectedRows > 0;
  },

  async setApproved(id, is_approved = true) {
    const sql = is_approved
      ? 'UPDATE users SET is_approved = 1, partner_rejected_at = NULL WHERE id = ? AND deleted_at IS NULL'
      : 'UPDATE users SET is_approved = 0 WHERE id = ? AND deleted_at IS NULL';
    const [result] = await db.execute(sql, [id]);
    return result.affectedRows > 0;
  },

  async becomePartner(id) {
    const [result] = await db.execute(
      "UPDATE users SET role = 'pemilik', is_approved = 0, partner_rejected_at = NULL WHERE id = ? AND role = 'pencari' AND deleted_at IS NULL",
      [id]
    );
    return result.affectedRows > 0;
  },

  async rejectPartner(id) {
    const [result] = await db.execute(
      "UPDATE users SET role = 'pencari', is_approved = 0, partner_rejected_at = CURRENT_TIMESTAMP WHERE id = ? AND role = 'pemilik' AND is_approved = 0 AND deleted_at IS NULL",
      [id]
    );
    return result.affectedRows > 0;
  },

  /**
   * Soft-delete / deactivate a user while preserving all booking & payment history.
   * Any kos owned by this user is immediately set inactive & unapproved so no new bookings can be made.
   */
  async softDelete(id) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [userRes] = await conn.execute(
        'UPDATE users SET deleted_at = CURRENT_TIMESTAMP, is_approved = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND deleted_at IS NULL',
        [id]
      );
      if (userRes.affectedRows === 0) {
        await conn.rollback();
        return { deleted: false, deactivatedKosCount: 0 };
      }

      const [kosRes] = await conn.execute(
        "UPDATE kos SET status = 'inactive', is_approved = 0, updated_at = CURRENT_TIMESTAMP WHERE owner_id = ?",
        [id]
      );

      await conn.commit();
      return {
        deleted: true,
        deactivatedKosCount: kosRes.affectedRows || 0,
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async getSummary() {
    const [[row]] = await db.execute(
      `SELECT
        COALESCE(SUM(CASE WHEN deleted_at IS NULL THEN 1 ELSE 0 END), 0) AS totalActive,
        COALESCE(SUM(CASE WHEN deleted_at IS NULL AND role = 'pemilik' AND is_approved = 0 THEN 1 ELSE 0 END), 0) AS pendingOwners,
        COALESCE(SUM(CASE WHEN deleted_at IS NULL AND role = 'pemilik' AND is_approved = 1 THEN 1 ELSE 0 END), 0) AS approvedOwners,
        COALESCE(SUM(CASE WHEN deleted_at IS NULL AND role = 'pencari' THEN 1 ELSE 0 END), 0) AS pencariCount,
        COALESCE(SUM(CASE WHEN deleted_at IS NULL AND role = 'admin' THEN 1 ELSE 0 END), 0) AS adminCount,
        COALESCE(SUM(CASE WHEN deleted_at IS NULL AND is_verified = 1 THEN 1 ELSE 0 END), 0) AS verifiedEmailCount,
        COALESCE(SUM(CASE WHEN deleted_at IS NULL AND is_verified = 0 THEN 1 ELSE 0 END), 0) AS unverifiedEmailCount,
        COALESCE(SUM(CASE WHEN deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS deletedCount
       FROM users`
    );

    return {
      totalActive: Number(row.totalActive || 0),
      pendingOwners: Number(row.pendingOwners || 0),
      approvedOwners: Number(row.approvedOwners || 0),
      pencariCount: Number(row.pencariCount || 0),
      adminCount: Number(row.adminCount || 0),
      verifiedEmailCount: Number(row.verifiedEmailCount || 0),
      unverifiedEmailCount: Number(row.unverifiedEmailCount || 0),
      deletedCount: Number(row.deletedCount || 0),
    };
  },

  async findAll({
    page = 1,
    limit = 10,
    role = null,
    search = null,
    is_approved = null,
    is_verified = null,
    segment = null,
    account_status = 'active',
  } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const whereConditions = [];
    const params = [];

    if (segment === 'deleted') {
      whereConditions.push('deleted_at IS NOT NULL');
    } else if (segment === 'pending_owner') {
      whereConditions.push("deleted_at IS NULL AND role = 'pemilik' AND is_approved = 0");
    } else if (segment === 'approved_owner') {
      whereConditions.push("deleted_at IS NULL AND role = 'pemilik' AND is_approved = 1");
    } else if (segment === 'pencari') {
      whereConditions.push("deleted_at IS NULL AND role = 'pencari'");
    } else if (segment === 'admin') {
      whereConditions.push("deleted_at IS NULL AND role = 'admin'");
    } else {
      if (account_status === 'deleted') {
        whereConditions.push('deleted_at IS NOT NULL');
      } else if (account_status !== 'all') {
        whereConditions.push('deleted_at IS NULL');
      }

      if (role) {
        whereConditions.push('role = ?');
        params.push(role);
      }

      if (is_approved !== null && is_approved !== undefined) {
        whereConditions.push('is_approved = ?');
        params.push(is_approved ? 1 : 0);
      }
    }

    if (is_verified !== null && is_verified !== undefined) {
      whereConditions.push('is_verified = ?');
      params.push(is_verified ? 1 : 0);
    }

    if (search) {
      whereConditions.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const [countRows] = await db.execute(`SELECT COUNT(*) AS total FROM users ${whereClause}`, params);
    const total = Number(countRows[0].total || 0);

    if (total === 0) {
      return {
        data: [],
        total: 0,
        page: pageNum,
        limit: limitNum,
        totalPages: 0,
      };
    }

    const selectSql = `
      SELECT id, email, role, name, phone, photo_url, is_verified, is_approved,
             deleted_at, partner_rejected_at, created_at, updated_at
      FROM users
      ${whereClause}
      ORDER BY (role = 'pemilik' AND is_approved = 0 AND deleted_at IS NULL) DESC, id DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await db.query(selectSql, [...params, limitNum, offset]);

    const data = rows.map(formatUser);

    return {
      data,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },
};

module.exports = UserModel;
