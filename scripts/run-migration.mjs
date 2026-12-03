#!/usr/bin/env node
/**
 * Runs database/migration.sql against the app's database, without needing the
 * `mysql` command-line client (works inside the Docker container / Coolify terminal):
 *
 *   node scripts/run-migration.mjs              # uses DATABASE_URL (or MYSQL_* vars)
 *   node scripts/run-migration.mjs other.sql    # run another SQL file
 *
 * The migration is idempotent: tables are created if missing and the catalog
 * (categories, vehicle sizes, services, prices, add-ons) is inserted or updated.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.resolve(process.argv[2] || path.join(root, 'database', 'migration.sql'));

function connectionConfig() {
  const ssl = process.env.MYSQL_SSL === 'true' ? { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== 'false' } : undefined;
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ''),
      ssl,
    };
  }
  if (!process.env.MYSQL_HOST || !process.env.MYSQL_DATABASE) {
    throw new Error('Database is not configured. Set DATABASE_URL or MYSQL_HOST/MYSQL_USER/MYSQL_PASSWORD/MYSQL_DATABASE.');
  }
  return {
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    ssl,
  };
}

const sql = await readFile(file, 'utf8');
const config = connectionConfig();
console.log(`→ Running ${path.relative(process.cwd(), file) || file} on ${config.host}:${config.port}/${config.database}…`);
let conn;
try {
  conn = await mysql.createConnection({ ...config, multipleStatements: true, charset: 'utf8mb4' });
} catch (err) {
  console.error(`✖ Cannot connect to the database (${err.code || err.message}). Check DATABASE_URL.`);
  process.exit(1);
}
try {
  const [results] = await conn.query(sql);
  // The last statement of migration.sql is a SELECT that lists every price by category.
  const sets = Array.isArray(results) ? results.filter((r) => Array.isArray(r)) : [];
  const last = sets.at(-1);
  if (last?.length) console.table(last);
  console.log('✔ Migration finished.');
} catch (err) {
  console.error(`✖ Migration failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await conn.end();
}
