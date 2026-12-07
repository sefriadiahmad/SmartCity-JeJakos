const db = require('../config/db');
const fs = require('fs');
const path = require('path');

const KosModel = {
  async create({
    owner_id,
    name,
    address,
    latitude,
    longitude,
    district = null,
    type,
    description = null,
    is_approved = false,
    status = 'active',
    facility_ids = [],
  }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const pointWkt = `POINT(${parseFloat(latitude)} ${parseFloat(longitude)})`;
      const approvalStatus = is_approved ? 'approved' : 'pending';
      const [res] = await conn.execute(
        `INSERT INTO kos (owner_id, name, address, location, district, type, description, is_approved, approval_status, status)
         VALUES (?, ?, ?, ST_GeomFromText(?, 4326), ?, ?, ?, ?, ?, ?)`,
        [
          owner_id,
          name,
          address,
          pointWkt,
          district,
          type,
          description,
          is_approved ? 1 : 0,
          approvalStatus,
          status,
        ]
      );
      const kosId = res.insertId;

      if (Array.isArray(facility_ids) && facility_ids.length > 0) {
        const uniqueIds = [...new Set(facility_ids.map((id) => parseInt(id, 10)).filter(Boolean))];
        if (uniqueIds.length > 0) {
          const values = [];
          const placeholders = uniqueIds.map((facId) => {
            values.push(kosId, facId);
            return '(?, ?)';
          }).join(', ');
          await conn.execute(
            `INSERT INTO kos_facilities (kos_id, facility_id) VALUES ${placeholders}`,
            values
          );
        }
      }

      await conn.commit();
      return kosId;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async findById(id) {
    const [rows] = await db.execute(
      `SELECT 
        k.id, k.owner_id, k.name, k.address,
        ST_Latitude(k.location) AS latitude,
        ST_Longitude(k.location) AS longitude,
        k.district, k.type, k.description,
        k.is_approved, k.approval_status, k.status,
        k.created_at, k.updated_at,
        u.name AS owner_name, u.phone AS owner_phone, u.photo_url AS owner_photo,
        u.deleted_at AS owner_deleted_at
      FROM kos k
      JOIN users u ON k.owner_id = u.id
      WHERE k.id = ?
      LIMIT 1`,
      [id]
    );

    if (!rows || rows.length === 0) return null;
    const kos = rows[0];

    // Facilities
    const [facilities] = await db.execute(
      `SELECT f.id, f.name
       FROM facilities f
       JOIN kos_facilities kf ON f.id = kf.facility_id
       WHERE kf.kos_id = ?
       ORDER BY f.name ASC`,
      [id]
    );

    // Photos
    const [photos] = await db.execute(
      `SELECT id, kos_id, room_id, photo_url, sort_order, created_at
       FROM kos_photos
       WHERE kos_id = ?
       ORDER BY sort_order ASC, id ASC`,
      [id]
    );

    // Rooms
    const [rooms] = await db.execute(
      `SELECT id, kos_id, room_number, price, pay_period, description, is_available, created_at, updated_at
       FROM rooms
       WHERE kos_id = ?
       ORDER BY room_number ASC, id ASC`,
      [id]
    );

    // Rating summary
    const [ratingSummary] = await db.execute(
      `SELECT 
        COALESCE(AVG(r.rating), 0) AS avg_rating,
        COUNT(r.id) AS total_reviews
       FROM reviews r
       WHERE r.kos_id = ? AND r.is_moderated = FALSE`,
      [id]
    );

    // Recent reviews
    const [reviews] = await db.execute(
      `SELECT 
        r.id, r.user_id, r.rating, r.content, r.created_at,
        u.name AS user_name, u.photo_url AS user_photo
       FROM reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.kos_id = ? AND r.is_moderated = FALSE
       ORDER BY r.created_at DESC
       LIMIT 10`,
      [id]
    );

    const avgRating = parseFloat(ratingSummary[0]?.avg_rating || 0);
    const totalReviews = parseInt(ratingSummary[0]?.total_reviews || 0, 10);

    return {
      ...kos,
      latitude: parseFloat(kos.latitude),
      longitude: parseFloat(kos.longitude),
      is_approved: Boolean(kos.is_approved),
      approval_status: kos.approval_status || (kos.is_approved ? 'approved' : 'pending'),
      owner_is_deleted: Boolean(kos.owner_deleted_at),
      facilities,
      photos,
      primary_photo: photos[0]?.photo_url || null,
      rooms: rooms.map((r) => ({
        ...r,
        price: parseFloat(r.price),
        is_available: Boolean(r.is_available),
      })),
      avg_rating: Number(avgRating.toFixed(1)),
      total_reviews: totalReviews,
      reviews,
    };
  },

  async findAll({
    page = 1,
    limit = 10,
    search = null,
    district = null,
    type = null,
    owner_id = null,
    status = null,
    is_approved = null,
    approval_status = null,
    include_deleted_owners = false,
    facility_ids = [],
    min_price = null,
    max_price = null,
    pay_period = null,
    lat = null,
    lng = null,
    radius = null,
    sort = null,
  } = {}) {
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const whereConditions = [];
    const params = [];

    if (!include_deleted_owners) {
      whereConditions.push('u.deleted_at IS NULL');
    }

    if (search) {
      whereConditions.push(
        '(k.name LIKE ? OR k.address LIKE ? OR k.district LIKE ? OR k.description LIKE ? OR u.name LIKE ?)'
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    if (district) {
      whereConditions.push('k.district = ?');
      params.push(district);
    }

    if (type) {
      whereConditions.push('k.type = ?');
      params.push(type);
    }

    if (owner_id !== null && owner_id !== undefined) {
      whereConditions.push('k.owner_id = ?');
      params.push(owner_id);
    }

    if (status) {
      whereConditions.push('k.status = ?');
      params.push(status);
    }

    if (is_approved !== null && is_approved !== undefined) {
      whereConditions.push('k.is_approved = ?');
      params.push(is_approved ? 1 : 0);
    }

    if (approval_status && ['pending', 'approved', 'rejected'].includes(approval_status)) {
      whereConditions.push('k.approval_status = ?');
      params.push(approval_status);
    }

    if (Array.isArray(facility_ids) && facility_ids.length > 0) {
      const validFacIds = facility_ids.map((id) => parseInt(id, 10)).filter(Boolean);
      if (validFacIds.length > 0) {
        whereConditions.push(
          `k.id IN (
            SELECT kf.kos_id
            FROM kos_facilities kf
            WHERE kf.facility_id IN (${validFacIds.map(() => '?').join(', ')})
            GROUP BY kf.kos_id
            HAVING COUNT(DISTINCT kf.facility_id) = ?
          )`
        );
        params.push(...validFacIds, validFacIds.length);
      }
    }

    // Room price & pay_period filter
    const roomConditions = [];
    const roomParams = [];
    if (min_price !== null && min_price !== undefined) {
      roomConditions.push('r_sub.price >= ?');
      roomParams.push(parseFloat(min_price));
    }
    if (max_price !== null && max_price !== undefined) {
      roomConditions.push('r_sub.price <= ?');
      roomParams.push(parseFloat(max_price));
    }
    if (pay_period) {
      roomConditions.push('r_sub.pay_period = ?');
      roomParams.push(pay_period);
    }
    if (roomConditions.length > 0) {
      whereConditions.push(
        `k.id IN (
          SELECT r_sub.kos_id
          FROM rooms r_sub
          WHERE ${roomConditions.join(' AND ')}
        )`
      );
      params.push(...roomParams);
    }

    // Geospatial distance & radius filter
    const hasGeo = lat !== null && lat !== undefined && lng !== null && lng !== undefined && !isNaN(parseFloat(lat)) && !isNaN(parseFloat(lng));
    const pointWkt = hasGeo ? `POINT(${parseFloat(lat)} ${parseFloat(lng)})` : null;

    if (hasGeo && radius !== null && radius !== undefined && !isNaN(parseFloat(radius))) {
      whereConditions.push('ST_Distance_Sphere(k.location, ST_GeomFromText(?, 4326)) <= ?');
      params.push(pointWkt, parseFloat(radius));
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Count total matches
    const [countRows] = await db.execute(
      `SELECT COUNT(DISTINCT k.id) AS total
       FROM kos k
       JOIN users u ON k.owner_id = u.id
       ${whereClause}`,
      params
    );
    const total = countRows[0]?.total || 0;

    // Sorting
    let orderByClause = 'ORDER BY k.created_at DESC';
    if (sort === 'nearest' || sort === 'distance') {
      if (hasGeo) {
        orderByClause = 'ORDER BY distance_meters ASC';
      }
    } else if (sort === 'price_asc') {
      orderByClause = 'ORDER BY min_price ASC, k.id ASC';
    } else if (sort === 'price_desc') {
      orderByClause = 'ORDER BY min_price DESC, k.id ASC';
    } else if (sort === 'rating_desc') {
      orderByClause = 'ORDER BY avg_rating DESC, total_reviews DESC, k.id ASC';
    } else if (sort === 'newest') {
      orderByClause = 'ORDER BY k.created_at DESC';
    } else if (hasGeo) {
      orderByClause = 'ORDER BY distance_meters ASC';
    }

    const distanceSelect = hasGeo
      ? 'ROUND(ST_Distance_Sphere(k.location, ST_GeomFromText(?, 4326))) AS distance_meters,'
      : '';
    const queryParams = hasGeo
      ? [pointWkt, ...params, limitNum, offset]
      : [...params, limitNum, offset];

    const [rows] = await db.execute(
      `SELECT 
        k.id, k.owner_id, k.name, k.address,
        ST_Latitude(k.location) AS latitude,
        ST_Longitude(k.location) AS longitude,
        ${distanceSelect}
        k.district, k.type, k.description,
        k.is_approved, k.approval_status, k.status,
        k.created_at, k.updated_at,
        u.name AS owner_name, u.phone AS owner_phone, u.deleted_at AS owner_deleted_at,
        COALESCE(MIN(r.price), 0) AS min_price,
        COUNT(DISTINCT r.id) AS total_rooms,
        COUNT(DISTINCT CASE WHEN r.is_available = 1 THEN r.id END) AS available_rooms,
        COALESCE(AVG(rv.rating), 0) AS avg_rating,
        COUNT(DISTINCT rv.id) AS total_reviews
      FROM kos k
      JOIN users u ON k.owner_id = u.id
      LEFT JOIN rooms r ON k.id = r.kos_id
      LEFT JOIN reviews rv ON k.id = rv.kos_id AND rv.is_moderated = 0
      ${whereClause}
      GROUP BY k.id, u.id
      ${orderByClause}
      LIMIT ? OFFSET ?`,
      queryParams
    );

    if (rows.length === 0) {
      return {
        data: [],
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      };
    }

    const kosIds = rows.map((r) => r.id);
    const placeholders = kosIds.map(() => '?').join(', ');

    // Batch photos
    const [photoRows] = await db.execute(
      `SELECT id, kos_id, room_id, photo_url, sort_order
       FROM kos_photos
       WHERE kos_id IN (${placeholders})
       ORDER BY sort_order ASC, id ASC`,
      kosIds
    );

    // Batch facilities
    const [facRows] = await db.execute(
      `SELECT kf.kos_id, f.id, f.name
       FROM facilities f
       JOIN kos_facilities kf ON f.id = kf.facility_id
       WHERE kf.kos_id IN (${placeholders})
       ORDER BY f.name ASC`,
      kosIds
    );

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

    const data = rows.map((k) => {
      const photos = photosByKos[k.id] || [];
      const facilities = facilitiesByKos[k.id] || [];
      const item = {
        ...k,
        latitude: parseFloat(k.latitude),
        longitude: parseFloat(k.longitude),
        is_approved: Boolean(k.is_approved),
        approval_status: k.approval_status || (k.is_approved ? 'approved' : 'pending'),
        owner_is_deleted: Boolean(k.owner_deleted_at),
        min_price: parseFloat(k.min_price),
        avg_rating: Number(parseFloat(k.avg_rating).toFixed(1)),
        total_reviews: parseInt(k.total_reviews, 10),
        total_rooms: parseInt(k.total_rooms, 10),
        available_rooms: parseInt(k.available_rooms, 10),
        photos,
        primary_photo: photos[0]?.photo_url || null,
        facilities,
      };

      if (k.distance_meters !== undefined && k.distance_meters !== null) {
        const dist = parseInt(k.distance_meters, 10);
        item.distance_meters = dist;
        item.distance_km = Number((dist / 1000).toFixed(2));
      }

      return item;
    });

    return {
      data,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  },

  async update(id, fields) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const updates = [];
      const values = [];

      if (fields.name !== undefined) {
        updates.push('name = ?');
        values.push(fields.name);
      }
      if (fields.address !== undefined) {
        updates.push('address = ?');
        values.push(fields.address);
      }
      if (fields.district !== undefined) {
        updates.push('district = ?');
        values.push(fields.district);
      }
      if (fields.type !== undefined) {
        updates.push('type = ?');
        values.push(fields.type);
      }
      if (fields.description !== undefined) {
        updates.push('description = ?');
        values.push(fields.description);
      }
      if (fields.status !== undefined) {
        updates.push('status = ?');
        values.push(fields.status);
      }
      if (fields.is_approved !== undefined) {
        updates.push('is_approved = ?');
        values.push(fields.is_approved ? 1 : 0);
        if (fields.approval_status === undefined) {
          updates.push('approval_status = ?');
          values.push(fields.is_approved ? 'approved' : 'pending');
        }
      }
      if (fields.approval_status !== undefined) {
        updates.push('approval_status = ?');
        values.push(fields.approval_status);
      }
      if (fields.latitude !== undefined && fields.longitude !== undefined) {
        updates.push('location = ST_GeomFromText(?, 4326)');
        values.push(`POINT(${parseFloat(fields.latitude)} ${parseFloat(fields.longitude)})`);
      }

      if (updates.length > 0) {
        values.push(id);
        await conn.execute(
          `UPDATE kos SET ${updates.join(', ')} WHERE id = ?`,
          values
        );
      }

      if (fields.facility_ids !== undefined && Array.isArray(fields.facility_ids)) {
        await conn.execute('DELETE FROM kos_facilities WHERE kos_id = ?', [id]);
        const uniqueIds = [...new Set(fields.facility_ids.map((fid) => parseInt(fid, 10)).filter(Boolean))];
        if (uniqueIds.length > 0) {
          const facValues = [];
          const placeholders = uniqueIds.map((facId) => {
            facValues.push(id, facId);
            return '(?, ?)';
          }).join(', ');
          await conn.execute(
            `INSERT INTO kos_facilities (kos_id, facility_id) VALUES ${placeholders}`,
            facValues
          );
        }
      }

      await conn.commit();
      return true;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },

  async delete(id) {
    // Delete local photo files
    try {
      const [photos] = await db.execute(
        'SELECT photo_url FROM kos_photos WHERE kos_id = ?',
        [id]
      );
      for (const p of photos) {
        if (p.photo_url && p.photo_url.startsWith('/uploads/')) {
          const filePath = path.resolve(__dirname, '../../', p.photo_url.replace(/^\//, ''));
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        }
      }
    } catch {
      // ignore photo cleanup failure
    }

    const [res] = await db.execute('DELETE FROM kos WHERE id = ?', [id]);
    return res.affectedRows > 0;
  },

  // Photos
  async addPhoto(kosId, { photo_url, room_id = null, sort_order = 0 }) {
    const [res] = await db.execute(
      `INSERT INTO kos_photos (kos_id, room_id, photo_url, sort_order)
       VALUES (?, ?, ?, ?)`,
      [kosId, room_id, photo_url, sort_order]
    );
    return {
      id: res.insertId,
      kos_id: kosId,
      room_id,
      photo_url,
      sort_order,
    };
  },

  async addPhotos(kosId, photos) {
    if (!Array.isArray(photos) || photos.length === 0) return [];
    const inserted = [];
    for (const p of photos) {
      const row = await this.addPhoto(kosId, p);
      inserted.push(row);
    }
    return inserted;
  },

  async findPhotoById(photoId) {
    const [rows] = await db.execute(
      'SELECT id, kos_id, room_id, photo_url, sort_order, created_at FROM kos_photos WHERE id = ? LIMIT 1',
      [photoId]
    );
    return rows[0] || null;
  },

  async deletePhoto(photoId) {
    const photo = await this.findPhotoById(photoId);
    if (!photo) return false;

    if (photo.photo_url && photo.photo_url.startsWith('/uploads/')) {
      try {
        const filePath = path.resolve(__dirname, '../../', photo.photo_url.replace(/^\//, ''));
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      } catch {
        // ignore disk file error
      }
    }

    const [res] = await db.execute('DELETE FROM kos_photos WHERE id = ?', [photoId]);
    return res.affectedRows > 0;
  },

  // Facilities
  async findAllFacilities() {
    const [rows] = await db.execute('SELECT id, name FROM facilities ORDER BY id ASC');
    return rows;
  },

  async getAdminSummary() {
    const [[row]] = await db.execute(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN k.approval_status = 'pending' AND u.deleted_at IS NULL THEN 1 ELSE 0 END), 0) AS pending,
        COALESCE(SUM(CASE WHEN k.approval_status = 'approved' AND u.deleted_at IS NULL THEN 1 ELSE 0 END), 0) AS approved,
        COALESCE(SUM(CASE WHEN k.approval_status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected,
        COALESCE(SUM(CASE WHEN u.deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS ownerDeactivated,
        COALESCE(SUM(CASE WHEN k.status = 'active' AND u.deleted_at IS NULL THEN 1 ELSE 0 END), 0) AS activeCount,
        COALESCE(SUM(CASE WHEN k.status = 'inactive' OR u.deleted_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS inactiveCount,
        COALESCE(SUM(CASE WHEN k.type = 'putra' THEN 1 ELSE 0 END), 0) AS putraCount,
        COALESCE(SUM(CASE WHEN k.type = 'putri' THEN 1 ELSE 0 END), 0) AS putriCount,
        COALESCE(SUM(CASE WHEN k.type = 'campur' THEN 1 ELSE 0 END), 0) AS campurCount
       FROM kos k
       JOIN users u ON k.owner_id = u.id`
    );

    return {
      total: Number(row.total || 0),
      pending: Number(row.pending || 0),
      approved: Number(row.approved || 0),
      rejected: Number(row.rejected || 0),
      ownerDeactivated: Number(row.ownerDeactivated || 0),
      activeCount: Number(row.activeCount || 0),
      inactiveCount: Number(row.inactiveCount || 0),
      putraCount: Number(row.putraCount || 0),
      putriCount: Number(row.putriCount || 0),
      campurCount: Number(row.campurCount || 0),
    };
  },
};

module.exports = KosModel;
