import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTest, parseTests, summarize, type TestResult, type Verdict } from "./tests.ts";

const result = (verdict: Verdict): TestResult => ({
  verdict, stdout: "", stderr: "", exitCode: 0, timeMs: 1, memoryKb: 1, wrongLine: null,
});

test("summarizes a run like Codeforces does", () => {
  assert.equal(summarize([]), null);
  assert.equal(summarize([undefined]), null);
  assert.equal(summarize([result("passed"), result("passed")])?.text, "Pretests passed");
  assert.equal(summarize([result("passed"), result("wrongAnswer"), result("timeLimit")])?.text, "Wrong answer on pretest 2");
  assert.equal(summarize([undefined, result("timeLimit")])?.text, "Time limit exceeded on pretest 2");
  // A single test that passes must not read as if all of them did.
  assert.equal(summarize([result("passed"), undefined])?.text, "1 of 2 pretests passed");
  assert.equal(summarize([result("finished")])?.text, "Finished");
});

test("reads JSON tests, including CP Ally exports", () => {
  assert.deepEqual(parseTests('[{"input":"1 2","expected":"3\\n"},{"input":"5","expectedOutput":null},{"nope":1},7]'), [
    { input: "1 2\n", expected: "3\n" },
    { input: "5\n", expected: "" },
  ]);
  assert.deepEqual(parseTests('{"input":"1","expected":"2"}'), [{ input: "1\n", expected: "2\n" }]);
});

test("reads text tests, keeping blank lines inside a section", () => {
  assert.deepEqual(parseTests("Input:\r\n2\r\n\r\n1 2\r\nOutput:\r\n3\r\n\r\nInput: 4\nExpected: 5"), [
    { input: "2\n\n1 2\n", expected: "3\n" },
    { input: "4\n", expected: "5\n" },
  ]);
  assert.deepEqual(parseTests("just some notes"), []);
});

test("text format survives a round trip", () => {
  const original = { input: "1 2\n3\n", expected: "YES\n" };
  assert.deepEqual(parseTests(formatTest(original)), [original]);
});
