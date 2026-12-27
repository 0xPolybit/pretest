import {
  CheckCircleIcon,
  CircleIcon,
  CopyIcon,
  DotsThreeIcon,
  HourglassMediumIcon,
  MinusCircleIcon,
  PlusIcon,
  XCircleIcon,
} from "@phosphor-icons/react";
import { Fragment, type ReactNode, useEffect, useRef } from "react";
import { Group, Panel } from "react-resizable-panels";
import { cn } from "@/lib/cn";
import { usePanelLayout } from "@/lib/settings";
import {
  formatMemory,
  isFailure,
  summarize,
  type TestCase,
  type TestInput,
  type TestResult,
  VERDICT_LABEL,
} from "@/lib/tests";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "@/ui/menu";
import { Spinner } from "@/ui/spinner";
import { Button } from "@/ui/button";
import { Gutter } from "./Gutter";
import { IconButton } from "./IconButton";

/** Long outputs are cut on screen only. Copying gives all of it. */
const SHOWN_CHARS = 50_000;

export type RunState = {
  running: boolean;
  /** Test being executed, or null while compiling. */
  current: string | null;
  results: Record<string, TestResult>;
  compileError: string | null;
  /** The code changed after this run. */
  stale: boolean;
};

function Lamp({ result, active }: { result?: TestResult; active: boolean }) {
  if (active) return <Spinner className="size-4 text-brand" />;
  if (!result) return <CircleIcon className="text-muted-foreground" />;
  if (result.verdict === "passed") return <CheckCircleIcon className="text-success motion-safe:animate-pop" weight="fill" />;
  if (result.verdict === "finished") return <MinusCircleIcon className="text-muted-foreground motion-safe:animate-pop" weight="fill" />;
  if (result.verdict === "timeLimit") return <HourglassMediumIcon className="text-warning motion-safe:animate-pop" weight="fill" />;
  return <XCircleIcon className="text-destructive motion-safe:animate-pop" weight="fill" />;
}

const TONES = { good: "text-success", bad: "text-destructive", neutral: "text-muted-foreground" };

export function TestsPane({
  tests,
  selected,
  run,
  onSelect,
  onAdd,
  onEdit,
  onDelete,
  onRunOne,
  onImport,
  onExport,
  onCopy,
  onCopyReport,
}: {
  tests: TestCase[];
  selected: TestCase | undefined;
  run: RunState;
  onSelect: (id: string) => void;
  onAdd: (tests?: TestInput[]) => void;
  onEdit: (id: string, change: Partial<TestInput>) => void;
  onDelete: (id: string) => void;
  onRunOne: (id: string) => void;
  onImport: (text: string) => void;
  onExport: () => void;
  onCopy: (text: string) => void;
  onCopyReport: () => void;
}) {
  const columns = usePanelLayout("pretest-columns");
  const file = useRef<HTMLInputElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const result = selected && run.results[selected.id];
  const summary = run.compileError !== null
    ? { text: "Compilation error", tone: "bad" as const }
    : summarize(tests.map((t) => run.results[t.id]));

  const status = run.running
    ? run.current === null
      ? "Compiling"
      : `Running on pretest ${tests.findIndex((t) => t.id === run.current) + 1}`
    : summary?.text;

  useEffect(() => {
    tabs.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected?.id]);

  return (
    <section aria-label="Pretests" className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-3 ps-4 pe-2">
        <h2 className="font-semibold text-sm">Pretests</h2>
        <div className="flex min-w-0 items-center gap-0.5">
          <div
            aria-label="Pretests"
            className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none]"
            onKeyDown={(event) => {
              const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
              if (!step || !selected) return;
              const next = tests[(tests.indexOf(selected) + step + tests.length) % tests.length];
              onSelect(next.id);
              tabs.current?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus();
            }}
            ref={tabs}
            role="tablist"
          >
            {tests.map((test, i) => {
              const verdict = run.results[test.id]?.verdict;
              return (
                <button
                  aria-label={`Pretest ${i + 1}, ${test.custom ? "custom" : "sample"}${verdict ? `, ${VERDICT_LABEL[verdict]}` : ""}`}
                  aria-selected={test === selected}
                  className={cn(
                    "flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 font-medium text-muted-foreground text-sm tabular-nums outline-none transition-colors duration-100 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&_svg]:size-4",
                    test === selected && "bg-accent text-foreground",
                  )}
                  data-id={test.id}
                  key={test.id}
                  onClick={() => onSelect(test.id)}
                  role="tab"
                  tabIndex={test === selected ? 0 : -1}
                  type="button"
                >
                  <span className={cn("transition-opacity", run.stale && "opacity-45")}>
                    <Lamp active={run.running && run.current === test.id} result={run.results[test.id]} />
                  </span>
                  {i + 1}
                </button>
              );
            })}
          </div>
          <IconButton label="Add pretest" onClick={() => onAdd()} shortcut="Ctrl Shift T">
            <PlusIcon />
          </IconButton>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "ms-auto shrink-0 truncate font-medium text-sm",
            run.running || run.stale ? "text-muted-foreground" : summary && TONES[summary.tone],
          )}
        >
          <span className="block motion-safe:animate-enter" key={status}>{status}</span>
        </p>
        <Menu>
          <MenuTrigger render={<Button aria-label="Pretest actions" size="icon-sm" variant="ghost" />}>
            <DotsThreeIcon weight="bold" />
          </MenuTrigger>
          <MenuPopup align="end">
            <MenuItem disabled={!selected || run.running} onClick={() => onRunOne(selected!.id)}>
              Run only this pretest
            </MenuItem>
            <MenuItem disabled={!selected} onClick={() => onAdd([selected!])}>
              Duplicate
            </MenuItem>
            <MenuItem disabled={!selected?.custom} onClick={() => onDelete(selected!.id)}>
              Delete
            </MenuItem>
            <MenuSeparator />
            <MenuItem onClick={() => file.current!.click()}>Import from file…</MenuItem>
            <MenuItem onClick={async () => onImport(await navigator.clipboard.readText().catch(() => ""))}>
              Import from clipboard
            </MenuItem>
            <MenuItem disabled={tests.length === 0} onClick={onExport}>
              Export all…
            </MenuItem>
            <MenuSeparator />
            <MenuItem disabled={Object.keys(run.results).length === 0} onClick={onCopyReport}>
              Copy results
            </MenuItem>
          </MenuPopup>
        </Menu>
        <input
          accept=".json,.txt"
          aria-hidden="true"
          className="hidden"
          onChange={async (event) => {
            const [chosen] = event.target.files!;
            event.target.value = "";
            if (chosen) onImport(await chosen.text());
          }}
          ref={file}
          tabIndex={-1}
          type="file"
        />
      </div>

      {run.compileError !== null ? (
        <pre className="min-h-0 flex-1 select-text overflow-auto px-4 pb-4 font-mono text-[12.5px] leading-relaxed">
          {run.compileError || "The compiler failed without a message."}
        </pre>
      ) : selected ? (
        <div className="min-h-0 flex-1 px-2 pb-2">
          <Group defaultLayout={columns.defaultLayout} onLayoutChanged={columns.onLayoutChanged}>
            {(["input", "expected"] as const).map((field) => (
              <Fragment key={field}>
                <Block copy={() => onCopy(selected[field])} title={field === "input" ? "Input" : "Expected"}>
                  {selected.custom ? (
                    <textarea
                      aria-label={field === "input" ? "Input" : "Expected output"}
                      className="block size-full resize-none bg-transparent px-3 pb-3 outline-none placeholder:text-muted-foreground"
                      onChange={(event) => onEdit(selected.id, { [field]: event.target.value })}
                      placeholder={field === "expected" ? "Optional" : undefined}
                      spellCheck={false}
                      value={selected[field]}
                    />
                  ) : (
                    <Output markedLine={field === "expected" ? result?.wrongLine : null} text={selected[field]} />
                  )}
                </Block>
                <Gutter label={field === "input" ? "Resize input and expected" : "Resize expected and output"} />
              </Fragment>
            ))}
            <Block
              copy={result && (() => onCopy(result.stdout))}
              meta={result && `${result.timeMs} ms, ${formatMemory(result.memoryKb)}`}
              title="Output"
            >
              {result && (
                <div className={cn("transition-opacity motion-safe:animate-enter", run.stale && "opacity-45")}>
                  {isFailure(result.verdict) && result.verdict !== "wrongAnswer" && (
                    <p className="px-3 pb-2 font-sans text-destructive text-sm">
                      {VERDICT_LABEL[result.verdict]}
                      {result.verdict === "runtimeError" && result.exitCode !== null && `, exit code ${result.exitCode}`}
                    </p>
                  )}
                  <Output markedLine={result.wrongLine} text={result.stdout} />
                  {result.stderr.trim() && (
                    <>
                      <p className="px-3 pt-2 pb-1 font-sans text-muted-foreground text-sm">Errors</p>
                      <Output text={result.stderr} />
                    </>
                  )}
                </div>
              )}
            </Block>
          </Group>
        </div>
      ) : (
        <p className="px-4 text-muted-foreground text-sm">This problem has no examples. Add a pretest to run your code.</p>
      )}
    </section>
  );
}

