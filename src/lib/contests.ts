export type Contest = {
  id: number;
  name: string;
  phase: string;
  startTimeSeconds?: number;
  durationSeconds: number;
};

export function contestSchedule(contests: Contest[], now: number) {
  const ongoing: Contest[] = [];
  const upcoming: Contest[] = [];
  for (const contest of contests) {
    const { phase, startTimeSeconds: start, durationSeconds } = contest;
    if (phase !== "BEFORE" && phase !== "CODING") continue;
    if (start === undefined) {
      (phase === "CODING" ? ongoing : upcoming).push(contest);
    } else if (start > now) {
      upcoming.push(contest);
    } else if (start + durationSeconds > now) {
      ongoing.push(contest);
    }
  }
  const byStart = (a: Contest, b: Contest) => (a.startTimeSeconds ?? Infinity) - (b.startTimeSeconds ?? Infinity);
  return { ongoing: ongoing.sort(byStart), upcoming: upcoming.sort(byStart) };
}
