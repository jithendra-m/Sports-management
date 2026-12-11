const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const { ApiError, asyncHandler } = require('../utils/ApiError');

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

/** Requires a valid `Authorization: Bearer <token>` header. */
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) throw ApiError.unauthorized('Authentication token is missing');

  const decoded = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(decoded.id);
  if (!user || !user.active) throw ApiError.unauthorized('User no longer exists or is inactive');

  req.user = user;
  next();
});

/** Optional auth: attaches req.user when a token is present, never fails. */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    req.user = await User.findById(decoded.id);
  } catch (err) {
    /* ignore invalid tokens on public routes */
  }
  return next();
});

/** Role based access control, e.g. requireRole('admin'). */
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) {
    return next(ApiError.forbidden(`Requires one of the following roles: ${roles.join(', ')}`));
  }
  return next();
};

/** Admins and managers may mutate league data. */
const requireManager = requireRole('admin', 'manager');

module.exports = { signToken, protect, optionalAuth, requireRole, requireManager };