function Block({ title, meta, copy, children }: { title: string; meta?: string; copy?: () => void; children: ReactNode }) {
  return (
    <Panel className="group flex min-h-0 min-w-0 flex-col rounded-sm bg-muted" id={title} minSize={120}>
      <div className="relative flex h-9 shrink-0 items-center gap-2 px-3 text-muted-foreground text-sm">
        <h3 className="shrink-0">{title}</h3>
        {meta && (
          <span
            className="ms-auto truncate tabular-nums transition-opacity duration-100 group-focus-within:opacity-0 group-hover:opacity-0"
            title={meta}
          >
            {meta}
          </span>
        )}
        {copy && (
          <IconButton
            className="absolute end-1 opacity-0 focus-visible:opacity-100 group-hover:opacity-100"
            label={`Copy ${title.toLowerCase()}`}
            onClick={copy}
          >
            <CopyIcon />
          </IconButton>
        )}
      </div>
      <div className="min-h-0 flex-1 select-text overflow-auto font-mono text-[12.5px] leading-[1.55]">{children}</div>
    </Panel>
  );
}

function Output({ text, markedLine }: { text: string; markedLine?: number | null }) {
  const lines = text.slice(0, SHOWN_CHARS).trimEnd().split("\n");
  if (markedLine && markedLine > lines.length) lines.push(...Array(markedLine - lines.length).fill(""));
  const plain = (from: number, to?: number) => lines.slice(from, to).join("\n");
  return (
    <div className="w-fit min-w-full whitespace-pre pb-3">
      {markedLine ? (
        <>
          {markedLine > 1 && <div className="px-3">{plain(0, markedLine - 1)}</div>}
          <div className="bg-destructive/18 px-3">{lines[markedLine - 1] || " "}</div>
          {markedLine < lines.length && <div className="px-3">{plain(markedLine)}</div>}
        </>
      ) : (
        <div className="px-3">{plain(0)}</div>
      )}
      {text.length > SHOWN_CHARS && (
        <div className="px-3 pt-2 font-sans text-muted-foreground text-sm">Cut here. Copy to get all of it.</div>
      )}
    </div>
  );
}
