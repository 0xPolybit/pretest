import { javascript } from "@codemirror/lang-javascript";
import { history } from "@codemirror/commands";
import { Prec, Transaction } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { editorTheme } from "../src/lib/editor-theme.ts";
import { isFailure, summarize, type TestInput, type TestResult, VERDICT_LABEL } from "../src/lib/tests.ts";
import { edits } from "./edits.ts";
import { runTest } from "./judge.ts";
import { COMMANDS } from "./languages.ts";

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

function el(tag: string, className = "", ...children: (Node | string)[]) {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
}

function icon(name: string, className = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", className);
  svg.append(document.createElementNS("http://www.w3.org/2000/svg", "use"));
  svg.firstElementChild!.setAttribute("href", `#i-${name}`);
  return svg;
}

// The editor and its pretests

const solution = (step: string, answer: string, count = "if (s[i - 1] !== s[i]) pieces++;") => `const [t, ...strings] = require("fs")
  .readFileSync(0, "utf8")
  .split("\\n");

for (const s of strings.slice(0, Number(t))) {
  let pieces = 1;
  for (let i = 1; i < s.length; ${step}) {
    ${count}
  }
${answer}
}
`;
const FIXED = `  // One "01" border can stay uncut.
  if (s.includes("01")) pieces--;
  console.log(pieces);`;
const VERSIONS: Record<string, string> = {
  pass: solution("i++", FIXED),
  wrong: solution("i++", "  console.log(pieces);"),
  slow: solution("", FIXED),
  crash: solution("i++", FIXED, "if (s[i - 1] !== s[i].next.value) pieces++;"),
};

type Test = TestInput & { custom: boolean };
const tests: Test[] = [
  { input: "6\n11010\n00000000\n1\n10\n0001111\n0110\n", expected: "3\n1\n1\n2\n1\n2\n", custom: false },
  { input: "2\n0101\n10\n", expected: "3\n2\n", custom: true },
];
let results: (TestResult | undefined)[] = [];
let selected = 0;
let running: { index: number; controller: AbortController } | null = null;
let stale = false;
/** Raised to stop the code being written, by the next version or by the visitor typing. */
let writing: AbortController | null = null;

const editor = new EditorView({
  parent: $("#editor"),
  doc: VERSIONS.wrong,
  extensions: [
    editorTheme,
    Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => (start(), true) }])),
    basicSetup,
    // Everything `write` does is one step to undo. Only its changes have no user event.
    history({ joinToEvent: (transaction) => !transaction.annotation(Transaction.userEvent) }),
    javascript(),
    EditorView.contentAttributes.of({ "aria-label": "Source code", spellcheck: "false" }),
    EditorView.updateListener.of(({ docChanged, transactions }) => {
      if (docChanged && transactions.some((t) => t.annotation(Transaction.userEvent))) writing?.abort();
      if (!docChanged || stale) return;
      stale = true;
      render();
    }),
  ],
});

function lamp(index: number) {
  if (running?.index === index) return el("span", "spinner");
  const verdict = results[index]?.verdict;
  if (!verdict) return icon("idle");
  if (verdict === "passed") return icon("pass", "good pop");
  if (verdict === "finished") return icon("none", "pop");
  return verdict === "timeLimit" ? icon("slow", "slow pop") : icon("fail", "bad pop");
}

function output(text: string, wrongLine?: number | null) {
  const lines = text.trimEnd().split("\n");
  while (wrongLine && lines.length < wrongLine) lines.push("");
  return el("div", "lines", ...lines.map((line, i) => el("div", i + 1 === wrongLine ? "marked" : "", line || " ")));
}

/** Drawn again on every change except typing in a pretest, which would lose the caret. */
function render() {
  const result = results[selected];
  const test = tests[selected];
  $("#tests").classList.toggle("stale", stale);

  $(".tabs").replaceChildren(
    ...tests.map((_, i) => {
      const tab = el("button", "", lamp(i), String(i + 1));
      const verdict = results[i]?.verdict;
      tab.setAttribute("role", "tab");
      tab.setAttribute("type", "button");
      tab.setAttribute("aria-label", `Pretest ${i + 1}${verdict ? `, ${VERDICT_LABEL[verdict]}` : ""}`);
      tab.setAttribute("aria-selected", String(i === selected));
      tab.tabIndex = i === selected ? 0 : -1;
      return tab;
    }),
  );

  for (const field of ["input", "expected"] as const) {
    const block = $(`[data-block=${field}]`);
    if (!test.custom) {
      block.replaceChildren(output(test[field], field === "expected" ? result?.wrongLine : null));
      continue;
    }
    const area = el("textarea") as HTMLTextAreaElement;
    area.value = test[field];
    area.spellcheck = false;
    area.setAttribute("aria-label", field === "input" ? "Input" : "Expected output");
    area.oninput = () => {
      test[field] = area.value;
      results[selected] = undefined;
      renderResult();
    };
    block.replaceChildren(area);
  }
  renderResult();

  const button = $("#run");
  button.querySelector("use")!.setAttribute("href", running ? "#i-stop" : "#i-play");
  button.querySelector("span")!.textContent = running ? "Stop" : "Run";
}

