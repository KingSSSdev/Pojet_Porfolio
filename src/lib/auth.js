import jwt from 'jsonwebtoken';

// Stateless auth: a signed JWT in an httpOnly cookie. Any serverless instance
// can verify it, nothing is stored in memory or on disk.

export const COOKIE_NAME = 'portfolio_token';
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set (at least 32 characters)');
  return s;
}

export function signToken(adminId) {
  return jwt.sign({ sub: String(adminId) }, secret(), { algorithm: 'HS256', expiresIn: '12h' });
}

export function setAuthCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, // not readable from JavaScript, so XSS cannot steal it
    sameSite: 'strict', // never sent on cross-site requests (CSRF)
    secure: process.env.NODE_ENV === 'production',
    maxAge: MAX_AGE_MS,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

function readCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Attach req.admin when a valid token is present. Never rejects. */
export function readAdmin(req, _res, next) {
  try {
    const token = readCookie(req, COOKIE_NAME);
    if (token) {
      const payload = jwt.verify(token, secret(), { algorithms: ['HS256'] });
      req.admin = { id: Number(payload.sub) };
    }
  } catch {
    // invalid or expired token: treated as not logged in
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.admin) return res.status(401).json({ error: 'Authentication required' });
  next();
}

/**
 * Extra CSRF guard on top of SameSite=strict: a write request that carries an
 * Origin header must come from our own host.
 */
export function sameOriginWrites(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  if (origin) {
    let host;
    try {
      host = new URL(origin).host;
    } catch {
      return res.status(403).json({ error: 'Invalid origin' });
    }
    if (host !== req.headers.host) return res.status(403).json({ error: 'Cross-origin request blocked' });
  }
  next();
}
