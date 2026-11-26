const crypto = require('node:crypto');

function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_TOKEN;
  const provided = req.get('x-admin-token');

  if (!expected || !provided) {
    return res.status(403).json({ error: 'admin token required' });
  }

  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);

  if (
    expectedBuffer.length !== providedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return res.status(403).json({ error: 'admin token required' });
  }

  return next();
}

module.exports = { requireAdmin };
