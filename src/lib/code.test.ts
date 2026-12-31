import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCode, problemUrl } from "./code.ts";

test("reads codes and links", () => {
  for (const [input, code] of [
    ["1971d", "1971D"],
    [" 1600 F2 ", "1600F2"],
    ["4/A", "4A"],
    ["https://codeforces.com/contest/1971/problem/D", "1971D"],
    ["https://codeforces.com/problemset/problem/4/A?locale=en", "4A"],
    ["pretest://problem/2208A", "2208A"],
    ["pretest://problem/2208a/", "2208A"],
  ]) {
    assert.equal(parseCode(input), code, input);
  }
});

test("rejects everything else", () => {
  for (const input of ["", "1971", "D", "../4A", "1234567A", "https://example.com/4A", "pretest://settings"]) {
    assert.equal(parseCode(input), null, input);
  }
});

test("links to the problemset", () => {
  assert.equal(problemUrl("1600F2"), "https://codeforces.com/problemset/problem/1600/F2");
});

test("keeps the contest and index for live problem links", () => {
  assert.equal(problemUrl("1600F2", true), "https://codeforces.com/contest/1600/problem/F2");
});
