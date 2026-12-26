import type { ReactElement, ReactNode } from "react";
import { Button, type ButtonProps } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { Tooltip, TooltipPopup, TooltipTrigger } from "@/ui/tooltip";

/** An icon-only button. The label is its accessible name and its tooltip. */
export function IconButton({ label, shortcut, ...props }: ButtonProps & { label: string; shortcut?: string }) {
  return (
    <Hint label={label} shortcut={shortcut}>
      <Button aria-label={label} size="icon-sm" variant="ghost" {...props} />
    </Hint>
  );
}

export function Hint({ label, shortcut, children }: { label: ReactNode; shortcut?: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipPopup side="bottom">
        <span className="flex max-w-72 items-center gap-1.5">
          {label}
          {shortcut && <Kbd className="-me-1 h-4.5">{shortcut}</Kbd>}
        </span>
      </TooltipPopup>
    </Tooltip>
  );
}
