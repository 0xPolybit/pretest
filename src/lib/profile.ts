/** Statistics from a user's Codeforces submissions. */

export type Submission = {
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
  // Today still counts as open until it ends.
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
