const db = require('../config/db');

function formatComplaint(row) {
  return {
    id: row.id,
    target: row.target || 'owner',
    category: row.category || null,
    booking_id: row.booking_id || null,
    user_id: row.user_id,
    subject: row.subject,
    description: row.description,
    status: row.status,
    flow: row.status === 'resolved' ? 'outgoing' : 'incoming',
    response_count: Number(row.response_count || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
    booking: row.booking_id
      ? {
          id: row.booking_id,
          room_id: row.room_id,
          room_number: row.room_number,
          kos_id: row.kos_id,
          kos_name: row.kos_name,
          owner_id: row.owner_id,
          owner_name: row.owner_name || null,
          owner_email: row.owner_email || null,
        }
      : null,
    reporter: {
      id: row.user_id,
      name: row.reporter_name,
      email: row.reporter_email,
      role: row.reporter_role || null,
      photo_url: row.reporter_photo || null,
    },
  };
}

const ComplaintModel = {
  async create({ booking_id = null, target = 'owner', category = null, user_id, subject, description }) {
    const [result] = await db.execute(
      'INSERT INTO complaints (booking_id, target, category, user_id, subject, description) VALUES (?, ?, ?, ?, ?, ?)',
      [booking_id, target, category, user_id, subject, description]
    );
    return result.insertId;
  },

  async findById(id) {
    const [rows] = await db.execute(
      `SELECT c.*, b.room_id, r.room_number, k.id AS kos_id, k.name AS kos_name, k.owner_id,
              o.name AS owner_name, o.email AS owner_email,
              u.name AS reporter_name, u.email AS reporter_email, u.role AS reporter_role, u.photo_url AS reporter_photo,
              (SELECT COUNT(*) FROM complaint_responses cr WHERE cr.complaint_id = c.id) AS response_count
       FROM complaints c
       LEFT JOIN bookings b ON c.booking_id = b.id
       LEFT JOIN rooms r ON b.room_id = r.id
       LEFT JOIN kos k ON r.kos_id = k.id
       LEFT JOIN users o ON k.owner_id = o.id
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ? LIMIT 1`,
      [id]
    );
    if (!rows.length) return null;

    const complaint = formatComplaint(rows[0]);
    const [responses] = await db.execute(
      `SELECT cr.id, cr.complaint_id, cr.user_id, cr.content, cr.created_at,
              u.name AS user_name, u.email AS user_email, u.role AS user_role, u.photo_url AS user_photo
       FROM complaint_responses cr
       JOIN users u ON cr.user_id = u.id
       WHERE cr.complaint_id = ?
       ORDER BY cr.created_at ASC, cr.id ASC`,
      [id]
    );
    complaint.responses = responses.map((response) => ({
      ...response,
      user: {
        id: response.user_id,
        name: response.user_name,
        email: response.user_email,
        role: response.user_role || null,
        photo_url: response.user_photo || null,
      },
    }));
    return complaint;
  },

  async findAll({
    user_id = null,
    tenant_id = null,
    owner_id = null,
    target = null,
    status = null,
    flow = null,
    search = null,
    page = 1,
    limit = 10,
  } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;
    const conditions = [];
    const params = [];

    if (user_id) {
      conditions.push('c.user_id = ?');
      params.push(user_id);
    }
    if (tenant_id) {
      conditions.push('b.tenant_id = ?');
      params.push(tenant_id);
    }
    if (owner_id) {
      conditions.push('k.owner_id = ?');
      params.push(owner_id);
    }
    if (target === 'owner' || target === 'admin') {
      conditions.push('c.target = ?');
      params.push(target);
    }
    if (status === 'open' || status === 'in_progress' || status === 'resolved') {
      conditions.push('c.status = ?');
      params.push(status);
    }
    if (flow === 'incoming') {
      conditions.push("c.status IN ('open', 'in_progress')");
    } else if (flow === 'outgoing') {
      conditions.push("c.status = 'resolved'");
    }
    if (search && String(search).trim()) {
      const pattern = `%${String(search).trim()}%`;
      conditions.push(
        '(c.subject LIKE ? OR c.description LIKE ? OR COALESCE(c.category, \'\') LIKE ? OR u.name LIKE ? OR u.email LIKE ? OR COALESCE(k.name, \'\') LIKE ? OR COALESCE(o.name, \'\') LIKE ?)'
      );
      params.push(pattern, pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const fromClause = `FROM complaints c
      LEFT JOIN bookings b ON c.booking_id = b.id
      LEFT JOIN rooms r ON b.room_id = r.id
      LEFT JOIN kos k ON r.kos_id = k.id
      LEFT JOIN users o ON k.owner_id = o.id
      JOIN users u ON c.user_id = u.id`;

    const [countRows] = await db.execute(`SELECT COUNT(*) AS total ${fromClause} ${whereClause}`, params);
    const total = Number(countRows[0].total || 0);
    if (!total) {
      return { complaints: [], data: [], total: 0, page: pageNum, limit: limitNum, totalPages: 0 };
    }

    const [rows] = await db.query(
      `SELECT c.*, b.room_id, r.room_number, k.id AS kos_id, k.name AS kos_name, k.owner_id,
              o.name AS owner_name, o.email AS owner_email,
              u.name AS reporter_name, u.email AS reporter_email, u.role AS reporter_role, u.photo_url AS reporter_photo,
              (SELECT COUNT(*) FROM complaint_responses cr WHERE cr.complaint_id = c.id) AS response_count
       ${fromClause} ${whereClause}
       ORDER BY c.updated_at DESC, c.id DESC LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );
    const complaints = rows.map(formatComplaint);
    return {
      complaints,
      data: complaints,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  async getSummary() {
    const [[row]] = await db.execute(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END), 0) AS openCount,
        COALESCE(SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END), 0) AS inProgressCount,
        COALESCE(SUM(CASE WHEN status IN ('open', 'in_progress') THEN 1 ELSE 0 END), 0) AS incoming,
        COALESCE(SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END), 0) AS outgoing,
        COALESCE(SUM(CASE WHEN target = 'admin' THEN 1 ELSE 0 END), 0) AS toAdmin,
        COALESCE(SUM(CASE WHEN target = 'admin' AND status IN ('open', 'in_progress') THEN 1 ELSE 0 END), 0) AS toAdminIncoming,
        COALESCE(SUM(CASE WHEN target = 'admin' AND status = 'resolved' THEN 1 ELSE 0 END), 0) AS toAdminOutgoing,
        COALESCE(SUM(CASE WHEN target = 'owner' THEN 1 ELSE 0 END), 0) AS toOwner,
        COALESCE(SUM(CASE WHEN target = 'owner' AND status IN ('open', 'in_progress') THEN 1 ELSE 0 END), 0) AS toOwnerIncoming,
        COALESCE(SUM(CASE WHEN target = 'owner' AND status = 'resolved' THEN 1 ELSE 0 END), 0) AS toOwnerOutgoing
       FROM complaints`
    );

    return {
      total: Number(row.total || 0),
      open: Number(row.openCount || 0),
      in_progress: Number(row.inProgressCount || 0),
      incoming: Number(row.incoming || 0),
      outgoing: Number(row.outgoing || 0),
      toAdmin: Number(row.toAdmin || 0),
      toAdminIncoming: Number(row.toAdminIncoming || 0),
      toAdminOutgoing: Number(row.toAdminOutgoing || 0),
      toOwner: Number(row.toOwner || 0),
      toOwnerIncoming: Number(row.toOwnerIncoming || 0),
      toOwnerOutgoing: Number(row.toOwnerOutgoing || 0),
    };
  },

  async addResponse({ complaint_id, user_id, content }) {
    const [result] = await db.execute(
      'INSERT INTO complaint_responses (complaint_id, user_id, content) VALUES (?, ?, ?)',
      [complaint_id, user_id, content]
    );
    return result.insertId;
  },

  async updateStatus(id, status) {
    const [result] = await db.execute(
      'UPDATE complaints SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, id]
    );
    return result.affectedRows > 0;
  },
};

module.exports = ComplaintModel;
