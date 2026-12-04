import { Router } from 'express';
import { query } from '../lib/db.js';
import { clean } from '../lib/validate.js';
import { requireAuth } from '../lib/auth.js';

const router = Router();

// Keys editable from the dashboard. `cv_url` is deliberately absent:
// it is only set through /api/cv so the old file can be cleaned up.
const FIELDS = {
  profile_photo_url: { type: 'url' },
  hero_name: { type: 'string', max: 80 },
  hero_intro: { type: 'text', max: 1500 },
  about_text: { type: 'text', max: 5000 },
  years_experience: { type: 'string', max: 20 },
  contact_phone: { type: 'string', max: 30 },
  social_x: { type: 'url' },
  social_whatsapp: { type: 'url' },
  social_tiktok: { type: 'url' },
  social_instagram: { type: 'url' },
  social_linkedin: { type: 'url' },
  social_github: { type: 'url' },
  footer_text: { type: 'string', max: 200 },
};

// GET /api/content -> { hero_name: "...", about_text: "...", cv_url: "...", ... }
router.get('/', async (_req, res) => {
  const rows = await query('SELECT key, value FROM site_content');
  res.set('Cache-Control', 'public, s-maxage=15');
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

// PUT /api/content  body: any subset of the keys above
router.put('/', requireAuth, async (req, res) => {
  const data = clean(FIELDS, req.body, { partial: true });
  for (const [key, value] of Object.entries(data)) {
    await query(
      `INSERT INTO site_content (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, value ?? ''],
    );
  }
  res.json({ ok: true, updated: Object.keys(data) });
});

export default router;