function renderResult() {
  const result = results[selected];
  $(".tabs").children[selected].firstElementChild!.replaceWith(lamp(selected));
  $(".time").textContent = result ? `${result.timeMs} ms` : "";
  const parts: Node[] = [];
  if (result) {
    if (isFailure(result.verdict) && result.verdict !== "wrongAnswer") {
      parts.push(el("p", "bad", VERDICT_LABEL[result.verdict]));
    }
    if (result.stdout) parts.push(output(result.stdout, result.wrongLine));
    if (result.stderr) parts.push(output(result.stderr));
  }
  $("[data-block=output]").replaceChildren(...parts);

  const summary = summarize(Array.from(tests, (_, i) => results[i]));
  const status = $(".status");
  const text = running ? `Running on pretest ${running.index + 1}` : (summary?.text ?? "");
  if (status.textContent !== text) status.replaceChildren(el("span", "enter", text));
  status.dataset.tone = running || stale ? "" : summary?.tone;
}

async function run() {
  const controller = new AbortController();
  const source = editor.state.doc.toString();
  results = [];
  stale = false;
  let failed = false;
  try {
    for (const [index, { input, expected }] of [...tests].entries()) {
      running = { index, controller };
      render();
      const result = await runTest(source, input, expected, controller.signal);
      if (!result) break;
      results[index] = result;
      if (isFailure(result.verdict) && !failed) {
        failed = true;
        selected = index;
      }
    }
    running = null;
    render();
    const { tone } = $(".status").dataset;
    if (tone === "good" || tone === "bad") {
      $("#tests").animate(
        { boxShadow: [`0 0 0 1.5px var(--${tone === "good" ? "success" : "destructive"})`, "0 0 0 1.5px transparent"] },
        { duration: 900, easing: "ease-out" },
      );
    }
  } catch (error) {
    running = null;
    render();
    $(".status").textContent = (error as Error).message;
  }
}

let finished = Promise.resolve();
const start = () => {
  // A version being written runs by itself when it is complete.
  if (!running && !writing) finished = run();
};

$("#run").onclick = () => (running ? running.controller.abort() : start());
$("#add").onclick = () => {
  if (running) return;
  tests.push({ input: "", expected: "", custom: true });
  selected = tests.length - 1;
  render();
  $("[data-block=input] textarea").focus();
};
$(".tabs").onclick = ({ target }) => {
  const tab = (target as Element).closest("[role=tab]");
  if (!tab) return;
  selected = [...$(".tabs").children].indexOf(tab);
  render();
};
$(".tabs").onkeydown = ({ key }) => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[key];
  if (!step) return;
  selected = (selected + step + tests.length) % tests.length;
  render();
  ($(".tabs").children[selected] as HTMLElement).focus();
};

/** Edits the code the way a person would: the cursor deletes and types only what differs. */
async function write(target: string, { signal }: AbortController) {
  const changes = edits(editor.state.doc.toString(), target);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    editor.dispatch({ changes });
    return;
  }
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  let moved = 0;
  for (const { from, to, insert } of changes) {
    const start = from + moved;
    moved += insert.length - (to - from);
    let end = to + start - from;
    const { scrollDOM } = editor;
    scrollDOM.scrollTop = editor.lineBlockAt(start).top - scrollDOM.clientHeight / 2;
    // Long edits take bigger steps, so none lasts much more than a second.
    for (const step = Math.ceil((end - start) / 40); end > start; await wait(28)) {
      if (signal.aborted) return;
      const next = Math.max(start, end - step);
      editor.dispatch({ changes: { from: next, to: end }, selection: { anchor: next } });
      end = next;
    }
    for (let typed = 0, step = Math.ceil(insert.length / 40); typed < insert.length; typed += step, await wait(28)) {
      if (signal.aborted) return;
      const text = insert.slice(typed, typed + step);
      editor.dispatch({ changes: { from: start + typed, insert: text }, selection: { anchor: start + typed + text.length } });
    }
    await wait(180);
    if (signal.aborted) return;
  }
}

for (const button of document.querySelectorAll<HTMLElement>("[data-load]")) {
  button.onclick = async () => {
    running?.controller.abort();
    writing?.abort();
    const mine = new AbortController();
    writing = mine;
    $("#editor").classList.add("writing");
    if (matchMedia("(max-width: 860px)").matches) $(".code").scrollIntoView({ behavior: "smooth" });
    await write(VERSIONS[button.dataset.load!], mine);
    if (writing !== mine) return;
    writing = null;
    $("#editor").classList.remove("writing");
    if (mine.signal.aborted) return;
    // Let the stopped run finish first.
    await finished;
    start();
  };
}

