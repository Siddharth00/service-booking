import assert from "node:assert/strict";
import { createFixture, removeFixture, payload, sendAssignment } from "./assignment-fixture.mjs";

const fixture = await createFixture();
try {
  for (const [name, start, end, expected] of [
    ["free interval", "10:00", "11:00", 201],
    ["same interval", "10:00", "11:00", 409],
    ["overlap on the left", "09:30", "10:30", 409],
    ["overlap on the right", "10:30", "11:30", 409],
    ["contained interval", "10:15", "10:45", 409],
    ["enclosing interval", "09:00", "12:00", 409],
    ["touching start", "09:00", "10:00", 201],
    ["touching end", "11:00", "12:00", 201],
    ["empty interval", "13:00", "13:00", 400],
    ["reversed interval", "14:00", "13:00", 400],
  ]) {
    const result = await sendAssignment(payload(fixture, start, end));
    assert.equal(result.status, expected, `${name}: ${JSON.stringify(result)}`);
    console.log(`PASS: ${name} → ${result.status}`);
  }

  const second = await fixture.db.query("INSERT INTO technicians (name, operator_id) VALUES ($1, $2) RETURNING id", ["Second exercise technician", fixture.operatorId]);
  try {
    const result = await sendAssignment({ ...payload(fixture), technicianId: second.rows[0].id });
    assert.equal(result.status, 201, "Another technician may use the same interval.");
    console.log("PASS: another technician → 201");
  } finally {
    await fixture.db.query("DELETE FROM bookings WHERE technician_id = $1", [second.rows[0].id]);
    await fixture.db.query("DELETE FROM technicians WHERE id = $1", [second.rows[0].id]);
  }

  await fixture.db.query("UPDATE bookings SET status = 'cancelled' WHERE technician_id = $1", [fixture.technicianId]);
  assert.equal((await sendAssignment(payload(fixture))).status, 201);
  console.log("PASS: cancelled assignments do not block → 201");
} finally {
  await removeFixture(fixture);
}
