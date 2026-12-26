import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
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
}: {
  recents: Recent[];
  loading: string | null;
  error: string | null;
  onOpen: (code: string) => void;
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
          autoFocus
          className="h-11 w-full rounded-lg bg-accent ps-3.5 pe-12 text-[15px] outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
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
          disabled={!code}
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
      {shown.length > 0 && (
        <ul aria-label="Recent problems" className="mt-2 min-h-0 overflow-y-auto">
          {shown.map((recent) => (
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
      )}
    </div>
  );
}
