import { CaretLeftIcon, CaretRightIcon, CheckCircleIcon, ClockIcon, XCircleIcon } from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { activityDays, PAGE_SIZE, type Submission, submissionPage, WEEKS } from "@/lib/profile";
import { Button } from "@/ui/button";
import { IconButton } from "./IconButton";

const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const month = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
const shades = ["bg-accent", "bg-brand/30", "bg-brand/55", "bg-brand/75", "bg-brand"];

export function SubmissionHistory({ history }: { history: Submission[] }) {
  const days = useMemo(() => activityDays(history, Date.now() / 1000), [history]);
  const [selected, setSelected] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const day = selected === null ? null : days[selected];
  const rows = day?.submissions ?? history;
  const list = useRef<HTMLElement>(null);
  const pages = Math.ceil(rows.length / PAGE_SIZE);
  const columns = { gridTemplateColumns: `repeat(${WEEKS}, minmax(0, 1fr))` };

  function changePage(next: number) {
    setPage(next);
    const section = list.current!;
    if (section.getBoundingClientRect().top < section.closest("[data-scroller]")!.getBoundingClientRect().top) {
      section.scrollIntoView({ block: "start" });
    }
  }

  function selectDay(index: number | null) {
    setSelected(index);
    setPage(1);
  }

  return (
    <>
      <section className="mt-6" aria-label="Submission activity">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold text-base">Activity</h2>
          <span className="text-muted-foreground text-xs">Last {WEEKS} weeks, UTC</span>
        </div>
        <div className="mt-3 grid gap-0.5 text-muted-foreground text-xs" style={columns} aria-hidden>
          {days.map(({ start }, i) => {
            const monday = new Date(start * 1000);
            if (i % 7 || monday.getUTCDate() > 7 || i / 7 > WEEKS - 3) return null;
            return <span key={start} style={{ gridColumn: `${i / 7 + 1} / span 3` }}>{month.format(monday)}</span>;
          })}
        </div>
        <div className="mt-1 grid grid-flow-col grid-rows-7 gap-0.5" style={columns}>
          {days.map(({ start, submissions }, i) => {
            const count = submissions.length;
            const label = `${date.format(start * 1000)} · ${count} ${count === 1 ? "submission" : "submissions"}`;
            return (
              <button
                aria-label={label}
                aria-pressed={selected === i}
                className={cn(
                  "aspect-square rounded-[2px] enabled:cursor-pointer enabled:hover:ring-1 focus-visible:ring-2 aria-pressed:ring-2 ring-foreground",
                  shades[count >= 8 ? 4 : count >= 4 ? 3 : count >= 2 ? 2 : count],
                )}
                disabled={!count}
                key={start}
                onClick={() => selectDay(selected === i ? null : i)}
                title={label}
                type="button"
              />
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-end gap-1 text-muted-foreground text-xs">
          Less
          {shades.map((shade) => <span key={shade} className={cn("size-2 rounded-[2px]", shade)} />)}
          More
        </div>
      </section>
      <section ref={list} className="mt-4" aria-label="Submission history">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-background py-2">
          <h2 className="font-semibold text-base">Submissions</h2>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <IconButton disabled={page === 1} label="Previous page" onClick={() => changePage(page - 1)}>
                <CaretLeftIcon />
              </IconButton>
              <span aria-live="polite" className="text-muted-foreground text-xs tabular-nums">{page} / {pages}</span>
              <IconButton disabled={page === pages} label="Next page" onClick={() => changePage(page + 1)}>
                <CaretRightIcon />
              </IconButton>
            </div>
          )}
        </div>
        {day && (
          <div className="mb-2 flex items-center justify-between text-sm">
            {date.format(day.start * 1000)}
            <Button onClick={() => selectDay(null)} size="xs" variant="secondary">Show all</Button>
          </div>
        )}
        {!rows.length && <p className="text-muted-foreground text-sm">No submissions yet.</p>}
        <ol className="divide-y motion-safe:animate-enter" key={`${selected}-${page}`}>
          {submissionPage(rows, page).map((submission) => <SubmissionRow key={submission.id} submission={submission} />)}
        </ol>
      </section>
    </>
  );
}

function SubmissionRow({ submission }: { submission: Submission }) {
  const { problem, verdict, programmingLanguage, creationTimeSeconds } = submission;
  const submitted = new Date(creationTimeSeconds * 1000);
  const accepted = verdict === "OK";
  const pending = !verdict || verdict === "TESTING";
  const Icon = accepted ? CheckCircleIcon : pending ? ClockIcon : XCircleIcon;
  const label = accepted ? "Accepted" : pending ? "Testing" : verdict.toLowerCase().replaceAll("_", " ");
  return (
    <li className="py-2.5">
      <div className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-medium text-sm" title={problem.name}>
          {problem.contestId && (
            <span className="me-2 font-normal text-muted-foreground tabular-nums">{problem.contestId}{problem.index}</span>
          )}
          {problem.name}
        </span>
        <time className="shrink-0 text-muted-foreground text-xs" dateTime={submitted.toISOString()} title={submitted.toUTCString()}>
          {date.format(submitted)}
        </time>
      </div>
      <div className="mt-1 flex items-center gap-2 text-xs">
        <span className={cn("flex shrink-0 items-center gap-1", accepted ? "text-success" : pending ? "text-muted-foreground" : "text-destructive")}>
          <Icon weight="fill" className="size-3.5" />
          <span className="first-letter:uppercase">{label}</span>
        </span>
        <span className="truncate text-muted-foreground" title={programmingLanguage}>{programmingLanguage}</span>
      </div>
    </li>
  );
}
