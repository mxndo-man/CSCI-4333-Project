import "server-only";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";

// DatabaseConnection set. All credentials come from server-only env vars.

export type Row = Record<string, any>;
export type Conn = Pool | PoolConnection;

const globalForDb = globalThis as unknown as { chronosPool?: Pool };

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing server environment variable ${name}`);
  return value;
}

/** Returns the shared pool, creating it once per serverless instance. */
export function connectToDB(): Pool {
  if (globalForDb.chronosPool) return globalForDb.chronosPool;
  const ca = process.env.DB_SSL_CA?.replace(/\\n/g, "\n");
  globalForDb.chronosPool = mysql.createPool({
    host: env("DB_HOST"),
    port: Number(process.env.DB_PORT || 3306),
    user: env("DB_USER"),
    password: env("DB_PASSWORD"),
    database: env("DB_NAME"),
    // DB_SSL_CA: provider CA (Aiven). DB_SSL=true: TLS with public CAs (TiDB Cloud, PlanetScale).
    ssl: ca ? { ca, rejectUnauthorized: true } : process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    connectionLimit: 5, // small: every serverless instance opens its own pool
    maxIdle: 2,
    idleTimeout: 30_000,
    enableKeepAlive: true,
    decimalNumbers: true,
    supportBigNumbers: true,
    dateStrings: false,
  });
  return globalForDb.chronosPool;
}

export async function checkConnection(): Promise<boolean> {
  try {
    await connectToDB().query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

export async function disconnectFromDB(): Promise<void> {
  const pool = globalForDb.chronosPool;
  globalForDb.chronosPool = undefined;
  await pool?.end();
}

export async function reconnectToDB(): Promise<Pool> {
  await disconnectFromDB();
  return connectToDB();
}

export async function beginTransaction(): Promise<PoolConnection> {
  const conn = await connectToDB().getConnection();
  await conn.beginTransaction();
  return conn;
}

export async function commitTransaction(conn: PoolConnection): Promise<void> {
  try {
    await conn.commit();
  } finally {
    conn.release();
  }
}

export async function rollbackTransaction(conn: PoolConnection): Promise<void> {
  try {
    await conn.rollback();
  } finally {
    conn.release();
  }
}

/** Runs fn inside a transaction; commits on success, rolls back on any error. */
export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await beginTransaction();
  try {
    const result = await fn(conn);
    await commitTransaction(conn);
    return result;
  } catch (err) {
    await rollbackTransaction(conn);
    throw err;
  }
}

/** Parameterized SELECT. Always pass user input through `params`, never string concatenation. */
export async function rows<T = Row>(sql: string, params: unknown[] = [], conn: Conn = connectToDB()): Promise<T[]> {
  const [result] = await conn.query(sql, params);
  return result as T[];
}

export async function one<T = Row>(sql: string, params: unknown[] = [], conn: Conn = connectToDB()): Promise<T | null> {
  return (await rows<T>(sql, params, conn))[0] ?? null;
}

/** Parameterized INSERT / UPDATE / DELETE. */
export async function exec(sql: string, params: unknown[] = [], conn: Conn = connectToDB()): Promise<ResultSetHeader> {
  const [result] = await conn.query(sql, params);
  return result as ResultSetHeader;
}
