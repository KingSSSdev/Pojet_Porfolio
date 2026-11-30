import { Router } from 'express';
import { handleUpload } from '@vercel/blob/client';

// Client uploads: the browser sends the file straight to Vercel Blob, so the
// 4.5 MB request limit of serverless functions does not apply. This route only
// hands out short-lived upload tokens, and only to a logged-in admin.

const router = Router();

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']; // no SVG: it can carry scripts
const MAX_SIZE = 15 * 1024 * 1024;
const PATH_RE = /^(images|certificates|cv)\/[\w.\- ]{1,120}$/;

router.post('/', async (req, res) => {
  // Vercel also calls this URL itself once an upload finished
  // ("blob.upload-completed"); that call is verified by a signature inside
  // handleUpload. Only the token request needs the admin cookie.
  if (req.body?.type === 'blob.generate-client-token' && !req.admin) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const json = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        if (!PATH_RE.test(pathname) || pathname.includes('..')) {
          throw new Error('Invalid upload path');
        }
        return { allowedContentTypes: ALLOWED_TYPES, maximumSizeInBytes: MAX_SIZE, addRandomSuffix: true };
      },
      onUploadCompleted: async () => {
        // Nothing to do: the dashboard saves the returned URL itself.
      },
    });
    res.json(json);
  } catch (err) {
    console.error('upload error:', err.message);
    const detail = req.admin ? `: ${err.message}` : '';
    res.status(400).json({ error: `Upload could not be authorized${detail}` });
  }
});

export default router;