render();
// Shows a verdict before anyone has to click.
setTimeout(() => results.length === 0 && !stale && start(), 900);

// Choices that change a preview

function choices(host: string, names: string[], show: (index: number) => void) {
  const buttons = names.map((name, i) => {
    const button = el("button", "", name) as HTMLButtonElement;
    button.type = "button";
    button.onclick = () => choose(i);
    return button;
  });
  const choose = (index: number) => {
    buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    show(index);
  };
  $(host).replaceChildren(...buttons);
  choose(0);
}

choices("#languages", COMMANDS.map((c) => c.name), (index) =>
  $("#command").replaceChildren(...COMMANDS[index].steps.map((step) => el("span", "enter", step))),
);

const SNAPSHOTS = [
  { when: "2 minutes ago", code: ["for (auto &[l, r] : segments) {", "  if (l > end) ans++, end = r;", "}"], changed: 1 },
  { when: "25 minutes ago", code: ["for (auto &[l, r] : segments) {", "  if (l >= end) ans++, end = r;", "}"], changed: 1 },
  { when: "Yesterday", code: ["sort(segments.begin(), segments.end());", "for (auto &[l, r] : segments) {", "}"], changed: 0 },
];
choices("#snapshots", SNAPSHOTS.map((s) => s.when), (index) => {
  const { code, changed } = SNAPSHOTS[index];
  $("#snapshot").replaceChildren(...code.map((line, i) => el("span", i === changed ? "enter changed" : "", line)));
});

// Six months of made-up activity, ending today

const DAY = 86_400_000;
const today = new Date();
const mondayOffset = (today.getDay() + 6) % 7;
const cells = 25 * 7 + mondayOffset + 1;
const noise = (n: number) => Math.abs(Math.sin(n * 127.1) * 43758.5453) % 1;
$("#days").replaceChildren(
  ...Array.from({ length: cells }, (_, i) => {
    const busy = noise(i) * (0.45 + 0.75 * noise(Math.floor(i / 9) + 500));
    const count = i > cells - 9 ? 1 + Math.floor(noise(i) * 4) : busy > 0.3 ? Math.ceil((busy - 0.3) * 6) : 0;
    const cell = el("i");
    cell.dataset.count = String(count);
    cell.dataset.level = String(Math.min(4, count));
    cell.dataset.date = new Date(today.getTime() - (cells - 1 - i) * DAY).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" });
    cell.style.setProperty("--week", String(Math.floor(i / 7)));
    return cell;
  }),
);
const showDay = (cell: Element) => {
  const { count, date } = (cell as HTMLElement).dataset;
  if (count) $("#day").textContent = `${date}: ${count === "0" ? "no" : count} submission${count === "1" ? "" : "s"}`;
};
showDay($("#days").lastElementChild!);
$("#days").onpointerover = ({ target }) => showDay(target as Element);

// Example rounds at Codeforces' usual start time, 14:35 UTC

const time = new Intl.DateTimeFormat("en", { weekday: "short", hour: "numeric", minute: "2-digit" });
$("#rounds").replaceChildren(
  ...["Codeforces Round, Div. 2", "Educational Round", "Codeforces Round, Div. 3"].map((name, i) => {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 1 + i * 2, 14, 35));
    return el("li", "", el("span", "", name), el("time", "", time.format(start)), ...(i === 0 ? [el("span", "good", icon("pass"), "Registered")] : []));
  }),
);
$("#zone").textContent = `Example rounds, shown in ${Intl.DateTimeFormat().resolvedOptions().timeZone.replaceAll("_", " ")} time.`;

// Themes

for (const button of document.querySelectorAll<HTMLElement>("[data-theme]")) {
  button.onclick = () => {
    const apply = () => {
      document.documentElement.className = button.dataset.theme!;
      for (const other of document.querySelectorAll("[data-theme]")) other.setAttribute("aria-pressed", String(other === button));
      $<HTMLMetaElement>("meta[name=theme-color]").content = getComputedStyle(document.body).backgroundColor;
    };
    if (document.startViewTransition) document.startViewTransition(apply);
    else apply();
  };
}

// The releases page remains the fallback if GitHub does not return a package.

fetch("https://api.github.com/repos/0xPolybit/pretest/releases/latest")
  .then((response) => response.json())
  .then(({ assets }: { assets: { browser_download_url: string }[] }) => {
    for (const [platform, suffix] of [
      ["windows", "_x64-setup.exe"],
      ["debian", "_amd64.deb"],
      ["arch", "-x86_64.pkg.tar.zst"],
    ]) {
      const asset = assets.find((item) => item.browser_download_url.endsWith(suffix));
      if (!asset) continue;
      for (const link of document.querySelectorAll<HTMLAnchorElement>(`[data-download="${platform}"]`)) {
        link.href = asset.browser_download_url;
        link.addEventListener("click", () => $("#download").scrollIntoView({
          block: "center",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        }));
      }
    }
  })
  .catch(() => {});
