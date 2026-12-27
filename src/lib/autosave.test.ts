import assert from "node:assert/strict";
import { test } from "node:test";
import { createAutosave } from "./autosave.ts";

test("starts immediately and waits for the latest edit before leaving", async () => {
  const saved: string[] = [];
  const file = createAutosave((error) => assert.fail(String(error)));
  file.schedule(async () => {
    saved.push("first");
  });
  file.schedule(async () => { saved.push("intermediate"); });
  file.schedule(async () => { saved.push("last"); });
  assert.deepEqual(saved, ["first"]);
  await file.flush();
  assert.deepEqual(saved, ["first", "last"]);
});

test("a failed older write does not strand a newer edit", async () => {
  const file = createAutosave((error) => assert.fail(String(error)));
  let saved = false;
  file.schedule(async () => { throw new Error("file busy"); });
  file.schedule(async () => { saved = true; });
  await file.flush();
  assert.equal(saved, true);
});

test("a failed autosave stays pending for a retry on close", async () => {
  const errors: unknown[] = [];
  const file = createAutosave((error) => errors.push(error));
  let attempts = 0;
  file.schedule(async () => {
    if (++attempts === 1) throw new Error("disk full");
  });
  await assert.rejects(file.flush(), /disk full/);
  await file.flush();
  assert.equal(attempts, 2);
  assert.equal(errors.length, 1);
});
