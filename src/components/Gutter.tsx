import { Separator } from "react-resizable-panels";

export function Gutter({ label, horizontal = false }: { label: string; horizontal?: boolean }) {
  return (
    <Separator
      aria-label={label}
      className={`flex shrink-0 items-center justify-center outline-none after:rounded-full after:bg-muted-foreground/40 after:transition-colors hover:after:bg-brand focus-visible:after:bg-brand data-[separator=active]:after:bg-brand ${horizontal ? "h-2 w-full after:h-0.5 after:w-10" : "h-full w-2 after:h-10 after:w-0.5"}`}
    />
  );
}
