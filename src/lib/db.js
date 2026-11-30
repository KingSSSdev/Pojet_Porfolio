import { neon } from '@neondatabase/serverless';

let sql;

/**
 * Run a parameterized query and return the rows.
 * Neon's HTTP driver is stateless: no connection pool to manage, which is
 * what we want on serverless functions.
 *
 * Note: DATE columns come back as JS Date objects in the server's timezone,
 * so resources cast them to text in SQL (see `select` in routes/resources.js).
 */
export function query(text, params = []) {
  if (!sql) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is not set');
    }
    sql = neon(process.env.DATABASE_URL);
  }
  return sql.query(text, params);
}
