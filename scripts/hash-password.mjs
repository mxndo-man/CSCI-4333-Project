// Usage: npm run db:hash -- "MyPassword"
// Prints a hash in the same format as src/server/modules/auth.ts, for seeding or manual resets.
import { randomBytes, scryptSync } from "node:crypto";

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run db:hash -- "password"');
  process.exit(1);
}
const salt = randomBytes(16);
console.log(`scrypt$${salt.toString("base64")}$${scryptSync(password, salt, 64).toString("base64")}`);
