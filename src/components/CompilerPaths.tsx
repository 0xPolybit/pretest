import { ArrowLeftIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { configureTool, type Tool } from "@/lib/backend";
import { findLanguage } from "@/lib/languages";
import { Button } from "@/ui/button";
import { IconButton } from "./IconButton";

export function CompilerPaths({ tools, onChange, onBack }: {
  tools: Tool[];
  onChange: (tools: Tool[]) => void;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);

  async function configure(id: string, reset: boolean) {
    setBusy(id);
    setError(null);
    try {
      onChange(await configureTool(id, reset));
    } catch (reason) {
      setError({ id, message: String(reason) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mx-auto flex h-full max-w-xl flex-col">
      <header className="flex shrink-0 items-center gap-2 border-b px-3 py-4">
        <IconButton label="Back to settings" onClick={onBack}>
          <ArrowLeftIcon />
        </IconButton>
        <h1 className="text-xl font-semibold">Compiler paths</h1>
      </header>
      <div className="min-h-0 overflow-y-auto px-5 pb-4">
        <p className="pt-4 text-sm text-muted-foreground">
          Choose a compiler or interpreter to override automatic detection. Reset uses your system PATH again.
        </p>
        <ul className="divide-y">
          {tools.map((tool) => (
            <li className="py-4" key={tool.id}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-semibold text-sm">{tool.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {tool.languages.map((id) => findLanguage(id).name).join(", ")}
                  </p>
                </div>
                <div className="flex gap-1">
                  {tool.custom && (
                    <Button aria-label={`Reset ${tool.name}`} disabled={!!busy} onClick={() => configure(tool.id, true)} size="sm" variant="ghost">
                      Reset
                    </Button>
                  )}
                  <Button aria-label={`Browse for ${tool.name}`} disabled={!!busy} loading={busy === tool.id}
                    onClick={() => configure(tool.id, false)} size="sm" variant="secondary">
                    Browse
                  </Button>
                </div>
              </div>
              <p className="mt-2 select-text text-sm [overflow-wrap:anywhere]">
                {!tool.available && <span className="text-muted-foreground">Not found{tool.path && " · "}</span>}
                {tool.path}
              </p>
              {error?.id === tool.id && <p className="mt-2 text-sm text-destructive" role="alert">{error.message}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
