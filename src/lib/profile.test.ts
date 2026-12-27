import assert from "node:assert/strict";
import { test } from "node:test";
import { activityDays, latestMatchingSubmission, latestUnsolved, problemStatus, submissionPage, submissionStats, type Submission } from "./profile.ts";

const on = (day: number, index: string, verdict = "OK"): Submission => ({
  id: day,
  programmingLanguage: "Python 3",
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

test("activity starts on Monday, counts all verdicts and stops at today in UTC", () => {
  const days = activityDays([on(200, "A"), on(200, "B", "WRONG_ANSWER"), on(0, "C"), on(201, "D")], 200 * 86_400 + 600);
  assert.equal(new Date(days[0].start * 1000).getUTCDay(), 1);
  assert.equal(Math.ceil(days.length / 7), 26);
  assert.equal(days.at(-1)?.submissions.length, 2);
  assert.equal(days.flatMap((day) => day.submissions).length, 2);
});

test("submission pages preserve order and include a partial last page", () => {
  const history = Array.from({ length: 21 }, (_, i) => on(21 - i, "A"));
  assert.equal(submissionPage(history, 1).length, 10);
  assert.deepEqual(submissionPage(history, 2), history.slice(10, 20));
  assert.deepEqual(submissionPage(history, 3), [history[20]]);
  assert.deepEqual(submissionPage([], 1), []);
});

test("matches the newest submission in the editor language without confusing related names", () => {
  const rows = ["JavaScript V8", "Java 21", "C# 10", "C++20 (GCC 13-64)", "GNU C11", "Python 2", "PyPy 3-64", "Python 3"]
    .map((programmingLanguage, i) => ({ ...on(10 - i, "A"), programmingLanguage }));
  for (const [index, id] of ["javascript", "java", "csharp", "cpp20", "c11"].entries()) {
    assert.equal(latestMatchingSubmission(rows, id), rows[index]);
  }
  assert.equal(latestMatchingSubmission(rows, "python"), rows[6]);
  assert.equal(latestMatchingSubmission(rows, "rust"), undefined);
});
