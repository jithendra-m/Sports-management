const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { signToken, protect, requireRole } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/ApiError');

const router = express.Router();

/** POST /api/auth/login */
router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) throw ApiError.badRequest('Email and password are required');

    const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
    if (!user) throw ApiError.unauthorized('Invalid email or password');
    if (!user.active) throw ApiError.forbidden('This account has been deactivated');

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw ApiError.unauthorized('Invalid email or password');

    user.lastLoginAt = new Date();
    await user.save();

    res.json({ success: true, token: signToken(user), user: user.toPublicJSON() });
  })
);

/** GET /api/auth/me */
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ success: true, user: req.user.toPublicJSON() });
  })
);

/** POST /api/auth/register - admin only (keeps self signup closed) */
router.post(
  '/register',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const { name, email, password, role = 'player' } = req.body || {};
    if (!name || !email || !password) throw ApiError.badRequest('Name, email and password are required');
    if (String(password).length < 6) throw ApiError.badRequest('Password must be at least 6 characters');

    const exists = await User.findOne({ email: String(email).toLowerCase() });
    if (exists) throw ApiError.conflict('A user with that email already exists');

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      role,
    });

    res.status(201).json({ success: true, user: user.toPublicJSON() });
  })
);

/** GET /api/auth/users - admin only */
router.get(
  '/users',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users: users.map((u) => u.toPublicJSON()) });
  })
);

/** DELETE /api/auth/users/:id - admin only */
router.delete(
  '/users/:id',
  protect,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    if (String(req.user._id) === String(req.params.id)) {
      throw ApiError.badRequest('You cannot delete your own account');
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) throw ApiError.notFound('User not found');
    res.json({ success: true, message: 'User removed' });
  })
);

module.exports = router;
