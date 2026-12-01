const ApiError = require('./ApiError');

function requireFields(body, fields) {
  const missing = fields.filter((field) => {
    return body[field] === undefined || body[field] === null || String(body[field]).trim() === '';
  });

  if (missing.length) {
    throw new ApiError(400, `Missing required fields: ${missing.join(', ')}`);
  }
}

function rejectUnknownFields(body, allowedFields) {
  const unknown = Object.keys(body).filter((field) => !allowedFields.includes(field));
  if (unknown.length) {
    throw new ApiError(400, `Unsupported fields: ${unknown.join(', ')}`);
  }
}

function text(value, field, maxLength) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new ApiError(400, `${field} must be a non-empty string of at most ${maxLength} characters.`);
  }
  return value.trim();
}

function positiveInteger(value, field, allowZero) {
  const number = Number(value);
  const minimum = allowZero ? 0 : 1;
  if (!Number.isInteger(number) || number < minimum) {
    throw new ApiError(400, `${field} must be an integer of at least ${minimum}.`);
  }
  return number;
}

module.exports = { requireFields, rejectUnknownFields, text, positiveInteger };
