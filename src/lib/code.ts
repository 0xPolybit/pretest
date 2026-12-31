/** Problem codes: contest id plus index, for example `1971D` or `1600F2`. */

const CODE = /^(\d{1,6})\s*[/-]?\s*([a-z][a-z0-9]{0,2})$/i;
const LINK = /(?:contest\/(\d{1,6})\/problem|problemset\/problem\/(\d{1,6}))\/([a-z][a-z0-9]{0,2})(?![a-z0-9])/i;

/** Accepts a code, a Codeforces link or a `pretest://problem/…` link. */
export function parseCode(text: string): string | null {
  const input = text.trim().replace(/^pretest:\/\/problem\//i, "").replace(/\/$/, "");
  const link = LINK.exec(input);
  if (link) return ((link[1] ?? link[2]) + link[3]).toUpperCase();
  const code = CODE.exec(input);
  return code ? (code[1] + code[2]).toUpperCase() : null;
}

export function splitCode(code: string): { contest: string; index: string } {
  const contest = /^\d+/.exec(code)![0];
  return { contest, index: code.slice(contest.length) };
}

export function problemUrl(code: string, contestPage = false): string {
  const { contest, index } = splitCode(code);
  if (contestPage) return `https://codeforces.com/contest/${contest}/problem/${index}`;
  return `https://codeforces.com/problemset/problem/${contest}/${index}`;
}
