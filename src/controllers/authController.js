const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { requireFields, rejectUnknownFields, text } = require('../utils/validation');

function createToken(user) {
  return jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1d'
  });
}

const register = asyncHandler(async (req, res) => {
  rejectUnknownFields(req.body, ['name', 'email', 'password']);
  requireFields(req.body, ['name', 'email', 'password']);
  const name = text(req.body.name, 'name', 80);
  const email = text(req.body.email, 'email', 254).toLowerCase();
  const password = req.body.password;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, 'Please provide a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    throw new ApiError(400, 'password must contain between 8 and 72 characters.');
  }
  if (await User.exists({ email })) throw new ApiError(409, 'An account with this email already exists.');

  const user = await User.create({ name, email, password, role: 'STUDENT' });
  res.status(201).json({ success: true, message: 'Registration successful.', data: { user, token: createToken(user) } });
});

const login = asyncHandler(async (req, res) => {
  rejectUnknownFields(req.body, ['email', 'password']);
  requireFields(req.body, ['email', 'password']);
  const email = text(req.body.email, 'email', 254).toLowerCase();
  if (typeof req.body.password !== 'string') throw new ApiError(400, 'password must be a string.');

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(req.body.password))) {
    throw new ApiError(401, 'Email or password is incorrect.');
  }
  res.status(200).json({ success: true, message: 'Login successful.', data: { user, token: createToken(user) } });
});

const logout = (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Logged out. Discard the Bearer token on the client; it remains valid until it expires.'
  });
};

const profile = (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user } });
};

module.exports = { register, login, logout, profile };
