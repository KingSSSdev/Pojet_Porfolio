// Local development only. On Vercel, api/index.js is the entry point and
// the files in public/ are served as static assets.
import express from 'express';
import app from './src/app.js';

const root = express();
root.use(app);
root.use(express.static('public'));

const port = process.env.PORT || 3000;
root.listen(port, () => console.log(`Portfolio running on http://localhost:${port}`));
