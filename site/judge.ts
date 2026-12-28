import type { TestResult, Verdict } from "../src/lib/tests.ts";

const TIME_LIMIT = 2000;

const lines = (text: string) => text.trimEnd().split(/\r?\n/).map((line) => line.trimEnd());

/** First line, from 1, that differs. Trailing whitespace is ignored, as in `judge.rs`. */
export function firstDifference(actual: string, expected: string): number | null {
  const a = lines(actual);
  const b = lines(expected);
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i + 1;
  return null;
}

export type Finished = { stdout: string; stderr: string; ms: number; end: "exited" | "crashed" | "outputLimit" };

/** Runs JavaScript in a worker of its own, so an endless loop can be stopped. */
export function runTest(source: string, input: string, expected: string, signal: AbortSignal): Promise<TestResult | null> {
  const worker = new Worker(new URL("./runner.ts", import.meta.url), { type: "module" });
  let timer = 0;
  return new Promise<TestResult | null>((resolve, reject) => {
    const result = (verdict: Verdict, ms: number, out?: Finished) =>
      resolve({
        verdict,
        stdout: out?.stdout ?? "",
        stderr: out?.stderr ?? "",
        exitCode: verdict === "runtimeError" ? 1 : null,
        timeMs: Math.ceil(ms),
        memoryKb: 0,
        wrongLine: verdict === "wrongAnswer" ? firstDifference(out!.stdout, expected) : null,
      });
    signal.addEventListener("abort", () => resolve(null));
    worker.onerror = () => reject(new Error("The demo could not start. Reload the page and try again."));
    worker.onmessage = ({ data }: MessageEvent<"ready" | Finished>) => {
      if (data === "ready") {
        // The clock starts here, so loading the worker does not count.
        timer = window.setTimeout(() => result("timeLimit", TIME_LIMIT), TIME_LIMIT);
        worker.postMessage({ source, input });
      } else if (data.end === "outputLimit") result("outputLimit", data.ms, data);
      else if (data.end === "crashed") result("runtimeError", data.ms, data);
      else if (!expected.trim()) result("finished", data.ms, data);
      else result(firstDifference(data.stdout, expected) === null ? "passed" : "wrongAnswer", data.ms, data);
    };
  }).finally(() => {
    clearTimeout(timer);
    worker.terminate();
  });
}
