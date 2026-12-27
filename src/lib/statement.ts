import DOMPurify from "dompurify";
import renderMath from "katex/contrib/auto-render";
import type { TestInput } from "./tests.ts";

export type Statement = {
  title: string;
  timeLimit: string;
  timeLimitMs: number;
  memoryLimit: string;
  /** Set only when the problem reads or writes a file instead of stdin and stdout. */
  files: string | null;
  /** Missing until Codeforces rates the problem, usually a few days after its contest. */
  rating: string | null;
  tags: string[];
  html: string;
  samples: TestInput[];
};

function preText(pre: Element): string {
  const lines = pre.querySelectorAll(".test-example-line");
  if (lines.length > 0) return [...lines].map((l) => `${l.textContent}\n`).join("");
  const copy = pre.cloneNode(true) as Element;
  for (const br of copy.querySelectorAll("br")) br.replaceWith("\n");
  return `${copy.textContent!.trim()}\n`;
}

/** Splits a Codeforces problem page into what the app shows. The HTML is sanitized. */
export function parseStatement(page: string): Statement {
  const document = new DOMParser().parseFromString(page, "text/html");
  const root = document.querySelector(".problem-statement");
  if (!root) throw new Error("This page has no problem statement.");

  const limit = (selector: string) => {
    const element = root.querySelector(`.header ${selector}`);
    element?.querySelector(".property-title")?.remove();
    return element?.textContent?.trim() ?? "";
  };
  // Codeforces lists the rating as one more tag, such as "*1100".
  const tagText = (element: Element) => element.textContent!.trim().replace(/^\*/, "");
  const difficulty = document.querySelector('.tag-box[title="Difficulty"]');
  const tags = [...document.querySelectorAll(".tag-box")].filter((t) => t !== difficulty).map(tagText);

  const title = (root.querySelector(".header .title")?.textContent ?? "").replace(/^\s*[A-Z]\d*\.\s*/, "").trim();
  const timeLimit = limit(".time-limit");
  const memoryLimit = limit(".memory-limit").replace("megabytes", "MB");
  const files = [limit(".input-file"), limit(".output-file")].filter((f) => f && !/^(standard |std)(in|out)/.test(f));
  root.querySelector(".header")?.remove();

  const expected = [...root.querySelectorAll(".sample-tests .output pre")].map(preText);
  const samples = [...root.querySelectorAll(".sample-tests .input pre")].map((pre, i) => ({
    input: preText(pre),
    expected: expected[i] ?? "",
  }));

  for (const img of root.querySelectorAll("img")) {
    img.setAttribute("src", new URL(img.getAttribute("src") ?? "", "https://codeforces.com").href);
  }
  for (const link of root.querySelectorAll("a[href]")) {
    link.setAttribute("href", new URL(link.getAttribute("href")!, "https://codeforces.com").href);
  }
  const clean = DOMPurify.sanitize(root.innerHTML, {
    RETURN_DOM: true,
    FORBID_TAGS: ["style", "form", "input", "button", "video", "audio"],
    FORBID_ATTR: ["id"],
  }) as HTMLElement;
  renderMath(clean, {
    delimiters: [
      { left: "$$$$$$", right: "$$$$$$", display: true },
      { left: "$$$", right: "$$$", display: false },
    ],
    throwOnError: false,
  });

  return {
    title,
    timeLimit,
    timeLimitMs: (Number.parseFloat(timeLimit) || 0) * 1000,
    memoryLimit,
    files: files.length > 0 ? files.join(" / ") : null,
    rating: difficulty && tagText(difficulty),
    tags,
    html: clean.innerHTML,
    samples,
  };
}
