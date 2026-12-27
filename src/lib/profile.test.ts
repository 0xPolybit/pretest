import assert from "node:assert/strict";
import { test } from "node:test";
import { latestUnsolved, problemStatus, submissionStats, type Submission } from "./profile.ts";

const on = (day: number, index: string, verdict = "OK"): Submission => ({
  creationTimeSeconds: day * 86_400 + 60,
  verdict,
  problem: { contestId: 4, index, name: index },
});

test("keeps five distinct recent attempts and excludes solved problems even after retries", () => {
  const failed = (index: string) => on(1, index, "WRONG_ANSWER");
  const rows = [failed("A"), failed("B"), failed("C"), failed("B"), on(1, "A"),
    on(1, "D", "TESTING"), ...["E", "F", "G", "H"].map(failed)];
  assert.deepEqual(latestUnsolved(rows).map((r) => r.code), ["4B", "4C", "4E", "4F", "4G"]);
});

test("counts solved problems and streaks", () => {
  const submissions = [on(10, "A"), on(11, "A"), on(12, "B"), on(15, "C", "WRONG_ANSWER"), on(20, "C"), on(21, "D")];
  const at = (day: number) => submissionStats(submissions, day * 86_400);
  assert.deepEqual(at(21), { solved: 4, submissions: 6, currentStreak: 2, longestStreak: 3 });
  assert.equal(at(22).currentStreak, 2, "still alive the day after");
  assert.equal(at(23).currentStreak, 0);
  assert.deepEqual(submissionStats([], 0), { solved: 0, submissions: 0, currentStreak: 0, longestStreak: 0 });
});

test("finds the best status for a problem", () => {
  const submissions = [on(1, "A", "WRONG_ANSWER"), on(1, "A"), on(1, "B", "WRONG_ANSWER")];
  assert.equal(problemStatus(submissions, "A"), "accepted");
  assert.equal(problemStatus(submissions, "B"), "attempted");
  assert.equal(problemStatus(submissions, "C"), null);
});
