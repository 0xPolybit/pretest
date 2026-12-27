import type { ReactNode } from "react";

/** A left-pane screen. Its margins match the problem statement, so titles stay put between screens. */
export function Pane({ title, before, after, children }: {
  title: string;
  before?: ReactNode;
  after?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex h-full flex-col motion-safe:animate-enter">
      <header className="shrink-0 border-b pe-2.5">
        <div className="mx-auto flex max-w-[46rem] items-center gap-2 px-7 pt-6 pb-4">
          {before}
          <h1 className="flex-1 font-semibold text-xl">{title}</h1>
          {after}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-scroll" data-scroller>
        <div className="mx-auto max-w-[46rem] px-7 pt-5 pb-8">{children}</div>
      </div>
    </section>
  );
}
