import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { createFixture, payload, sendAssignment } from "./assignment-fixture.mjs";

const prompt = createInterface({ input: stdin, output: stdout });
let prediction;
try {
  prediction = await prompt.question("A and B request the same free slot. Both pause after checking, before saving. Predict their HTTP statuses and the final number of active bookings: ");
} finally {
  prompt.close();
}
if (!prediction.trim()) {
  throw new Error("Enter your prediction before running the experiment.");
}

const fixture = await createFixture();
try {
  console.log(`Your prediction: ${prediction}`);
  console.log(`Fresh operator ${fixture.operatorId}, technician ${fixture.technicianId}.`);
  const group = randomUUID();
  const responses = await Promise.all(["A", "B"].map(async (label) => ({
    request: label,
    ...await sendAssignment(payload(fixture), {
      "x-assignment-experiment": group,
      "x-experiment-request": label,
    }),
  })));
  for (const response of responses) console.log(JSON.stringify(response, null, 2));
  const bookings = await fixture.db.query(
    "SELECT id, technician_id, start_time, end_time, status FROM bookings WHERE technician_id = $1 ORDER BY id",
    [fixture.technicianId],
  );
  console.table(bookings.rows);
  console.log(`Saved active bookings: ${bookings.rows.filter((row) => row.status === "active").length}`);
  console.log("Rows are retained for investigation. Each run uses a fresh technician.");
  console.log(`Inspect: SELECT * FROM bookings WHERE technician_id = ${fixture.technicianId} ORDER BY id;`);
  if (responses.some((response) => response.status !== 201 && response.status !== 409)) {
    console.error("Experiment did not complete normally. Check responses and the server terminal before drawing a conclusion.");
    process.exitCode = 1;
  }
} finally {
  await fixture.db.end();
}
