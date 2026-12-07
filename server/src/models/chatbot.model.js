const db = require('../config/db');
const { maskPersonalData } = require('../utils/mask');

const ChatbotModel = {
  /**
   * Save conversation turn to chatbot_logs with PII masking (NF-05, Design §2)
   */
  async createLog({
    user_id,
    session_id = null,
    user_message,
    bot_response,
    kos_ids_shown = [],
  }) {
    // Mask sensitive data before saving (NF-05)
    const maskedUserMessage = maskPersonalData(user_message);
    const maskedBotResponse = maskPersonalData(bot_response);

    const kosIdsJson = Array.isArray(kos_ids_shown)
      ? JSON.stringify(kos_ids_shown)
      : (kos_ids_shown ? JSON.stringify([kos_ids_shown]) : null);

    const [res] = await db.execute(
      `INSERT INTO chatbot_logs (user_id, session_id, user_message, bot_response, kos_ids_shown)
       VALUES (?, ?, ?, ?, ?)`,
      [user_id, session_id, maskedUserMessage, maskedBotResponse, kosIdsJson]
    );

    return {
      id: res.insertId,
      user_id,
      session_id,
      user_message: maskedUserMessage,
      bot_response: maskedBotResponse,
      kos_ids_shown: Array.isArray(kos_ids_shown) ? kos_ids_shown : [],
    };
  },

  /**
   * Get message count for a user today (Max 20/day limit, Design §5.2)
   */
  async getDailyMessageCount(userId) {
    const [rows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM chatbot_logs
       WHERE user_id = ?
         AND created_at >= CURDATE()
         AND created_at < CURDATE() + INTERVAL 1 DAY`,
      [userId]
    );
    return rows[0]?.total || 0;
  },

  /**
   * Retrieve conversation history for a user / session (last N messages, Design §5.2)
   */
  async getHistoryBySession({ user_id, session_id = null, limit = 5 }) {
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 5));
    const conditions = ['user_id = ?'];
    const params = [user_id];

    if (session_id) {
      conditions.push('session_id = ?');
      params.push(session_id);
    }

    params.push(limitNum);

    const [rows] = await db.execute(
      `SELECT id, user_id, session_id, user_message, bot_response, kos_ids_shown, created_at
       FROM chatbot_logs
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC, id DESC
       LIMIT ?`,
      params
    );

    // Return chronological order (oldest to newest in session window)
    return rows.reverse().map((r) => {
      let kosIds = [];
      if (r.kos_ids_shown) {
        try {
          kosIds = typeof r.kos_ids_shown === 'string' ? JSON.parse(r.kos_ids_shown) : r.kos_ids_shown;
        } catch {
          kosIds = [];
        }
      }
      return {
        id: r.id,
        user_id: r.user_id,
        session_id: r.session_id,
        user_message: r.user_message,
        bot_response: r.bot_response,
        kos_ids_shown: Array.isArray(kosIds) ? kosIds : [],
        created_at: r.created_at,
      };
    });
  },

  /**
   * Admin: List logs with pagination, search, and masked personal info (F-23)
   */
  async findAllLogs({
    page = 1,
    limit = 20,
    user_id = null,
    search = null,
    start_date = null,
    end_date = null,
  } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const offset = (pageNum - 1) * limitNum;

    const whereConditions = [];
    const params = [];

    if (user_id) {
      whereConditions.push('cl.user_id = ?');
      params.push(user_id);
    }

    if (search) {
      whereConditions.push('(cl.user_message LIKE ? OR cl.bot_response LIKE ? OR u.name LIKE ?)');
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    if (start_date) {
      whereConditions.push('cl.created_at >= ?');
      params.push(start_date);
    }

    if (end_date) {
      whereConditions.push('cl.created_at <= ?');
      params.push(end_date);
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Count total
    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM chatbot_logs cl
       LEFT JOIN users u ON cl.user_id = u.id
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Fetch data
    const queryParams = [...params, limitNum, offset];
    const [rows] = await db.execute(
      `SELECT 
         cl.id, cl.user_id, cl.session_id, cl.user_message, cl.bot_response, cl.kos_ids_shown, cl.created_at,
         u.name AS user_name, u.email AS user_email, u.phone AS user_phone, u.role AS user_role
       FROM chatbot_logs cl
       LEFT JOIN users u ON cl.user_id = u.id
       ${whereClause}
       ORDER BY cl.created_at DESC, cl.id DESC
       LIMIT ? OFFSET ?`,
      queryParams
    );

    const data = rows.map((r) => {
      let kosIds = [];
      if (r.kos_ids_shown) {
        try {
          kosIds = typeof r.kos_ids_shown === 'string' ? JSON.parse(r.kos_ids_shown) : r.kos_ids_shown;
        } catch {
          kosIds = [];
        }
      }

      return {
        id: r.id,
        user_id: r.user_id,
        session_id: r.session_id,
        user_message: maskPersonalData(r.user_message),
        bot_response: maskPersonalData(r.bot_response),
        kos_ids_shown: Array.isArray(kosIds) ? kosIds : [],
        created_at: r.created_at,
        user: {
          id: r.user_id,
          name: r.user_name || 'Anonim',
          email: r.user_email ? maskPersonalData(r.user_email) : null,
          phone: r.user_phone ? maskPersonalData(r.user_phone) : null,
          role: r.user_role,
        },
      };
    });

    return {
      data,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  /**
   * Find the latest non-empty session_id for a user
   */
  async getLatestSessionId(userId) {
    const [rows] = await db.execute(
      `SELECT session_id
       FROM chatbot_logs
       WHERE user_id = ? AND session_id IS NOT NULL AND session_id <> ''
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [userId]
    );
    return rows[0]?.session_id || null;
  },

  /**
   * Hydrate kos card data for an array of kos IDs (used when restoring logged-in chat history)
   */
  async getKosCardsByIds(kosIds = []) {
    const uniqueIds = [...new Set(
      (Array.isArray(kosIds) ? kosIds : [])
        .map((id) => parseInt(id, 10))
        .filter((id) => Number.isInteger(id) && id > 0)
    )];

    if (uniqueIds.length === 0) return new Map();

    const placeholders = uniqueIds.map(() => '?').join(', ');

    const [rows] = await db.execute(
      `SELECT
        k.id, k.name, k.type, k.address, k.district,
        COALESCE(MIN(r.price), 0) AS min_price,
        COUNT(DISTINCT r.id) AS total_rooms,
        COUNT(DISTINCT CASE WHEN r.is_available = 1 THEN r.id END) AS available_rooms,
        COALESCE(AVG(rv.rating), 0) AS avg_rating,
        COUNT(DISTINCT rv.id) AS total_reviews
       FROM kos k
       LEFT JOIN rooms r ON k.id = r.kos_id
       LEFT JOIN reviews rv ON k.id = rv.kos_id AND rv.is_moderated = 0
       WHERE k.id IN (${placeholders}) AND k.status = 'active' AND k.is_approved = 1
       GROUP BY k.id`,
      uniqueIds
    );

    if (rows.length === 0) return new Map();

    const foundIds = rows.map((r) => r.id);
    const foundPlaceholders = foundIds.map(() => '?').join(', ');

    const [[photoRows], [facRows]] = await Promise.all([
      db.execute(
        `SELECT id, kos_id, room_id, photo_url, sort_order
         FROM kos_photos
         WHERE kos_id IN (${foundPlaceholders})
         ORDER BY sort_order ASC, id ASC`,
        foundIds
      ),
      db.execute(
        `SELECT kf.kos_id, f.id, f.name
         FROM facilities f
         JOIN kos_facilities kf ON f.id = kf.facility_id
         WHERE kf.kos_id IN (${foundPlaceholders})
         ORDER BY f.name ASC`,
        foundIds
      ),
    ]);

    const photosByKos = {};
    for (const p of photoRows) {
      if (!photosByKos[p.kos_id]) photosByKos[p.kos_id] = [];
      photosByKos[p.kos_id].push(p);
    }

    const facilitiesByKos = {};
    for (const f of facRows) {
      if (!facilitiesByKos[f.kos_id]) facilitiesByKos[f.kos_id] = [];
      facilitiesByKos[f.kos_id].push({ id: f.id, name: f.name });
    }

    const cardMap = new Map();
    for (const k of rows) {
      const photos = photosByKos[k.id] || [];
      const facilities = facilitiesByKos[k.id] || [];
      cardMap.set(Number(k.id), {
        id: k.id,
        name: k.name,
        type: k.type,
        address: k.address,
        district: k.district,
        min_price: Number(k.min_price || 0),
        available_rooms: parseInt(k.available_rooms, 10) || 0,
        total_rooms: parseInt(k.total_rooms, 10) || 0,
        avg_rating: Number(parseFloat(k.avg_rating || 0).toFixed(1)),
        total_reviews: parseInt(k.total_reviews, 10) || 0,
        facilities,
        photos,
        thumbnail: photos[0]?.photo_url || null,
        detail_url: `/kos/${k.id}`,
        distance_meters: null,
      });
    }

    return cardMap;
  },

  /**
   * Fetch privacy-safe user activity data for logged-in chatbot personalization
   * (no email, phone, or credentials are selected)
   */
  async getUserPersonalizationData(userId) {
    if (!userId) return null;

    const [userRows] = await db.execute(
      `SELECT id, name, role, is_approved, is_verified
       FROM users
       WHERE id = ? AND deleted_at IS NULL
       LIMIT 1`,
      [userId]
    );

    const user = userRows[0];
    if (!user) return null;

    const isApproved = Boolean(user.is_approved);
    const partnerPending = user.role === 'pemilik' && !isApproved;
    const effectiveRole = partnerPending ? 'pencari' : user.role;

    const [
      [bookingRows],
      [bookedFacRows],
      [invoiceRows],
      [reviewRows],
      [recentLogRows],
      [ownedKosRows],
    ] = await Promise.all([
      db.execute(
        `SELECT b.id, b.status, b.check_in_date, b.check_out_date,
                r.room_number, r.price, r.pay_period,
                k.id AS kos_id, k.name AS kos_name, k.district, k.type AS kos_type, k.address
         FROM bookings b
         JOIN rooms r ON b.room_id = r.id
         JOIN kos k ON r.kos_id = k.id
         WHERE b.tenant_id = ?
         ORDER BY FIELD(b.status, 'active', 'accepted', 'pending', 'completed', 'rejected', 'cancelled'), b.updated_at DESC
         LIMIT 5`,
        [userId]
      ),
      db.execute(
        `SELECT DISTINCT f.name
         FROM bookings b
         JOIN rooms r ON b.room_id = r.id
         JOIN kos_facilities kf ON r.kos_id = kf.kos_id
         JOIN facilities f ON kf.facility_id = f.id
         WHERE b.tenant_id = ? AND b.status IN ('active', 'accepted', 'completed')
         LIMIT 8`,
        [userId]
      ),
      db.execute(
        `SELECT
           COUNT(*) AS unpaid_count,
           COALESCE(SUM(CASE WHEN i.status = 'overdue' THEN 1 ELSE 0 END), 0) AS overdue_count,
           MIN(i.due_date) AS next_due_date,
           COALESCE(SUM(i.amount), 0) AS total_unpaid_amount
         FROM invoices i
         JOIN bookings b ON i.booking_id = b.id
         WHERE b.tenant_id = ? AND i.status IN ('unpaid', 'overdue')`,
        [userId]
      ),
      db.execute(
        `SELECT rv.kos_id, rv.rating, k.name AS kos_name, k.type AS kos_type, k.district
         FROM reviews rv
         JOIN kos k ON rv.kos_id = k.id
         WHERE rv.user_id = ? AND rv.is_moderated = 0
         ORDER BY rv.created_at DESC
         LIMIT 5`,
        [userId]
      ),
      db.execute(
        `SELECT user_message, kos_ids_shown, created_at
         FROM chatbot_logs
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC
         LIMIT 10`,
        [userId]
      ),
      effectiveRole === 'pemilik'
        ? db.execute(
            `SELECT k.id, k.name, k.type, k.district, k.status, k.is_approved,
                    COUNT(DISTINCT r.id) AS total_rooms,
                    COUNT(DISTINCT CASE WHEN r.is_available = 1 THEN r.id END) AS available_rooms
             FROM kos k
             LEFT JOIN rooms r ON k.id = r.kos_id
             WHERE k.owner_id = ?
             GROUP BY k.id
             ORDER BY k.created_at DESC
             LIMIT 5`,
            [userId]
          )
        : Promise.resolve([[]]),
    ]);

    const recentLogs = recentLogRows.map((r) => {
      let kosIds = [];
      if (r.kos_ids_shown) {
        try {
          kosIds = typeof r.kos_ids_shown === 'string' ? JSON.parse(r.kos_ids_shown) : r.kos_ids_shown;
        } catch {
          kosIds = [];
        }
      }
      return {
        user_message: r.user_message,
        kos_ids_shown: Array.isArray(kosIds) ? kosIds : [],
        created_at: r.created_at,
      };
    });

    const invRow = invoiceRows[0] || {};

    return {
      user: {
        id: user.id,
        name: user.name || null,
        role: effectiveRole,
        db_role: user.role,
        is_approved: isApproved,
        is_verified: Boolean(user.is_verified),
      },
      bookings: bookingRows.map((b) => ({
        id: b.id,
        status: b.status,
        check_in_date: b.check_in_date,
        check_out_date: b.check_out_date,
        room_number: b.room_number,
        price: Number(b.price || 0),
        pay_period: b.pay_period,
        kos_id: b.kos_id,
        kos_name: b.kos_name,
        kos_type: b.kos_type,
        district: b.district,
        address: b.address,
      })),
      booked_facilities: bookedFacRows.map((f) => f.name),
      unpaid_invoices: {
        unpaid_count: parseInt(invRow.unpaid_count, 10) || 0,
        overdue_count: parseInt(invRow.overdue_count, 10) || 0,
        next_due_date: invRow.next_due_date || null,
        total_unpaid_amount: Number(invRow.total_unpaid_amount || 0),
      },
      reviews: reviewRows.map((rv) => ({
        kos_id: rv.kos_id,
        rating: parseInt(rv.rating, 10) || 0,
        kos_name: rv.kos_name,
        kos_type: rv.kos_type,
        district: rv.district,
      })),
      recent_logs: recentLogs,
      owned_kos: ownedKosRows.map((k) => ({
        id: k.id,
        name: k.name,
        type: k.type,
        district: k.district,
        status: k.status,
        is_approved: Boolean(k.is_approved),
        total_rooms: parseInt(k.total_rooms, 10) || 0,
        available_rooms: parseInt(k.available_rooms, 10) || 0,
      })),
    };
  },

  /**
   * Delete log entry by id
   */
  async deleteLog(id) {
    const [res] = await db.execute('DELETE FROM chatbot_logs WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },
};

module.exports = ChatbotModel;
