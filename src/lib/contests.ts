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

export function contestDetails(name: string) {
  const divisions = [...name.matchAll(/\bdiv\.?\s*(\d+)\b/gi)].map((match) => `Div. ${match[1]}`);
  const title = name.replace(/\s*\(Div\.?\s*\d+(?:\s*[+&]\s*Div\.?\s*\d+)*\)/gi, "").trim();
  return { title: title || name, divisions };
}

export type ContestProblem = { code: string; index: string; name: string };

export function contestProblems(html: string, contest: number): ContestProblem[] {
  const template = document.createElement("template");
  template.innerHTML = html;
  const problems = new Map<string, ContestProblem>();
  for (const row of template.content.querySelectorAll<HTMLTableRowElement>("table.problems tr")) {
    const index = row.cells[0]?.textContent?.trim();
    if (!index || !/^[A-Z][A-Z0-9]{0,2}$/.test(index)) continue;
    const path = `/contest/${contest}/problem/${index}`;
    const name = row.cells[1]?.querySelector(`a[href="${path}"]`)?.textContent?.trim();
    if (name) problems.set(index, { code: `${contest}${index}`, index, name });
  }
  return [...problems.values()];
}

export function registrationPage(html: string, handle: string, page: number) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const root = template.content;
  // Only participant rows count. Other parts of the page may link to the same profile.
  const table = root.querySelector("table.registrants");
  if (!table) return "unknown";
  const links = table.querySelectorAll('td a[href^="/profile/"]');
  for (const link of links) {
    if (link.getAttribute("href")?.toLowerCase() === `/profile/${handle.toLowerCase()}`) return "registered";
  }
  if (!links.length) return table.querySelector("td")?.textContent?.trim() === "No participants" ? "absent" : "unknown";
  const pagination = root.querySelector(".pagination");
  if (!pagination) return "absent";
  const pages = [...pagination.querySelectorAll("[pageindex]")].map((el) => Number(el.getAttribute("pageindex")));
  if (!pages.includes(page)) return "unknown";
  return pages.some((index) => index > page) ? "next" : "absent";
}
