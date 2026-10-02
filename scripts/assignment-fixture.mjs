import { randomUUID } from "node:crypto";
import pg from "pg";

export const baseUrl = process.env.APP_URL ?? "http://127.0.0.1:3000";
const url = new URL(baseUrl);
if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
  throw new Error("This exercise only sends requests to localhost.");
}

export async function createFixture() {
  process.loadEnvFile(".env");
  const db = new pg.Client({ connectionTimeoutMillis: 3000 });
  await db.connect();
  try {
    await db.query("BEGIN");
    const operator = await db.query("INSERT INTO operators (name) VALUES ($1) RETURNING id", [`Exercise ${randomUUID()}`]);
    const operatorId = operator.rows[0].id;
    const technician = await db.query("INSERT INTO technicians (name, operator_id) VALUES ($1, $2) RETURNING id", ["Exercise technician", operatorId]);
    await db.query("COMMIT");
    return { db, operatorId, technicianId: technician.rows[0].id };
  } catch (error) {
    await db.query("ROLLBACK");
    await db.end();
    throw error;
  }
}

export async function removeFixture({ db, operatorId, technicianId }) {
  try {
    await db.query("BEGIN");
    await db.query("DELETE FROM bookings WHERE technician_id = $1", [technicianId]);
    await db.query("DELETE FROM technicians WHERE id = $1", [technicianId]);
    await db.query("DELETE FROM operators WHERE id = $1", [operatorId]);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    await db.end();
  }
}

export function payload(fixture, start = "10:00", end = "11:00") {
  return {
    operatorId: fixture.operatorId,
    technicianId: fixture.technicianId,
    startTime: `2030-01-15T${start}:00Z`,
    endTime: `2030-01-15T${end}:00Z`,
  };
}

export async function sendAssignment(body, headers = {}) {
  const response = await fetch(`${baseUrl}/api/bookings`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  return { status: response.status, body: await response.json() };
}
