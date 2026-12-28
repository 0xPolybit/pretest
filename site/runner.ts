import type { Finished } from "./judge.ts";

const OUTPUT_LIMIT = 64 * 1024;

self.onmessage = ({ data }: MessageEvent<{ source: string; input: string }>) => {
  let stdout = "";
  let end: Finished["end"] = "exited";
  const print = (...values: unknown[]) => {
    stdout += `${values.join(" ")}\n`;
    if (stdout.length > OUTPUT_LIMIT) {
      end = "outputLimit";
      throw new Error("Output limit exceeded");
    }
  };
  // Just enough of Node for code that reads all its input, as the installed app runs it.
  const require = () => ({ readFileSync: () => data.input });
  let stderr = "";
  const start = performance.now();
  try {
    new Function("require", "console", data.source)(require, { log: print });
  } catch (error) {
    stderr = String(error);
    if (end === "exited") end = "crashed";
  }
  const finished: Finished = { stdout: stdout.slice(0, OUTPUT_LIMIT), stderr, ms: performance.now() - start, end };
  self.postMessage(finished);
};

self.postMessage("ready");
