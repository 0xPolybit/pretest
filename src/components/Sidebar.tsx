import { DownloadSimpleIcon, FileTextIcon, GearSixIcon, TrophyIcon, UserIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import { IconButton } from "./IconButton";

const screens = [
  { id: "problem", label: "Problem statement", Icon: FileTextIcon },
  { id: "contests", label: "Contests", Icon: TrophyIcon },
  { id: "profile", label: "Profile", Icon: UserIcon },
  { id: "settings", label: "Settings", Icon: GearSixIcon },
] as const;

export type Screen = (typeof screens)[number]["id"];

export function Sidebar({ screen, onSelect, update }: {
  screen: Screen;
  onSelect: (screen: Screen) => void;
  update?: { version: string; install: () => void };
}) {
  return (
    <nav aria-label="Main" className="flex w-11 shrink-0 flex-col items-center gap-1">
      {screens.map(({ id, label, Icon }) => (
        <IconButton
          aria-current={screen === id ? "page" : undefined}
          className={cn("aria-[current=page]:bg-accent aria-[current=page]:text-brand", id === "profile" && "mt-auto")}
          key={id}
          label={label}
          onClick={() => onSelect(id)}
          shortcut={id === "settings" ? "Ctrl P" : undefined}
          size="icon"
        >
          <Icon className="size-5" />
        </IconButton>
      ))}
      {update && (
        <IconButton className="bg-accent text-brand" label={`Install Pretest ${update.version}`} onClick={update.install} size="icon">
          <DownloadSimpleIcon className="size-5" />
        </IconButton>
      )}
    </nav>
  );
}
