const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

function notFound(_req, _res, next) {
  next(new ApiError(404, 'Route not found.'));
}

function errorHandler(error, _req, res, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Internal server error.';
  let details = error.details;

  if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = 'Invalid ID or value format.';
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed.';
    details = Object.values(error.errors).map((item) => item.message);
  } else if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Request body contains invalid JSON.';
  } else if (error.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyPattern || {})[0] || 'value';
    message = field === 'isbn' ? 'A book with this ISBN already exists.' : 'A record with this value already exists.';
  }

  if (statusCode >= 500) console.error(error);
  const response = { success: false, message };
  if (details) response.details = details;
  res.status(statusCode).json(response);
}

module.exports = { notFound, errorHandler };
