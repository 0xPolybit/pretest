/** Test cases, verdicts and the plain-text formats they are shared in. */

export type TestInput = { input: string; expected: string };
export type TestCase = TestInput & { id: string; custom: boolean };

export type Verdict = "passed" | "wrongAnswer" | "runtimeError" | "timeLimit" | "outputLimit" | "finished";

export type TestResult = {
  verdict: Verdict;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timeMs: number;
  memoryKb: number;
  wrongLine: number | null;
};

export const VERDICT_LABEL: Record<Verdict, string> = {
  passed: "Passed",
  wrongAnswer: "Wrong answer",
  runtimeError: "Runtime error",
  timeLimit: "Time limit exceeded",
  outputLimit: "Output limit exceeded",
  finished: "No expected output",
};

export const isFailure = (verdict: Verdict) => verdict !== "passed" && verdict !== "finished";

/** The run in one line, worded the way Codeforces words it. */
export function summarize(results: (TestResult | undefined)[]): { text: string; tone: "good" | "bad" | "neutral" } | null {
  const failed = results.findIndex((r) => r && isFailure(r.verdict));
  if (failed >= 0) return { text: `${VERDICT_LABEL[results[failed]!.verdict]} on pretest ${failed + 1}`, tone: "bad" };
  const done = results.filter((r) => r !== undefined);
  if (done.length === 0) return null;
  const passed = done.filter((r) => r.verdict === "passed").length;
  if (passed === results.length) return { text: "Pretests passed", tone: "good" };
  if (passed > 0) return { text: `${passed} of ${results.length} pretests passed`, tone: "neutral" };
  return { text: "Finished", tone: "neutral" };
}

export function formatMemory(kb: number): string {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

export function formatTest({ input, expected }: TestInput): string {
  return `Input:\n${input.trimEnd()}\n\nExpected:\n${expected.trimEnd()}\n`;
}

export function formatReport(language: string, tests: TestCase[], results: Record<string, TestResult>): string {
  const blocks = tests.flatMap((test, i) => {
    const r = results[test.id];
    if (!r) return [];
    const parts = [
      `Pretest ${i + 1}: ${VERDICT_LABEL[r.verdict]}, ${r.timeMs} ms, ${formatMemory(r.memoryKb)}`,
      formatTest(test).trimEnd(),
      `Output:\n${r.stdout.trimEnd()}`,
    ];
    if (r.stderr.trim()) parts.push(`Errors:\n${r.stderr.trimEnd()}`);
    return parts.join("\n\n");
  });
  return [language, ...blocks].join("\n\n") + "\n";
}

const lineEnded = (text: string) => (text.trim() ? `${text.replace(/\r\n?/g, "\n").trimEnd()}\n` : "");

/**
 * Reads tests from JSON (`[{ input, expected }]`, or CP Ally's `expectedOutput`)
 * or from text with `Input:` and `Expected:` or `Output:` headings.
 */
export function parseTests(text: string): TestInput[] {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return parseTextTests(text);
  }
  return [json].flat().flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const { input, expected, expectedOutput } = item as Record<string, unknown>;
    const output = expected ?? expectedOutput ?? "";
    if (typeof input !== "string" || typeof output !== "string") return [];
    return { input: lineEnded(input), expected: lineEnded(output) };
  });
}

function parseTextTests(text: string): TestInput[] {
  const tests: TestInput[] = [];
  let section: keyof TestInput | null = null;
  for (const line of text.split(/\r\n?|\n/)) {
    const heading = /^\s*(input|expected(?: output)?|output)\s*(?::(.*))?$/i.exec(line);
    if (heading) {
      section = heading[1].toLowerCase() === "input" ? "input" : "expected";
      if (section === "input" || tests.length === 0) tests.push({ input: "", expected: "" });
      if (heading[2]?.trim()) tests.at(-1)![section] += `${heading[2].trim()}\n`;
    } else if (section) {
      tests.at(-1)![section] += `${line}\n`;
    }
  }
  return tests
    .map((t) => ({ input: lineEnded(t.input), expected: lineEnded(t.expected) }))
    .filter((t) => t.input || t.expected);
}
