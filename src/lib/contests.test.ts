import assert from "node:assert/strict";
import { test } from "node:test";
import { contestSchedule, type Contest } from "./contests.ts";

const round = (id: number, startTimeSeconds?: number, phase = "BEFORE"): Contest => ({
  id, name: "Round", phase, startTimeSeconds, durationSeconds: 100,
});

test("shows live rounds and sorts upcoming rounds with undated ones last", () => {
  const live = round(1, 80, "CODING");
  const next = round(2, 130);
  const later = round(3, 240);
  const undated = round(4);
  const past = ["FINISHED", "PENDING_SYSTEM_TEST", "SYSTEM_TEST"].map((phase) => round(5, 90, phase));
  assert.deepEqual(contestSchedule([undated, later, ...past, live, next], 100), {
    ongoing: [live], upcoming: [next, later, undated],
  });
});

test("moves rounds into and out of the live section at the scheduled boundaries", () => {
  const contest = round(1, 50);
  assert.deepEqual(contestSchedule([contest], 50).ongoing, [contest]);
  assert.deepEqual(contestSchedule([contest], 150), { ongoing: [], upcoming: [] });
});
