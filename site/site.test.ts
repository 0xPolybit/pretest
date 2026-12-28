import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { edits } from "./edits.ts";
import { firstDifference } from "./judge.ts";
import { COMMANDS } from "./languages.ts";

test("comparison ignores trailing space and finds the first different line", () => {
  assert.equal(firstDifference("1 2 \r\n3\n\n", "1 2\n3"), null);
  assert.equal(firstDifference("1\n2", "1\n3"), 2);
  assert.equal(firstDifference("1", "1\n2"), 2);
  assert.equal(firstDifference("", "1"), 1);
});

test("edits turn one text into the other and leave shared lines alone", () => {
  const apply = (text: string, after: string) =>
    edits(text, after).reduceRight((t, { from, to, insert }) => t.slice(0, from) + insert + t.slice(to), text);
  const samples = ["", "\n", "a", "a\nb\nc", "a\nc", "x\na\nb2\nc\n", "b\nc\na", "}\n}\n\n}", "a\nb\nc\nd\n"];
  for (const before of samples) for (const after of samples) assert.equal(apply(before, after), after);
  assert.deepEqual(edits("a\nf(i++)\nb\nd", "a\nf()\nb\nc\nd"), [
    { from: 4, to: 7, insert: "" },
    { from: 10, to: 10, insert: "\nc" },
  ]);
});

test("the commands on the page are the ones the app runs", () => {
  const rust = readFileSync(new URL("../src-tauri/src/languages.rs", import.meta.url), "utf8");
  const words = (list: string) =>
    [...list.matchAll(/"([^"]*)"|\b(EXE|STACK)\b/g)].map(([, word, name]) =>
      name === "EXE" ? "main.exe" : name === "STACK" ? "-Wl,--stack=268435456" : word.split("|")[0],
    );
  const app = [...rust.matchAll(/^ {4}lang\("(\w+)", "[^"]+", &\[(.*?)\], &\[(.*?)\]\),/gm)].map(([, id, compile, run]) => ({
    id,
    steps: [words(compile), words(run)].filter((step) => step.length > 0).map((step) => step.join(" ")),
  }));
  assert.deepEqual(COMMANDS.map(({ id, steps }) => ({ id, steps })), app);
});
