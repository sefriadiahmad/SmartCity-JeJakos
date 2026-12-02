const db = require('../config/db');

function parseFeatures(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  try {
    return JSON.parse(val);
  } catch {
    return [];
  }
}

function toIsoDate(val) {
  if (!val) return null;
  if (typeof val === 'string') return val.slice(0, 10);
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(val);
}

const MitraModel = {
  async getOrCreateProfile(userId) {
    const [rows] = await db.execute(
      `SELECT pp.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone,
              u.is_approved, u.is_verified
       FROM users u
       LEFT JOIN partner_profiles pp ON pp.user_id = u.id
       WHERE u.id = ?
       LIMIT 1`,
      [userId]
    );
    const userRow = rows[0];
    if (!userRow) return null;

    if (!userRow.id) {
      const initialStatus = userRow.is_approved ? 'approved' : 'pending';
      await db.execute(
        `INSERT INTO partner_profiles (user_id, business_name, business_phone, verification_status)
         VALUES (?, ?, ?, ?)`,
        [userId, userRow.user_name || null, userRow.user_phone || null, initialStatus]
      );
      return this.getOrCreateProfile(userId);
    }

    const [docs] = await db.execute(
      'SELECT * FROM verification_documents WHERE partner_id = ? ORDER BY created_at DESC',
      [userRow.id]
    );

    const syncedStatus = userRow.is_approved ? 'approved' : userRow.verification_status;

    return {
      ...userRow,
      verification_status: syncedStatus,
      is_approved: Boolean(userRow.is_approved),
      is_verified: Boolean(userRow.is_verified),
      notify_email: Boolean(userRow.notify_email),
      notify_inapp: Boolean(userRow.notify_inapp),
      documents: docs,
    };
  },

  async updateProfile(userId, fields) {
    const profile = await this.getOrCreateProfile(userId);
    if (!profile) return null;

    const allowed = [
      'business_name',
      'business_phone',
      'business_address',
      'bank_name',
      'bank_account_number',
      'bank_account_name',
      'notify_email',
      'notify_inapp',
      'reminder_days_before',
    ];

    const updates = [];
    const params = [];
    for (const key of allowed) {
      if (fields[key] !== undefined) {
        updates.push(`${key} = ?`);
        if (key === 'notify_email' || key === 'notify_inapp') {
          params.push(fields[key] ? 1 : 0);
        } else if (key === 'reminder_days_before') {
          params.push(Math.max(1, Math.min(30, parseInt(fields[key], 10) || 3)));
        } else {
          params.push(fields[key] === '' ? null : fields[key]);
        }
      }
    }

    if (updates.length > 0) {
      params.push(userId);
      await db.execute(`UPDATE partner_profiles SET ${updates.join(', ')} WHERE user_id = ?`, params);
    }

    return this.getOrCreateProfile(userId);
  },

  async addDocument(userId, { doc_type, doc_label, file_url }) {
    const profile = await this.getOrCreateProfile(userId);
    if (!profile) return null;

    const [res] = await db.execute(
      `INSERT INTO verification_documents (partner_id, doc_type, doc_label, file_url, status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [profile.id, doc_type || 'ktp', doc_label || null, file_url]
    );
    const [rows] = await db.execute('SELECT * FROM verification_documents WHERE id = ?', [res.insertId]);
    return rows[0];
  },

  async deleteDocument(userId, docId) {
    const profile = await this.getOrCreateProfile(userId);
    if (!profile) return false;
    const [res] = await db.execute(
      'DELETE FROM verification_documents WHERE id = ? AND partner_id = ?',
      [docId, profile.id]
    );
    return res.affectedRows > 0;
  },

  async resubmitVerification(userId) {
    const profile = await this.getOrCreateProfile(userId);
    if (!profile) return null;

    await db.execute(
      `UPDATE partner_profiles SET verification_status = 'pending', rejection_reason = NULL WHERE user_id = ?`,
      [userId]
    );
    return this.getOrCreateProfile(userId);
  },

  async getOnboardingChecklist(userId) {
    const profile = await this.getOrCreateProfile(userId);
    const [[{ kosCount }]] = await db.execute('SELECT COUNT(*) AS kosCount FROM kos WHERE owner_id = ?', [userId]);
    const [[{ roomCount }]] = await db.execute(
      'SELECT COUNT(*) AS roomCount FROM rooms r JOIN kos k ON r.kos_id = k.id WHERE k.owner_id = ?',
      [userId]
    );
    const [photoCounts] = await db.execute(
      `SELECT k.id, COUNT(kp.id) AS photo_count
       FROM kos k LEFT JOIN kos_photos kp ON kp.kos_id = k.id
       WHERE k.owner_id = ?
       GROUP BY k.id`,
      [userId]
    );

    const hasEnoughPhotos = photoCounts.some((row) => Number(row.photo_count) >= 3);
    const profileDone = Boolean(
      profile?.business_name &&
      profile?.business_phone &&
      profile?.business_address &&
      ((profile?.documents?.length || 0) > 0 || profile?.is_approved)
    );

    const steps = [
      {
        id: 'profile',
        title: 'Lengkapi profil usaha & dokumen verifikasi',
        done: profileDone,
        link: '/mitra/verifikasi',
      },
      {
        id: 'kos',
        title: 'Daftarkan properti kos pertama',
        done: Number(kosCount) > 0,
        link: '/dashboard',
      },
      {
        id: 'room',
        title: 'Tambahkan minimal 1 unit kamar',
        done: Number(roomCount) > 0,
        link: '/dashboard',
      },
      {
        id: 'photos',
        title: 'Unggah minimal 3 foto kos agar listing siap tayang',
        done: hasEnoughPhotos,
        link: '/dashboard',
      },
    ];

    const completedCount = steps.filter((s) => s.done).length;
    return {
      steps,
      completedCount,
      totalSteps: steps.length,
      isComplete: completedCount === steps.length,
    };
  },

  async getPlans() {
    const [rows] = await db.execute('SELECT * FROM plans WHERE is_active = 1 ORDER BY price ASC, id ASC');
    return rows.map((r) => ({
      ...r,
      price: parseFloat(r.price),
      features: parseFeatures(r.features),
      is_active: Boolean(r.is_active),
    }));
  },

  async getOrInitSubscription(userId) {
    const [rows] = await db.execute(
      `SELECT s.*, p.slug AS plan_slug, p.name AS plan_name, p.description AS plan_description,
              p.price AS plan_price, p.period AS plan_period, p.max_properties, p.max_rooms, p.features
       FROM subscriptions s
       JOIN plans p ON s.plan_id = p.id
       WHERE s.partner_id = ?
       ORDER BY s.id DESC
       LIMIT 1`,
      [userId]
    );

    let sub = rows[0];
    if (!sub) {
      const [trialPlans] = await db.execute("SELECT * FROM plans WHERE slug = 'trial' LIMIT 1");
      const trialPlan = trialPlans[0];
      if (!trialPlan) return null;

      const today = new Date();
      const due = new Date(today);
      due.setDate(due.getDate() + (trialPlan.trial_days || 14));
      const grace = new Date(due);
      grace.setDate(grace.getDate() + 7);

      await db.execute(
        `INSERT INTO subscriptions (partner_id, plan_id, status, started_at, due_date, grace_until)
         VALUES (?, ?, 'trial', ?, ?, ?)`,
        [userId, trialPlan.id, toIsoDate(today), toIsoDate(due), toIsoDate(grace)]
      );
      return this.getOrInitSubscription(userId);
    }

    // State machine transition check per PRD §9.5
    const now = new Date();
    const todayStr = toIsoDate(now);
    const dueStr = toIsoDate(sub.due_date);
    const graceStr = toIsoDate(sub.grace_until);

    let computedStatus = sub.status;
    if (sub.status !== 'inactive') {
      if (graceStr && todayStr > graceStr) {
        computedStatus = 'inactive';
      } else if (dueStr && todayStr > dueStr) {
        computedStatus = 'grace';
      } else if (dueStr && todayStr === dueStr && sub.status === 'active') {
        computedStatus = 'due';
      }
      if (computedStatus !== sub.status) {
        await db.execute('UPDATE subscriptions SET status = ? WHERE id = ?', [computedStatus, sub.id]);
        sub.status = computedStatus;
      }
    }

    const dueDateObj = new Date(`${dueStr}T23:59:59`);
    const daysRemaining = Math.ceil((dueDateObj - now) / (1000 * 60 * 60 * 24));

    return {
      ...sub,
      started_at: toIsoDate(sub.started_at),
      due_date: dueStr,
      grace_until: graceStr,
      plan_price: parseFloat(sub.plan_price),
      features: parseFeatures(sub.features),
      days_remaining: daysRemaining,
    };
  },

  async checkoutSubscription(userId, { plan_slug, payment_method = 'qris' }) {
    const [planRows] = await db.execute('SELECT * FROM plans WHERE slug = ? AND is_active = 1 LIMIT 1', [plan_slug]);
    const plan = planRows[0];
    if (!plan) {
      throw Object.assign(new Error('Paket langganan tidak ditemukan'), { status: 404 });
    }
    if (plan.slug === 'trial') {
      throw Object.assign(new Error('Paket uji coba hanya berlaku saat pendaftaran awal'), { status: 400 });
    }

    const currentSub = await this.getOrInitSubscription(userId);
    const today = new Date();
    const nextDue = new Date(today);
    if (plan.period === 'yearly') {
      nextDue.setFullYear(nextDue.getFullYear() + 1);
    } else {
      nextDue.setMonth(nextDue.getMonth() + 1);
    }
    const nextGrace = new Date(nextDue);
    nextGrace.setDate(nextGrace.getDate() + 7);

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      let subscriptionId = currentSub?.id;
      if (subscriptionId) {
        await conn.execute(
          `UPDATE subscriptions
           SET plan_id = ?, status = 'active', started_at = ?, due_date = ?, grace_until = ?
           WHERE id = ?`,
          [plan.id, toIsoDate(today), toIsoDate(nextDue), toIsoDate(nextGrace), subscriptionId]
        );
      } else {
        const [ins] = await conn.execute(
          `INSERT INTO subscriptions (partner_id, plan_id, status, started_at, due_date, grace_until)
           VALUES (?, ?, 'active', ?, ?, ?)`,
          [userId, plan.id, toIsoDate(today), toIsoDate(nextDue), toIsoDate(nextGrace)]
        );
        subscriptionId = ins.insertId;
      }

      const ref = `SUB-TEST-${payment_method.toUpperCase()}-${Date.now()}`;
      const [invIns] = await conn.execute(
        `INSERT INTO subscription_invoices (subscription_id, partner_id, plan_id, amount, status, payment_method, payment_ref, paid_at)
         VALUES (?, ?, ?, ?, 'paid', ?, ?, NOW())`,
        [subscriptionId, userId, plan.id, parseFloat(plan.price), payment_method, ref]
      );

      await conn.execute(
        `INSERT INTO notifications (user_id, type, title, message, link)
         VALUES (?, 'subscription', ?, ?, '/mitra/langganan')`,
        [
          userId,
          `Paket ${plan.name} Aktif`,
          `Pembayaran mode uji sebesar Rp ${Number(plan.price).toLocaleString('id-ID')} berhasil. Berlaku sampai ${toIsoDate(nextDue)}.`,
        ]
      );

      await conn.commit();
      return {
        subscription: await this.getOrInitSubscription(userId),
        invoice_id: invIns.insertId,
        payment_ref: ref,
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async getSubscriptionInvoices(userId) {
    const [rows] = await db.execute(
      `SELECT si.*, p.name AS plan_name, p.slug AS plan_slug
       FROM subscription_invoices si
       JOIN plans p ON si.plan_id = p.id
       WHERE si.partner_id = ?
       ORDER BY si.created_at DESC`,
      [userId]
    );
    return rows.map((r) => ({ ...r, amount: parseFloat(r.amount) }));
  },

  async getMitraReviews(userId, { kos_id = null, rating = null, replied = null } = {}) {
    const where = ['k.owner_id = ?'];
    const params = [userId];

    if (kos_id) {
      where.push('rv.kos_id = ?');
      params.push(parseInt(kos_id, 10));
    }
    if (rating) {
      where.push('rv.rating = ?');
      params.push(parseInt(rating, 10));
    }
    if (replied === 'true') {
      where.push('rv.owner_reply IS NOT NULL');
    } else if (replied === 'false') {
      where.push('rv.owner_reply IS NULL');
    }

    const [rows] = await db.execute(
      `SELECT rv.*, u.name AS user_name, u.photo_url AS user_photo,
              k.name AS kos_name, r.room_number,
              (SELECT COUNT(*) FROM moderation_reports mr WHERE mr.target_type = 'review' AND mr.target_id = rv.id AND mr.reporter_id = ?) AS reported_by_me
       FROM reviews rv
       JOIN kos k ON rv.kos_id = k.id
       JOIN users u ON rv.user_id = u.id
       LEFT JOIN bookings b ON rv.booking_id = b.id
       LEFT JOIN rooms r ON b.room_id = r.id
       WHERE ${where.join(' AND ')}
       ORDER BY rv.created_at DESC`,
      [userId, ...params]
    );

    const [[summary]] = await db.execute(
      `SELECT COUNT(*) AS total_reviews,
              COALESCE(ROUND(AVG(rv.rating), 2), 0) AS avg_rating,
              COALESCE(ROUND(AVG(COALESCE(rv.rating_cleanliness, rv.rating)), 2), 0) AS avg_cleanliness,
              COALESCE(ROUND(AVG(COALESCE(rv.rating_security, rv.rating)), 2), 0) AS avg_security,
              COALESCE(ROUND(AVG(COALESCE(rv.rating_facilities, rv.rating)), 2), 0) AS avg_facilities,
              COALESCE(ROUND(AVG(COALESCE(rv.rating_responsiveness, rv.rating)), 2), 0) AS avg_responsiveness,
              SUM(CASE WHEN rv.owner_reply IS NULL THEN 1 ELSE 0 END) AS unreplied_count
       FROM reviews rv
       JOIN kos k ON rv.kos_id = k.id
       WHERE k.owner_id = ? AND rv.is_moderated = 0`,
      [userId]
    );

    return {
      reviews: rows.map((r) => ({
        ...r,
        rating: Number(r.rating),
        is_moderated: Boolean(r.is_moderated),
        reported_by_me: Number(r.reported_by_me) > 0,
      })),
      summary: {
        total_reviews: Number(summary?.total_reviews || 0),
        avg_rating: Number(summary?.avg_rating || 0),
        avg_cleanliness: Number(summary?.avg_cleanliness || 0),
        avg_security: Number(summary?.avg_security || 0),
        avg_facilities: Number(summary?.avg_facilities || 0),
        avg_responsiveness: Number(summary?.avg_responsiveness || 0),
        unreplied_count: Number(summary?.unreplied_count || 0),
      },
    };
  },

  async replyReview(reviewId, userId, replyText) {
    const [rows] = await db.execute(
      `SELECT rv.id, k.owner_id
       FROM reviews rv
       JOIN kos k ON rv.kos_id = k.id
       WHERE rv.id = ? LIMIT 1`,
      [reviewId]
    );
    const rv = rows[0];
    if (!rv) {
      throw Object.assign(new Error('Ulasan tidak ditemukan'), { status: 404 });
    }
    if (rv.owner_id !== userId) {
      throw Object.assign(new Error('Akses ditolak. Anda bukan pemilik kos ini'), { status: 403 });
    }

    await db.execute(
      'UPDATE reviews SET owner_reply = ?, owner_reply_at = NOW() WHERE id = ?',
      [replyText.trim(), reviewId]
    );

    const [updated] = await db.execute('SELECT * FROM reviews WHERE id = ?', [reviewId]);
    return updated[0];
  },

  async reportReview(reviewId, userId, { reason, description }) {
    const [rows] = await db.execute(
      `SELECT rv.id, k.owner_id
       FROM reviews rv
       JOIN kos k ON rv.kos_id = k.id
       WHERE rv.id = ? LIMIT 1`,
      [reviewId]
    );
    const rv = rows[0];
    if (!rv) {
      throw Object.assign(new Error('Ulasan tidak ditemukan'), { status: 404 });
    }
    if (rv.owner_id !== userId) {
      throw Object.assign(new Error('Akses ditolak. Hanya pemilik kos terkait yang dapat melaporkan ulasan ini'), { status: 403 });
    }

    const [existing] = await db.execute(
      `SELECT id FROM moderation_reports WHERE target_type = 'review' AND target_id = ? AND reporter_id = ? AND status = 'pending' LIMIT 1`,
      [reviewId, userId]
    );
    if (existing.length > 0) {
      throw Object.assign(new Error('Ulasan ini sudah Anda laporkan dan sedang ditinjau admin'), { status: 400 });
    }

    const [ins] = await db.execute(
      `INSERT INTO moderation_reports (target_type, target_id, reporter_id, reason, description)
       VALUES ('review', ?, ?, ?, ?)`,
      [reviewId, userId, reason, description || null]
    );
    return ins.insertId;
  },

  async getNotifications(userId, limit = 20) {
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 20));
    const [rows] = await db.execute(
      `SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
      [userId, limitNum]
    );
    const [[{ unread_count }]] = await db.execute(
      'SELECT COUNT(*) AS unread_count FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    );
    return {
      notifications: rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) })),
      unread_count: Number(unread_count || 0),
    };
  },

  async markNotificationsRead(userId, ids = null) {
    if (Array.isArray(ids) && ids.length > 0) {
      const placeholders = ids.map(() => '?').join(', ');
      await db.execute(
        `UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id IN (${placeholders})`,
        [userId, ...ids]
      );
    } else {
      await db.execute('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
    }
    return true;
  },

  async getOverview(userId) {
    const profile = await this.getOrCreateProfile(userId);
    const onboarding = await this.getOnboardingChecklist(userId);
    const subscription = await this.getOrInitSubscription(userId);

    const [[{ openComplaints }]] = await db.execute(
      `SELECT COUNT(*) AS openComplaints
       FROM complaints c
       JOIN bookings b ON c.booking_id = b.id
       JOIN rooms r ON b.room_id = r.id
       JOIN kos k ON r.kos_id = k.id
       WHERE k.owner_id = ? AND c.status IN ('open', 'in_progress')`,
      [userId]
    );

    const [[{ unrepliedReviews }]] = await db.execute(
      `SELECT COUNT(*) AS unrepliedReviews
       FROM reviews rv
       JOIN kos k ON rv.kos_id = k.id
       WHERE k.owner_id = ? AND rv.is_moderated = 0 AND rv.owner_reply IS NULL`,
      [userId]
    );

    const [[{ unreadNotifications }]] = await db.execute(
      'SELECT COUNT(*) AS unreadNotifications FROM notifications WHERE user_id = ? AND is_read = 0',
      [userId]
    );

    return {
      profile,
      onboarding,
      subscription,
      openComplaints: Number(openComplaints || 0),
      unrepliedReviews: Number(unrepliedReviews || 0),
      unreadNotifications: Number(unreadNotifications || 0),
    };
  },

  async getExportData(userId) {
    const [tenants] = await db.execute(
      `SELECT b.id AS booking_id, b.source, b.status, b.check_in_date, b.check_out_date,
              COALESCE(u.name, b.manual_tenant_name) AS tenant_name,
              COALESCE(u.phone, b.manual_tenant_phone) AS tenant_phone,
              u.email AS tenant_email,
              k.name AS kos_name, r.room_number, r.price, r.pay_period
       FROM bookings b
       JOIN rooms r ON b.room_id = r.id
       JOIN kos k ON r.kos_id = k.id
       LEFT JOIN users u ON b.tenant_id = u.id
       WHERE k.owner_id = ?
       ORDER BY b.created_at DESC`,
      [userId]
    );

    const [invoices] = await db.execute(
      `SELECT i.id AS invoice_id, i.invoice_type, i.description, i.amount, i.paid_amount,
              i.due_date, i.status, i.payment_method, i.payment_ref, i.paid_at,
              COALESCE(u.name, b.manual_tenant_name) AS tenant_name,
              k.name AS kos_name, r.room_number
       FROM invoices i
       JOIN bookings b ON i.booking_id = b.id
       JOIN rooms r ON b.room_id = r.id
       JOIN kos k ON r.kos_id = k.id
       LEFT JOIN users u ON b.tenant_id = u.id
       WHERE k.owner_id = ?
       ORDER BY i.created_at DESC`,
      [userId]
    );

    return {
      tenants: tenants.map((t) => ({
        ...t,
        check_in_date: toIsoDate(t.check_in_date),
        check_out_date: toIsoDate(t.check_out_date),
        price: parseFloat(t.price),
      })),
      invoices: invoices.map((inv) => ({
        ...inv,
        due_date: toIsoDate(inv.due_date),
        amount: parseFloat(inv.amount),
        paid_amount: parseFloat(inv.paid_amount || 0),
      })),
    };
  },
};

module.exports = MitraModel;
