import { readFileSync } from 'node:fs';
import { query } from '../src/lib/db.js';

// Neon's HTTP driver runs one statement per call, so split the file.
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
const statements = schema
  .split(/;\s*\n/)
  .map((s) => s.trim())
  .filter((s) => s.replace(/--.*$/gm, '').trim().length > 0);

for (const statement of statements) {
  await query(statement);
}
console.log(`Schema applied (${statements.length} statements).`);
