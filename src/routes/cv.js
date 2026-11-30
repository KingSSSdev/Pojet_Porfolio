import { Router } from 'express';
import { del } from '@vercel/blob';
import { query } from '../lib/db.js';
import { requireAuth } from '../lib/auth.js';
import { ValidationError } from '../lib/validate.js';

const router = Router();

// Public, stable address for the "Download my resume" button.
// It always redirects to the latest uploaded file.
router.get('/', async (_req, res) => {
  const [row] = await query(`SELECT value FROM site_content WHERE key = 'cv_url'`);
  if (!row?.value) return res.status(404).json({ error: 'No resume uploaded yet' });
  res.set('Cache-Control', 'public, s-maxage=15');
  res.redirect(302, row.value);
});

// Admin: after the browser uploaded the PDF to Blob, register its URL here.
// The previous file is deleted so storage does not fill up with old CVs.
router.put('/', requireAuth, async (req, res) => {
  const url = req.body?.url;
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new ValidationError({ url: 'must be a valid URL' });
  }
  if (!host.endsWith('.public.blob.vercel-storage.com') || !url.toLowerCase().includes('.pdf')) {
    throw new ValidationError({ url: 'must be a PDF stored in Vercel Blob' });
  }

  const [previous] = await query(`SELECT value FROM site_content WHERE key = 'cv_url'`);
  await query(
    `INSERT INTO site_content (key, value) VALUES ('cv_url', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [url],
  );

  if (previous?.value && previous.value !== url) {
    try {
      await del(previous.value);
    } catch (err) {
      console.error('could not delete previous CV:', err.message);
    }
  }
  res.json({ ok: true, url });
});

export default router;
