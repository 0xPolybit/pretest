import { ArrowSquareOutIcon } from "@phosphor-icons/react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useRef, useState } from "react";
import { fetchSubmissionSource } from "@/lib/backend";
import type { Submission } from "@/lib/profile";
import { Button } from "@/ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPopup, DialogTitle } from "@/ui/dialog";

export function ImportSubmission({
  code, handle, submission, onClose, onImport,
}: {
  code: string;
  handle: string;
  submission: Submission;
  onClose: () => void;
  onImport: (text: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const request = useRef<Promise<string> | null>(null);
  const url = `https://codeforces.com/contest/${submission.problem.contestId}/submission/${submission.id}`;
  useEffect(() => {
    request.current ??= fetchSubmissionSource(submission.problem.contestId!, submission.id);
    request.current.then(setText, (reason) => setError(String(reason)));
  }, [submission]);

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogPopup className="max-w-xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Import submission for {code}</DialogTitle>
          <DialogDescription>
            {handle} · {submission.programmingLanguage} · {submission.verdict === "OK" ? "Accepted" : "Attempted"} · {new Date(submission.creationTimeSeconds * 1000).toLocaleString()}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 px-6 pb-5">
          {error && (
            <p className="text-sm" role="status">
              {error} Open the submission in your browser and paste its source below.
            </p>
          )}
          <textarea
            aria-label="Submission source"
            className="block h-[32vh] w-full resize-none rounded-lg bg-muted p-3 font-mono text-sm focus-visible:outline-brand"
            onChange={(event) => setText(event.target.value)}
            placeholder={error ? "Paste source code" : "Loading submission…"}
            readOnly={!error || saving}
            spellCheck={false}
            value={text}
          />
          <p className="text-sm text-muted-foreground">Import replaces your editor contents. You can undo it with Ctrl+Z.</p>
        </div>
        <DialogFooter>
          <Button className="me-auto" onClick={() => void openUrl(url)} variant="ghost">
            <ArrowSquareOutIcon /> Open submission
          </Button>
          <Button disabled={saving} onClick={onClose} variant="secondary">Cancel</Button>
          <Button disabled={!text.trim()} loading={saving} onClick={async () => {
            setSaving(true);
            try {
              await onImport(text);
            } finally {
              setSaving(false);
            }
          }}>
            Import code
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
