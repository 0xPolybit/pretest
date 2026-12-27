import { ArrowClockwiseIcon, ArrowSquareOutIcon } from "@phosphor-icons/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";
import { fetchContests } from "@/lib/backend";
import { type Contest, contestSchedule } from "@/lib/contests";
import { IconButton } from "./IconButton";

const localTime = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

export function Contests() {
  const [contests, setContests] = useState<Contest[] | null>(null);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let live = true;
    const load = async () => {
      setRefreshing(true);
      try {
        const found = await fetchContests();
        if (live) {
          setContests(found);
          setError("");
        }
      } catch (reason) {
        if (live) setError(String(reason));
      } finally {
        if (live) setRefreshing(false);
      }
    };
    const initial = window.setTimeout(load, 0);
    const timer = window.setInterval(load, 60_000);
    return () => {
      live = false;
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [revision]);

  const { ongoing, upcoming } = contestSchedule(contests ?? [], Date.now() / 1000);
  return (
    <section className="mx-auto flex h-full max-w-xl flex-col">
      <header className="flex shrink-0 items-center justify-between border-b px-5 py-4">
        <h1 className="text-xl font-semibold">Contests</h1>
        <IconButton label="Refresh contests" loading={refreshing} onClick={() => setRevision(revision + 1)}>
          <ArrowClockwiseIcon />
        </IconButton>
      </header>
      <div className="min-h-0 space-y-5 overflow-y-auto px-5 py-5">
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {!contests && !error && <p role="status">Loading contests…</p>}
        {contests && !ongoing.length && !upcoming.length && (
          <p className="text-muted-foreground">No ongoing or upcoming contests.</p>
        )}
        <Rounds title="Ongoing" contests={ongoing} live />
        <Rounds title="Upcoming" contests={upcoming} />
      </div>
    </section>
  );
}

function Rounds({ title, contests, live = false }: { title: string; contests: Contest[]; live?: boolean }) {
  if (!contests.length) return null;
  return (
    <section>
      <h2 className="font-semibold text-base">{title}</h2>
      <ul className="divide-y">
        {contests.map(({ id, name, startTimeSeconds, durationSeconds }) => {
          const hours = Math.floor(durationSeconds / 3600);
          const minutes = Math.floor(durationSeconds / 60) % 60;
          const duration = [hours && `${hours}h`, minutes && `${minutes}m`].filter(Boolean).join(" ");
          const time = startTimeSeconds === undefined ? null : new Date((startTimeSeconds + (live ? durationSeconds : 0)) * 1000);
          return (
            <li key={id} className="py-3">
              <button
                className="flex w-full items-start justify-between gap-3 rounded-sm text-start font-medium text-sm hover:text-brand focus-visible:outline-brand"
                onClick={() => void openUrl(`https://codeforces.com/contest/${id}`)}
                type="button"
              >
                {name}
                <ArrowSquareOutIcon className="mt-0.5 size-4 shrink-0" />
              </button>
              <div className="mt-1 flex flex-wrap gap-x-3 text-muted-foreground text-sm tabular-nums">
                {time ? (
                  <time dateTime={time.toISOString()}>{live && "Ends "}{localTime.format(time)}</time>
                ) : (
                  <span>Time to be announced</span>
                )}
                <span>{duration}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
