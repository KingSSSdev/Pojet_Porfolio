// Local development only (named dev.js on purpose: Vercel auto-detects files
// called server.js / app.js / index.js as the production entry point).
// In production, src/app.js is the app and public/ is served by the CDN.
import express from 'express';
import app from './src/app.js';

const root = express();
root.use(app);
root.use(express.static('public'));

const port = process.env.PORT || 3000;
root.listen(port, () => console.log(`Portfolio running on http://localhost:${port}`));
