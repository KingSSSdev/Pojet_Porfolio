import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../lib/db.js';
import { signToken, setAuthCookie, clearAuthCookie, requireAuth } from '../lib/auth.js';

const router = Router();

const MAX_FAILURES = 5; // per IP, per 15 minutes
let dummyHash; // used so an unknown email takes as long as a wrong password

router.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password || password.length > 200) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const ip = req.ip ?? 'unknown';
  await query(`DELETE FROM login_attempts WHERE at < now() - interval '1 day'`);
  const [{ count }] = await query(
    `SELECT count(*)::int AS count FROM login_attempts WHERE ip = $1 AND at > now() - interval '15 minutes'`,
    [ip],
  );
  if (count >= MAX_FAILURES) {
    return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  }

  const [user] = await query('SELECT id, password_hash FROM admin_users WHERE email = $1', [email.trim().toLowerCase()]);
  dummyHash ??= await bcrypt.hash('not-a-real-password', 12);
  const valid = await bcrypt.compare(password, user?.password_hash ?? dummyHash);

  if (!user || !valid) {
    await query('INSERT INTO login_attempts (ip) VALUES ($1)', [ip]);
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  await query('DELETE FROM login_attempts WHERE ip = $1', [ip]);
  setAuthCookie(res, signToken(user.id));
  res.json({ ok: true });
});

router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ admin: true, id: req.admin.id });
});

export default router;
