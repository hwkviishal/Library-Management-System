const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const authenticate = asyncHandler(async (req, _res, next) => {
  const authorization = req.headers.authorization || '';
  const match = authorization.trim().match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    throw new ApiError(401, 'A Bearer token is required.');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'JWT authentication is not configured on the server.');
  }

  let payload;
  try {
    payload = jwt.verify(match[1], secret);
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new ApiError(401, 'The token has expired. Log in again to get a new token.');
    }
    if (error instanceof jwt.NotBeforeError) {
      throw new ApiError(401, 'The token is not active yet.');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new ApiError(401, 'The token is invalid. Log in again and use the latest token.');
    }
    throw error;
  }

  if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string') {
    throw new ApiError(401, 'The token does not contain a valid user ID. Log in again.');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new ApiError(401, 'The account for this token no longer exists.');
  req.user = user;
  next();
});

function authorize(...roles) {
  return function roleCheck(req, _res, next) {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action.'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
