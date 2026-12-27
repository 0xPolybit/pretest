export type Submission = {
  id: number;
  programmingLanguage: string;
  creationTimeSeconds: number;
  verdict?: string;
  contestId?: number;
  problem: { contestId?: number; index: string; name: string };
};

/** user.status returns newest first. An acceptance anywhere overrides later retries. */
export function latestUnsolved(submissions: Submission[]) {
  const solved = new Set<string>();
  const attempts = new Map<string, string>();
  for (const { problem, verdict } of submissions) {
    if (!problem.contestId || !verdict || verdict === "TESTING") continue;
    const code = `${problem.contestId}${problem.index}`;
    if (verdict === "OK") solved.add(code);
    else attempts.set(code, problem.name);
  }
  return [...attempts]
    .filter(([code]) => !solved.has(code))
    .slice(0, 5)
    .map(([code, title]) => ({ code, title }));
}

const DAY = 86_400;
export const WEEKS = 26;
export const PAGE_SIZE = 10;

export function activityDays(history: Submission[], nowSeconds: number) {
  const today = Math.floor(nowSeconds / DAY);
  const mondayOffset = (new Date(today * DAY * 1000).getUTCDay() + 6) % 7;
  const first = today - mondayOffset - (WEEKS - 1) * 7;
  const days = Array.from({ length: today - first + 1 }, (_, i) => ({
    start: (first + i) * DAY,
    submissions: [] as Submission[],
  }));
  for (const submission of history) {
    const index = Math.floor(submission.creationTimeSeconds / DAY) - first;
    days[index]?.submissions.push(submission);
  }
  return days;
}

export function submissionPage(history: Submission[], page: number) {
  const start = (page - 1) * PAGE_SIZE;
  return history.slice(start, start + PAGE_SIZE);
}

/** Streaks count consecutive UTC days with an accepted solution. */
export function submissionStats(submissions: Submission[], nowSeconds: number) {
  const accepted = submissions.filter((s) => s.verdict === "OK");
  const solved = new Set(accepted.map((s) => `${s.problem.contestId}${s.problem.index}`)).size;
  const days = new Set(accepted.map((s) => Math.floor(s.creationTimeSeconds / DAY)));
  let longestStreak = 0;
  for (const day of days) {
    if (days.has(day - 1)) continue;
    let length = 1;
    while (days.has(day + length)) length++;
    longestStreak = Math.max(longestStreak, length);
  }
  const today = Math.floor(nowSeconds / DAY);
  // A streak ending yesterday is still active until today ends in UTC.
  const last = days.has(today) ? today : today - 1;
  let currentStreak = 0;
  while (days.has(last - currentStreak)) currentStreak++;
  return { solved, submissions: submissions.length, currentStreak, longestStreak };
}

export function problemStatus(submissions: Submission[], index: string): "accepted" | "attempted" | null {
  const mine = submissions.filter((s) => s.problem.index === index);
  if (mine.some((s) => s.verdict === "OK")) return "accepted";
  return mine.length > 0 ? "attempted" : null;
}

// Codeforces includes compiler versions and target architectures in language names.
const languagePatterns: Record<string, RegExp> = {
  cpp17: /^(?:GNU |MS |Clang )?C\+\+/i,
  cpp20: /^(?:GNU |MS |Clang )?C\+\+/i,
  c11: /^(?:GNU |MS |Clang )?C(?!\+|#)(?:\d+)?\b/i,
  java: /^Java(?:\s|\d|$)/i,
  python: /^(?:Python|PyPy)\s*3/i,
  pypy: /^(?:Python|PyPy)\s*3/i,
  rust: /^Rust\b/i,
  go: /^Go(?:lang)?\b/i,
  javascript: /^(?:JavaScript|Node\.?js)\b/i,
  kotlin: /^Kotlin\b/i,
  csharp: /^(?:(?:Mono|MS) )?C#/i,
  php: /^PHP\b/i,
  ruby: /^Ruby\b/i,
  perl: /^Perl\b/i,
  scala: /^Scala\b/i,
};

export function latestMatchingSubmission(submissions: Submission[], language: string) {
  return submissions.find((s) => languagePatterns[language]?.test(s.programmingLanguage));
}
