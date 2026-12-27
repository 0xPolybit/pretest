import assert from "node:assert/strict";
import { test } from "node:test";
import { contestDetails, contestSchedule, type Contest } from "./contests.ts";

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

test("extracts single and combined divisions without losing other contest details", () => {
  assert.deepEqual(contestDetails("Round 12 (Div. 2)"), { title: "Round 12", divisions: ["Div. 2"] });
  assert.deepEqual(contestDetails("Round (Div. 1 + Div. 2) (Rated)"), {
    title: "Round (Rated)", divisions: ["Div. 1", "Div. 2"],
  });
  assert.deepEqual(contestDetails("Hello 2027"), { title: "Hello 2027", divisions: [] });
});
