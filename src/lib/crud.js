import { Router } from 'express';
import { query } from './db.js';
import { clean, isPlainObject, ValidationError } from './validate.js';
import { requireAuth } from './auth.js';

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * Builds the standard routes for one table:
 *   GET    /          public, published rows only
 *   GET    /_all      admin, every row (drafts included)
 *   POST   /          admin, create
 *   PUT    /reorder   admin, body { ids: [3, 1, 2] }
 *   PUT    /:id       admin, partial update
 *   DELETE /:id       admin
 *
 * `table` and the field names come from our own config, never from the
 * request, so they are safe to interpolate. Values always go through $n params.
 */
export function crudRouter({ table, fields, select = '*' }) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const rows = await query(`SELECT ${select} FROM ${table} WHERE published = true ORDER BY position ASC, id ASC`);
    res.set('Cache-Control', 'public, s-maxage=15');
    res.json(rows);
  });

  router.get('/_all', requireAuth, async (_req, res) => {
    const rows = await query(`SELECT ${select} FROM ${table} ORDER BY position ASC, id ASC`);
    res.set('Cache-Control', 'no-store');
    res.json(rows);
  });

  router.post('/', requireAuth, async (req, res) => {
    const data = clean({ ...fields, published: { type: 'bool' } }, req.body);
    const cols = Object.keys(data);
    const placeholders = cols.map((_, i) => `$${i + 1}`);
    const rows = await query(
      `INSERT INTO ${table} (${cols.join(', ')}, position)
       VALUES (${placeholders.join(', ')}, COALESCE((SELECT MAX(position) + 1 FROM ${table}), 0))
       RETURNING ${select}`,
      cols.map((c) => data[c]),
    );
    res.status(201).json(rows[0]);
  });

  // Declared before "/:id" so "reorder" is not parsed as an id.
  router.put('/reorder', requireAuth, async (req, res) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every((i) => Number.isInteger(i) && i > 0)) {
      throw new ValidationError({ ids: 'must be a non-empty array of ids' });
    }
    await query(
      `UPDATE ${table} AS t SET position = v.pos
       FROM unnest($1::int[], $2::int[]) AS v(id, pos)
       WHERE t.id = v.id`,
      [ids, ids.map((_, i) => i)],
    );
    res.json({ ok: true });
  });

  router.put('/:id', requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid id' });
    if (!isPlainObject(req.body)) throw new ValidationError({ body: 'must be a JSON object' });

    // `published` can be toggled on any resource.
    const data = clean({ ...fields, published: { type: 'bool' } }, req.body, { partial: true });
    const cols = Object.keys(data);
    if (!cols.length) throw new ValidationError({ body: 'no valid field to update' });

    const sets = cols.map((c, i) => `${c} = $${i + 1}`);
    const rows = await query(
      `UPDATE ${table} SET ${sets.join(', ')}, updated_at = now() WHERE id = $${cols.length + 1} RETURNING ${select}`,
      [...cols.map((c) => data[c]), id],
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json(rows[0]);
  });

  router.delete('/:id', requireAuth, async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid id' });
    const rows = await query(`DELETE FROM ${table} WHERE id = $1 RETURNING id`, [id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.status(204).end();
  });

  return router;
}
