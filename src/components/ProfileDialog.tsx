import { useEffect, useState } from "react";
import { fetchProfile, type Profile } from "@/lib/backend";
import { Button } from "@/ui/button";
import { Dialog, DialogPanel, DialogPopup, DialogTitle } from "@/ui/dialog";
import { Input } from "@/ui/input";
import { Spinner } from "@/ui/spinner";

const CACHE_MS = 10 * 60 * 1000;
let cache: { handle: string; at: number; profile: Profile } | null = null;

export function ProfileDialog({
  open,
  onOpenChange,
  handle,
  onHandleChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  handle: string;
  onHandleChange: (handle: string) => void;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogPopup className="max-w-sm">
        <DialogPanel>
          {handle ? (
            <Card handle={handle} key={handle} onRemove={() => onHandleChange("")} />
          ) : (
            <HandleForm onSave={onHandleChange} />
          )}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}

function HandleForm({ onSave }: { onSave: (handle: string) => void }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<{ loading: boolean; error?: string }>({ loading: false });
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault();
        setState({ loading: true });
        try {
          const profile = await fetchProfile(text.trim());
          cache = { handle: profile.handle, at: Date.now(), profile };
          onSave(profile.handle);
        } catch (error) {
          setState({ loading: false, error: String(error) });
        }
      }}
    >
      <DialogTitle className="font-semibold text-base">Your Codeforces handle</DialogTitle>
      <p className="mt-2 text-muted-foreground text-sm">
        Shows which problems you have solved. No password needed.
      </p>
      <div className="mt-4 flex gap-2">
        <Input
          aria-invalid={state.error ? true : undefined}
          aria-label="Codeforces handle"
          autoFocus
          onChange={(event) => setText(event.target.value)}
          spellCheck={false}
          value={text}
        />
        <Button disabled={!text.trim()} loading={state.loading} type="submit">
          Add
        </Button>
      </div>
      <p className="mt-2 text-destructive text-sm empty:hidden" role="alert">
        {state.error}
      </p>
    </form>
  );
}

function Card({ handle, onRemove }: { handle: string; onRemove: () => void }) {
  const fresh = cache?.handle === handle && Date.now() - cache.at < CACHE_MS ? cache.profile : null;
  const [profile, setProfile] = useState(fresh);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (profile) return;
    fetchProfile(handle).then(
      (loaded) => {
        cache = { handle, at: Date.now(), profile: loaded };
        setProfile(loaded);
      },
      (reason) => setError(String(reason)),
    );
  }, []);

  const place = [profile?.organization, profile?.country].filter(Boolean).join(", ");
  const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;
  return (
    <>
      <div className="flex items-center gap-3.5 pe-8">
        {profile && <img alt="" className="size-14 rounded-xl bg-muted object-cover" src={profile.titlePhoto} />}
        <div className="min-w-0">
          <DialogTitle className="truncate font-semibold text-lg leading-tight">{handle}</DialogTitle>
          {profile && <p className="mt-1 text-sm first-letter:uppercase">{profile.rank ?? "unrated"}</p>}
          {place && <p className="truncate text-muted-foreground text-sm">{place}</p>}
        </div>
      </div>
      {error ? (
        <p className="mt-4 text-destructive text-sm" role="alert">
          {error}
        </p>
      ) : profile ? (
        <dl className="mt-5 grid grid-cols-3 gap-x-3 gap-y-4 rounded-lg bg-muted p-4">
          <Stat label="Rating" value={profile.rating ?? "None"} />
          <Stat label="Best rating" value={profile.maxRating ?? "None"} />
          <Stat label="Solved" value={profile.solved.toLocaleString()} />
          <Stat label="Submissions" value={profile.submissions.toLocaleString()} />
          <Stat label="Streak" value={days(profile.currentStreak)} />
          <Stat label="Best streak" value={days(profile.longestStreak)} />
        </dl>
      ) : (
        <div className="grid h-36 place-items-center" role="status">
          <Spinner className="size-5 text-muted-foreground" />
        </div>
      )}
      <Button className="mt-4" onClick={onRemove} size="sm" variant="secondary">
        Remove handle
      </Button>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 font-medium text-base tabular-nums">{value}</dd>
    </div>
  );
}
