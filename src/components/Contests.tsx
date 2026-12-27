import { ArrowClockwiseIcon, CalendarBlankIcon, CheckCircleIcon, ClockIcon } from "@phosphor-icons/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useRef, useState } from "react";
import { fetchContests, fetchRegistrants } from "@/lib/backend";
import { type Contest, contestDetails, contestSchedule, registrationPage } from "@/lib/contests";
import { read } from "@/lib/settings";
import { Button } from "@/ui/button";
import { IconButton } from "./IconButton";

const localTime = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

export function Contests({ handle }: { handle: string }) {
  const key = `registrations:${handle.toLowerCase()}`;
  const [registered, setRegistered] = useState<number[]>(() => read(key, []));
  const [checking, setChecking] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const returning = useRef(false);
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
  const ids = [...ongoing, ...upcoming].map((contest) => contest.id).join(",");

  useEffect(() => {
    if (!handle || !ids) return;
    let live = true;
    async function verify() {
      const contests = ids.split(",").map(Number);
      const saved = new Set(read<number[]>(key, []).filter((id) => contests.includes(id)));
      setChecking(true);
      setVerificationError("");
      const queue = contests.map((id) => ({ id, page: 1 }));
      while (live && queue.length) {
        const { id, page } = queue.shift()!;
        const html = await fetchRegistrants(id, page);
        if (!live) return;
        const result = registrationPage(html, handle, page);
        if (result === "next") {
          queue.push({ id, page: page + 1 });
        } else if (result === "unknown") {
          setVerificationError("Some registrations could not be verified.");
        } else {
          if (result === "registered") saved.add(id);
          else saved.delete(id);
          localStorage.setItem(key, JSON.stringify([...saved]));
          setRegistered([...saved]);
        }
        if (queue.length) await new Promise((resolve) => setTimeout(resolve, 2500));
      }
    }
    const timer = window.setTimeout(() => {
      verify().catch((reason) => {
        if (live) setVerificationError(`Registration check unavailable. ${String(reason)}`);
      }).finally(() => {
        if (live) setChecking(false);
      });
    }, 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [handle, ids, key, revision]);

  useEffect(() => {
    const onFocus = () => {
      if (returning.current) {
        returning.current = false;
        setRevision((value) => value + 1);
      }
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  async function register(id: number) {
    returning.current = true;
    try {
      await openUrl(`https://codeforces.com/contestRegistration/${id}`);
    } catch (reason) {
      returning.current = false;
      setError(String(reason));
    }
  }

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
        <Rounds title="Ongoing" contests={ongoing} registered={registered} onRegister={register} />
        <Rounds title="Upcoming" contests={upcoming} registered={registered} onRegister={register} />
        {ids && !handle && <p className="text-muted-foreground">Add your handle in Profile to check registration.</p>}
        {ids && checking && <p className="text-muted-foreground" role="status">Checking registrations for {handle}…</p>}
        {ids && verificationError && <p className="text-muted-foreground" role="status">{verificationError}</p>}
      </div>
    </section>
  );
}

function Rounds({ title, contests, registered, onRegister }: {
  title: string;
  contests: Contest[];
  registered: number[];
  onRegister: (id: number) => void;
}) {
  if (!contests.length) return null;
  return (
    <section>
      <h2 className="font-semibold text-base">{title}</h2>
      <ul className="divide-y">
        {contests.map(({ id, name, startTimeSeconds, durationSeconds }) => {
          const details = contestDetails(name);
          const hours = Math.floor(durationSeconds / 3600);
          const minutes = Math.floor(durationSeconds / 60) % 60;
          const duration = [hours && `${hours}h`, minutes && `${minutes}m`].filter(Boolean).join(" ");
          const start = startTimeSeconds === undefined ? null : new Date(startTimeSeconds * 1000);
          return (
            <li key={id} className="space-y-2 py-4">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h3 className="font-semibold text-sm">{details.title}</h3>
                {details.divisions.length > 0 && (
                  <span className="text-sm text-brand">{details.divisions.join(" + ")}</span>
                )}
              </div>
              <div className="flex items-center gap-2 text-muted-foreground text-sm tabular-nums">
                <CalendarBlankIcon className="size-4 shrink-0" />
                {start ? <time dateTime={start.toISOString()}>{localTime.format(start)}</time> : "Time to be announced"}
              </div>
              <div className="flex min-h-7 items-center gap-2 text-sm">
                <ClockIcon className="size-4 text-muted-foreground" />
                <span className="text-muted-foreground">{duration}</span>
                {registered.includes(id) ? (
                  <span className="ms-auto flex items-center gap-1">
                    <CheckCircleIcon className="size-4 text-brand" /> Registered
                  </span>
                ) : (
                  <Button className="ms-auto" onClick={() => onRegister(id)} size="sm" variant="secondary">
                    Register
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
