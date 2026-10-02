import "server-only";
import { getDb } from "./db";

export type Assignment = {
  operatorId: number;
  technicianId: number;
  startTime: string;
  endTime: string;
};

// Exercise baseline: the learner's check-then-save approach.
// The optional callback is only a scheduling hook for the local experiment.
export async function assignBooking(
  assignment: Assignment,
  afterAvailabilityCheck?: () => Promise<void>,
) {
  const { operatorId, technicianId, startTime, endTime } = assignment;
  const db = getDb();

  // Your predicate, translated directly into parameterized SQL.
  const conflicts = await db.query(
    `SELECT id FROM bookings
     WHERE technician_id = $1 AND status = 'active'
       AND NOT ($2::timestamptz >= end_time OR $3::timestamptz <= start_time)
     LIMIT 1`,
    [technicianId, startTime, endTime],
  );

  if (conflicts.rowCount !== 0) {
    return { status: "conflict" as const };
  }

  await afterAvailabilityCheck?.();

  const result = await db.query(
    `INSERT INTO bookings (operator_id, technician_id, start_time, end_time)
     VALUES ($1, $2, $3, $4)
     RETURNING id, operator_id AS "operatorId", technician_id AS "technicianId",
               start_time AS "startTime", end_time AS "endTime", status`,
    [operatorId, technicianId, startTime, endTime],
  );

  return { status: "created" as const, booking: result.rows[0] };
}
