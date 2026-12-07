const jwt = require('jsonwebtoken');
const UserModel = require('../models/user.model');

const getToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }

  const cookie = req.headers.cookie
    ?.split(';')
    .map((value) => value.trim())
    .find((value) => value.startsWith('accessToken='));
  return cookie?.substring('accessToken='.length);
};

async function resolveSessionUser(decoded) {
  if (!decoded?.id) return decoded;
  try {
    const dbUser = await UserModel.findById(decoded.id);
    if (!dbUser) return decoded;
    const isApproved = Boolean(dbUser.is_approved);
    const partnerPending = dbUser.role === 'pemilik' && !isApproved;
    const effectiveRole = partnerPending ? 'pencari' : dbUser.role;
    return {
      ...decoded,
      email: dbUser.email,
      role: effectiveRole,
      dbRole: dbUser.role,
      is_approved: isApproved,
      partner_pending: partnerPending,
    };
  } catch {
    return decoded;
  }
}

const auth = async (req, res, next) => {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Akses ditolak. Token tidak disediakan' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await resolveSessionUser(decoded);
    next();
  } catch (err) {
    next(err);
  }
};

auth.optional = async (req, res, next) => {
  const token = getToken(req);
  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await resolveSessionUser(decoded);
  } catch {
    // ignore invalid token for optional auth
  }
  next();
};

module.exports = auth;
