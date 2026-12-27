import { ArrowRightIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { fetchSubmissions } from "@/lib/backend";
import { latestUnsolved } from "@/lib/profile";
import { cn } from "@/lib/cn";
import { parseCode } from "@/lib/code";
import type { Recent } from "@/lib/settings";
import { Button } from "@/ui/button";

/** The code field with recent problems under it. Used on the home screen and in the open dialog. */
export function ProblemPicker({
  recents,
  loading,
  error,
  onOpen,
  className,
  home,
}: {
  recents: Recent[];
  loading: string | null;
  error: string | null;
  onOpen: (code: string) => void;
  home?: { handle: string; onProfile: () => void };
  className?: string;
}) {
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);
  const code = parseCode(text);
  const query = text.trim().toLowerCase();
  const shown = code
    ? recents.filter((r) => r.code.startsWith(code))
    : recents.filter((r) => `${r.code} ${r.title}`.toLowerCase().includes(query));
  const message = invalid ? "Enter a code like 1971D, or paste a problem link." : error;

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <form
        className="relative shrink-0"
        onSubmit={(event) => {
          event.preventDefault();
          if (code) onOpen(code);
          else setInvalid(true);
        }}
      >
        <input
          aria-describedby="picker-message"
          aria-invalid={message ? true : undefined}
          aria-label="Problem code or link"
          id={home ? "home-problem" : undefined}
          autoFocus
          className="h-11 w-full rounded-lg bg-accent ps-3.5 pe-12 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-foreground/20"
          onChange={(event) => {
            setText(event.target.value);
            setInvalid(false);
          }}
          placeholder="Problem code or link"
          spellCheck={false}
          value={text}
        />
        <Button
          aria-label="Open problem"
          className="absolute end-1.5 top-1.5"
          loading={loading !== null}
          size="icon"
          type="submit"
        >
          <ArrowRightIcon weight="bold" />
        </Button>
      </form>
      <p className="px-3.5 pt-2 text-destructive empty:hidden" id="picker-message" role="alert">
        {message}
      </p>
      <div className="min-h-0 overflow-y-auto">
        {home && (
          <div hidden={!!query}>
            <Unsolved key={home.handle} {...home} onOpen={onOpen} />
          </div>
        )}
        {shown.length > 0 && (
          <div className="mt-2">
            {home && <h2 className="pt-3 pb-1 text-sm font-semibold">Recently opened</h2>}
            <ProblemList items={shown} label="Recent problems" onOpen={onOpen} />
          </div>
        )}
      </div>
    </div>
  );
}

function Unsolved({ handle, onProfile, onOpen }: {
  handle: string;
  onProfile: () => void;
  onOpen: (code: string) => void;
}) {
  const [items, setItems] = useState<Recent[]>([]);
  const [message, setMessage] = useState("Loading submissions…");
  useEffect(() => {
    if (!handle) return;
    let live = true;
    fetchSubmissions(handle).then((rows) => {
      if (!live) return;
      setItems(latestUnsolved(rows));
      setMessage("No unsolved problems in recent submissions.");
    }, () => live && setMessage("Couldn’t load recent submissions."));
    return () => {
      live = false;
    };
  }, [handle]);

  return (
    <section className="mt-5">
      <h2 className="mb-1 text-sm font-semibold">Latest unsolved problems</h2>
      {!handle ? (
        <Button className="h-auto whitespace-normal text-start" onClick={onProfile} variant="ghost">
          Add your Codeforces handle
        </Button>
      ) : items.length ? (
        <ProblemList items={items} label="Unsolved problems" onOpen={onOpen} />
      ) : (
        <p className="py-2 text-muted-foreground" role="status">{message}</p>
      )}
    </section>
  );
}

function ProblemList({ items, label, onOpen }: {
  items: Recent[];
  label: string;
  onOpen: (code: string) => void;
}) {
  return (
    <ul aria-label={label}>
      {items.map((recent) => (
        <li key={recent.code}>
          <button
            className="flex h-9 w-full items-center gap-3 rounded-lg px-3.5 text-start text-sm outline-none hover:bg-accent focus-visible:bg-accent"
            onClick={() => onOpen(recent.code)}
            type="button"
          >
            <span className="w-14 shrink-0 text-muted-foreground tabular-nums">{recent.code}</span>
            <span className="truncate">{recent.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
