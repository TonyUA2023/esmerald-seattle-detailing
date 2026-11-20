import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

type Params = (string | number | boolean | null | Date)[];

declare global {
  // Re-use the pool across hot reloads in development.
  var __esmeraldPool: Pool | undefined;
}

export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('Database is not configured (set DATABASE_URL or MYSQL_* variables).');
    this.name = 'DatabaseNotConfiguredError';
  }
}

export function isDbConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL || (process.env.MYSQL_HOST && process.env.MYSQL_DATABASE));
}

function createPool(): Pool {
  const ssl =
    process.env.MYSQL_SSL === 'true'
      ? { rejectUnauthorized: process.env.MYSQL_SSL_REJECT_UNAUTHORIZED !== 'false' }
      : undefined;

  const base = {
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE || 5),
    maxIdle: 5,
    idleTimeout: 60_000,
    enableKeepAlive: true,
    connectTimeout: 8_000,
    // Return DATE / DATETIME columns as plain strings (no timezone surprises).
    dateStrings: true,
    timezone: 'Z',
    decimalNumbers: true,
    ssl,
  } as const;

  let pool: Pool;
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    pool = mysql.createPool({
      ...base,
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, ''),
    });
  } else {
    pool = mysql.createPool({
      ...base,
      host: process.env.MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER,
      password: process.env.MYSQL_PASSWORD,
      database: process.env.MYSQL_DATABASE,
    });
  }

  // All timestamps are stored in UTC.
  pool.on('connection', (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
  return pool;
}

export function getPool(): Pool {
  if (!isDbConfigured()) throw new DatabaseNotConfiguredError();
  if (!globalThis.__esmeraldPool) globalThis.__esmeraldPool = createPool();
  return globalThis.__esmeraldPool;
}

type Executor = Pool | PoolConnection;

export async function query<T = RowDataPacket>(sql: string, params: Params = [], conn?: Executor): Promise<T[]> {
  const [rows] = await (conn ?? getPool()).query<RowDataPacket[]>(sql, params);
  return rows as unknown as T[];
}

export async function queryOne<T = RowDataPacket>(sql: string, params: Params = [], conn?: Executor): Promise<T | null> {
  const rows = await query<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function execute(sql: string, params: Params = [], conn?: Executor): Promise<ResultSetHeader> {
  const [result] = await (conn ?? getPool()).query<ResultSetHeader>(sql, params);
  return result;
}

export async function transaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try {
      await conn.rollback();
    } catch {
      /* ignore rollback errors */
    }
    throw err;
  } finally {
    conn.release();
  }
}

/** MySQL duplicate-key error helper. */
export function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === 'ER_DUP_ENTRY';
}
