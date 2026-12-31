import { ArrowClockwiseIcon, ArrowLeftIcon, ArrowSquareOutIcon, CaretRightIcon } from "@phosphor-icons/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";
import { fetchContestProblems } from "@/lib/backend";
import type { Contest, ContestProblem } from "@/lib/contests";
import { Button } from "@/ui/button";
import { IconButton } from "./IconButton";
import { Pane } from "./Pane";

export function ContestProblems({ contest, opening, onBack, onOpen }: {
  contest: Contest;
  opening: string | null;
  onBack: () => void;
  onOpen: (code: string) => void;
}) {
  const [problems, setProblems] = useState<ContestProblem[] | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const loading = problems === null && !error;

  useEffect(() => {
    let live = true;
    fetchContestProblems(contest.id).then(
      (found) => { if (live) setProblems(found); },
      (reason) => { if (live) setError(String(reason)); },
    );
    return () => { live = false; };
  }, [contest.id, revision]);

  return (
    <Pane
      before={
        <IconButton className="-ms-2" label="Back to contests" onClick={onBack}>
          <ArrowLeftIcon />
        </IconButton>
      }
      after={
        <div className="-me-2 flex shrink-0 gap-0.5">
          <IconButton label="Refresh problems" loading={loading} onClick={() => {
            setProblems(null);
            setError("");
            setRevision(revision + 1);
          }}>
            <ArrowClockwiseIcon />
          </IconButton>
          <IconButton label="Open contest on Codeforces" onClick={() => {
            openUrl(`https://codeforces.com/contest/${contest.id}`).catch((reason) => setError(String(reason)));
          }}>
            <ArrowSquareOutIcon />
          </IconButton>
        </div>
      }
      title={contest.name}
    >
      <h2 className="font-semibold text-base">Problems</h2>
      {loading && <p className="mt-3 text-muted-foreground" role="status">Loading problems…</p>}
      {error && <p className="mt-3 text-destructive" role="alert">{error}</p>}
      {problems?.length === 0 && (
        <p className="mt-3 text-muted-foreground">Codeforces hasn’t made the problems available to Pretest. Open the contest on Codeforces or refresh to try again.</p>
      )}
      {!!problems?.length && (
        <ul className="mt-2 divide-y">
          {problems.map(({ code, index, name }) => (
            <li className="py-0.5" key={code}>
              <Button
                className="h-auto min-h-8 w-full justify-start whitespace-normal py-2 text-start sm:h-auto"
                disabled={opening !== null}
                onClick={() => onOpen(code)}
                size="sm"
                variant="ghost"
              >
                <span className="w-7 shrink-0 font-semibold tabular-nums text-brand">{index}</span>
                <span className="flex-1 wrap-anywhere">{name}</span>
                <CaretRightIcon className="text-muted-foreground" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {opening && <p className="mt-3 text-muted-foreground" role="status">Opening {opening}…</p>}
    </Pane>
  );
}
