import { FileTextIcon, GearSixIcon, UserIcon } from "@phosphor-icons/react";
import { IconButton } from "./IconButton";

const screens = [
  { id: "problem", label: "Problem statement", Icon: FileTextIcon },
  { id: "profile", label: "Profile", Icon: UserIcon },
  { id: "settings", label: "Settings", Icon: GearSixIcon },
] as const;

export type Screen = (typeof screens)[number]["id"];

export function Sidebar({ screen, onSelect }: { screen: Screen; onSelect: (screen: Screen) => void }) {
  return (
    <nav aria-label="Main" className="flex w-11 shrink-0 flex-col items-center gap-1">
      {screens.map(({ id, label, Icon }) => (
        <IconButton
          aria-current={screen === id ? "page" : undefined}
          className="first:mb-auto aria-[current=page]:bg-accent aria-[current=page]:text-brand"
          key={id}
          label={label}
          onClick={() => onSelect(id)}
          shortcut={id === "settings" ? "Ctrl P" : undefined}
          size="icon"
        >
          <Icon className="size-5" />
        </IconButton>
      ))}
    </nav>
  );
}
