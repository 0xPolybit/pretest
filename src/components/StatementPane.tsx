import {
  ArrowClockwiseIcon,
  ArrowSquareOutIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  FlaskIcon,
  MemoryIcon,
} from "@phosphor-icons/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { MouseEvent } from "react";
import type { Sheet } from "@/lib/backend";
import { cn } from "@/lib/cn";
import { problemUrl } from "@/lib/code";
import type { Statement } from "@/lib/statement";
import { IconButton } from "./IconButton";

/** Open links externally to keep the webview on the app. */
function openLink(event: MouseEvent) {
  const link = (event.target as Element).closest("a");
  if (!link) return;
  event.preventDefault();
  if (link.href.startsWith("https://")) openUrl(link.href);
}

export function StatementPane({
  code,
  contestPage,
  statement,
  status,
  sheets,
  fontSize,
  showExamples,
  refreshing,
  onToggleExamples,
  onRefresh,
}: {
  code: string;
  contestPage: boolean;
  statement: Statement;
  status: "accepted" | "attempted" | null;
  sheets: Sheet[];
  fontSize: number;
  showExamples: boolean;
  refreshing: boolean;
  onToggleExamples: () => void;
  onRefresh: () => void;
}) {
  return (
    <section aria-label="Problem statement" className="flex h-full flex-col" onClick={openLink} style={{ fontSize }}>
      {/* The end padding matches the scroll bar below, so both columns line up. */}
      <header className="shrink-0 border-b pe-2.5">
        <div className="mx-auto max-w-[46rem] px-7 pt-6 pb-4">
          <div className="flex items-start gap-4">
            <h1 className="flex-1 select-text font-semibold text-[1.55em] leading-tight tracking-[-0.01em]">
              {statement.title}
            </h1>
            <div className="-me-2 flex shrink-0 gap-0.5">
              <IconButton
                aria-pressed={showExamples}
                className={cn(showExamples && "bg-accent")}
                label={showExamples ? "Hide examples" : "Show examples"}
                onClick={onToggleExamples}
              >
                <FlaskIcon />
              </IconButton>
              <IconButton label="Fetch again" loading={refreshing} onClick={onRefresh}>
                <ArrowClockwiseIcon />
              </IconButton>
              <IconButton label="Open on Codeforces" onClick={() => openUrl(problemUrl(code, contestPage))}>
                <ArrowSquareOutIcon />
              </IconButton>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-muted-foreground text-sm [&_svg]:size-4 [&>span]:flex [&>span]:items-center [&>span]:gap-1.5">
            <span title="Time limit">
              <ClockIcon />
              {statement.timeLimit}
            </span>
            <span title="Memory limit">
              <MemoryIcon />
              {statement.memoryLimit}
            </span>
            {statement.rating && (
              <span title="Problem rating">
                <ChartBarIcon />
                {statement.rating}
              </span>
            )}
            {statement.files && (
              <span title="Input and output files">
                <FileTextIcon />
                {statement.files}
              </span>
            )}
            {status === "accepted" && (
              <span className="text-success">
                <CheckCircleIcon weight="fill" />
                Accepted
              </span>
            )}
            {status === "attempted" && <span className="text-warning">Attempted</span>}
          </div>
          {statement.tags.length > 0 && (
            <ul aria-label="Tags" className="mt-3 flex flex-wrap gap-1 text-muted-foreground text-xs">
              {statement.tags.map((tag) => (
                <li className="rounded-md bg-accent px-1.5 py-0.5" key={tag}>
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-scroll outline-none" tabIndex={-1}>
        <div className="mx-auto max-w-[46rem] px-7 pb-14">
          <div
            className={cn("statement mt-5", !showExamples && "hide-examples")}
            dangerouslySetInnerHTML={{ __html: statement.html }}
          />
          {sheets.length > 0 && (
            <div className="statement">
              <h2 className="section-title">Practice sheets</h2>
              <ul>
                {sheets.map((sheet) => (
                  <li key={sheet.url}>
                    <a href={sheet.url}>{sheet.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
