import { readFile } from "node:fs/promises";
import pg from "pg";

process.loadEnvFile(".env");
const client = new pg.Client({ connectionTimeoutMillis: 3000 });
try {
  await client.connect();
  await client.query(await readFile(new URL("../db/001-bookings.sql", import.meta.url), "utf8"));
  console.log("Booking exercise tables are ready.");
} finally {
  await client.end();
}
