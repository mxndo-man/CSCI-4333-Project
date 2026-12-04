// Loads db/schema.sql then db/seed.sql into the database from .env.local.
// Usage: npm run db:reset      (WARNING: drops and recreates all 13 tables)
import { readFileSync } from "node:fs";
import mysql from "mysql2/promise";

const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_SSL, DB_SSL_CA } = process.env;
if (!DB_HOST || !DB_USER) {
  console.error("Set DB_HOST / DB_USER / DB_PASSWORD in .env.local first.");
  process.exit(1);
}
const ca = DB_SSL_CA?.replace(/\\n/g, "\n");
const conn = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT || 3306),
  user: DB_USER,
  password: DB_PASSWORD,
  ssl: ca ? { ca } : DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  multipleStatements: true, // only for these trusted, checked-in files
});
for (const file of ["db/schema.sql", "db/seed.sql"]) {
  await conn.query(readFileSync(file, "utf8"));
  console.log(`✓ ran ${file}`);
}
await conn.end();
