import "server-only";

type WaitingRequest = {
  release: () => void;
  timer: ReturnType<typeof setTimeout>;
};

const experimentGlobal = globalThis as typeof globalThis & {
  assignmentWaiters?: Map<string, WaitingRequest>;
};

export function experimentEnabled() {
  return process.env.NODE_ENV === "development" &&
    process.env.ASSIGNMENT_EXPERIMENT === "1";
}

// Test instrumentation for exactly two requests in one Next.js dev process.
// Both requests must finish checking before either is allowed to save.
// No sleeps or changes to database query results are used.
export async function meetAfterCheck(group: string, label: string) {
  if (!experimentEnabled()) throw new Error("Experiment is disabled.");
  const waiters = experimentGlobal.assignmentWaiters ??= new Map();
  console.log(`[assignment experiment ${label}] availability check finished: clear`);
  const waiting = waiters.get(group);

  if (waiting) {
    clearTimeout(waiting.timer);
    waiters.delete(group);
    waiting.release();
  } else {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.delete(group);
        reject(new Error("The second experiment request did not reach the pause."));
      }, 10000);
      waiters.set(group, { release: resolve, timer });
    });
  }

  console.log(`[assignment experiment ${label}] continuing to save`);
}
