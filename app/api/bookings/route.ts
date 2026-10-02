import { assignBooking, type Assignment } from "@/lib/assign-booking";
import { experimentEnabled, meetAfterCheck } from "@/lib/assignment-experiment";

export const runtime = "nodejs";

function isAssignment(value: unknown): value is Assignment {
  if (!value || typeof value !== "object") return false;
  const input = value as Record<string, unknown>;
  const validId = (id: unknown) => typeof id === "number" &&
    Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
  const validTime = (time: unknown): time is string => typeof time === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.test(time) &&
    Number.isFinite(Date.parse(time));

  return validId(input.operatorId) && validId(input.technicianId) &&
    validTime(input.startTime) && validTime(input.endTime) &&
    Date.parse(input.startTime) < Date.parse(input.endTime);
}

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return Response.json({ error: "Expected a JSON body." }, { status: 400 });
  }

  if (!isAssignment(input)) {
    return Response.json({
      error: "Provide positive operatorId and technicianId, and ISO timestamps with a timezone and startTime < endTime.",
    }, { status: 400 });
  }

  const group = request.headers.get("x-assignment-experiment");
  const label = request.headers.get("x-experiment-request");
  if (group !== null && (!experimentEnabled() || !/^[a-f0-9-]{36}$/.test(group) ||
    (label !== "A" && label !== "B"))) {
    return Response.json({ error: "Use npm run dev:experiment for the local experiment." }, { status: 400 });
  }

  try {
    const result = await assignBooking(input,
      group !== null ? () => meetAfterCheck(group, label!) : undefined);

    if (result.status === "conflict") {
      return Response.json({
        error: "Technician is already booked for the requested slot.",
      }, { status: 409 });
    }

    return Response.json(result.booking, { status: 201 });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "23503") {
      return Response.json({ error: "Technician does not belong to this operator, or does not exist." }, { status: 400 });
    }
    if (code === "22007" || code === "22008") {
      return Response.json({ error: "Invalid timestamp." }, { status: 400 });
    }
    console.error("Assignment request could not be completed.");
    return Response.json({ error: "Assignment could not be completed." }, { status: 503 });
  }
}
