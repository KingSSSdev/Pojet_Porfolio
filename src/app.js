import express from 'express';
import { readAdmin, sameOriginWrites } from './lib/auth.js';
import { ValidationError } from './lib/validate.js';
import authRoutes from './routes/auth.js';
import contentRoutes from './routes/content.js';
import cvRoutes from './routes/cv.js';
import uploadRoutes from './routes/upload.js';
import { projects, certifications, skills, services } from './routes/resources.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', true); // behind Vercel's proxy: req.ip is the visitor's IP
app.use(express.json({ limit: '100kb' }));

app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const api = express.Router();
api.use(readAdmin);
api.use(sameOriginWrites);

api.get('/health', (_req, res) => res.json({ ok: true }));
api.use('/auth', authRoutes);
api.use('/content', contentRoutes);
api.use('/cv', cvRoutes);
api.use('/upload', uploadRoutes);
api.use('/projects', projects);
api.use('/certifications', certifications);
api.use('/skills', skills);
api.use('/services', services);
api.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.use('/api', api);

// Fallback: on Vercel the Express entry can receive "/" before the CDN serves
// public/index.html. The vercel.json rewrite normally handles it; this is the safety net.
app.get('/', (_req, res) => res.redirect(302, '/index.html'));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: err.message, details: err.details });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error(err); // full detail in the logs only, never sent to the client
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
