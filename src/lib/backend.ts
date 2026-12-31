import { Channel, invoke } from "@tauri-apps/api/core";
import { splitCode } from "./code.ts";
import { type Contest, contestProblems } from "./contests.ts";
import { type Submission, submissionStats } from "./profile.ts";
import { read } from "./settings.ts";
import type { TestInput, TestResult } from "./tests.ts";

/** The empty editor. It has no problem code, so its contents live in localStorage. */
export const SCRATCH = "scratch";

export const fetchProblem = (code: string, refresh: boolean, contestPage = false) =>
  invoke<string>("fetch_problem", { code, refresh, contestPage });

export async function loadSource(code: string, language: string): Promise<string | null> {
  if (code === SCRATCH) return localStorage.getItem(`scratch-${language}`);
  return invoke("load_source", { code, language });
}

export async function saveSource(code: string, language: string, source: string): Promise<void> {
  if (code === SCRATCH) localStorage.setItem(`scratch-${language}`, source);
  else await invoke("save_source", { code, language, source });
}

export async function loadTests(code: string): Promise<TestInput[]> {
  if (code === SCRATCH) return read("scratch-tests", [{ input: "", expected: "" }]);
  return invoke("load_tests", { code });
}

export async function saveTests(code: string, tests: TestInput[]): Promise<void> {
  if (code === SCRATCH) localStorage.setItem("scratch-tests", JSON.stringify(tests));
  else await invoke("save_tests", { code, tests });
}

export async function takeSnapshot(code: string, language: string): Promise<void> {
  if (code !== SCRATCH) await invoke("take_snapshot", { code, language });
}

export const listSnapshots = (code: string, language: string) => invoke<number[]>("list_snapshots", { code, language });
export const readSnapshot = (code: string, language: string, stamp: number) =>
  invoke<string>("read_snapshot", { code, language, stamp });

export const clearCache = (cache: "problems" | "code") => invoke<void>("clear_cache", { cache });
export const exportFile = (name: string, content: string) => invoke<boolean>("export_file", { name, content });
export const openLogs = () => invoke<void>("open_logs");
export const canInstallUpdate = () => invoke<boolean>("can_install_update");
export const checkUpdate = () => invoke<string | null>("check_update");
export const installUpdate = (version: string) => invoke<void>("install_update", { version });

export type Tool = {
  id: string;
  name: string;
  languages: string[];
  path: string | null;
  available: boolean;
  custom: boolean;
};

export const toolchain = () => invoke<Tool[]>("toolchain");
export const configureTool = (id: string, reset: boolean) => invoke<Tool[]>("configure_tool", { id, reset });

type RunEvent = { type: "started"; index: number } | { type: "finished"; index: number; result: TestResult };
type Outcome = { type: "completed" } | { type: "stopped" } | { type: "compileError"; log: string };

export function runTests(
  options: { language: string; source: string; tests: TestInput[]; timeLimitMs: number; outputLimit: number },
  onEvent: (event: RunEvent) => void,
): Promise<Outcome> {
  return invoke("run", { ...options, onEvent: new Channel<RunEvent>(onEvent) });
}

export const stopRun = () => invoke<void>("stop");

const fetchJson = <T>(url: string) => invoke<T>("fetch_json", { url });

async function codeforces<T>(method: string, params: Record<string, string>): Promise<T> {
  const response = await fetchJson<{ status: string; comment?: string; result: T }>(
    `https://codeforces.com/api/${method}?${new URLSearchParams(params)}`,
  );
  if (response.status !== "OK") throw response.comment ?? "Codeforces could not answer that request.";
  return response.result;
}

export const fetchContests = () => codeforces<Contest[]>("contest.list", { gym: "false" });

export async function fetchContestProblems(contest: number) {
  return contestProblems(await invoke<string>("fetch_contest", { contest }), contest);
}

export const fetchRegistrants = (contest: number, page: number) =>
  invoke<string>("fetch_registrants", { contest, page });

type User = {
  handle: string;
  rank?: string;
  maxRank?: string;
  rating?: number;
  maxRating?: number;
  country?: string;
  organization?: string;
  titlePhoto: string;
};
export type Profile = User & ReturnType<typeof submissionStats> & { history: Submission[] };

export function fetchSubmissions(handle: string) {
  return codeforces<Submission[]>("user.status", { handle, from: "1", count: "10000" });
}

export async function fetchProfile(handle: string): Promise<Profile> {
  const [user] = await codeforces<User[]>("user.info", { handles: handle });
  const submissions = await fetchSubmissions(handle);
  return { ...user, history: submissions, ...submissionStats(submissions, Date.now() / 1000) };
}

export async function fetchProblemSubmissions(handle: string, code: string) {
  const { contest, index } = splitCode(code);
  const submissions = await codeforces<Submission[]>("contest.status", { contestId: contest, handle });
  return submissions.filter((s) => s.problem.index === index && s.problem.contestId === Number(contest));
}

export async function fetchSubmissionSource(contest: number, submission: number) {
  const html = await invoke<string>("fetch_submission", { contest, submission });
  const source = new DOMParser().parseFromString(html, "text/html").querySelector("pre#program-source-text")?.textContent;
  if (!source?.trim()) throw new Error("Codeforces did not show the source code.");
  return source;
}

export type Sheet = { name: string; url: string };

export async function fetchSheets(code: string): Promise<Sheet[]> {
  const { sheets } = await fetchJson<{ sheets?: Sheet[] }>(
    `https://cp-ally-ide.vercel.app/api/problem-sheets?code=${code}`,
  );
  return (sheets ?? []).filter((s) => s.url.startsWith("https://"));
}

/** The newer version's tag, or null when this one is current. */
export async function findUpdate(current: string): Promise<string | null> {
  const { tag_name: tag } = await fetchJson<{ tag_name?: string }>(
    "https://api.github.com/repos/0xPolybit/pretest/releases/latest",
  );
  if (!tag) return null;
  return tag.replace(/^v/, "").localeCompare(current, "en", { numeric: true }) > 0 ? tag : null;
}
