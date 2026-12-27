import { CaretDownIcon, CopySimpleIcon, ArrowSquareOutIcon, MinusIcon, SquareIcon, UserIcon, XIcon } from "@phosphor-icons/react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "@/ui/menu";
import { Spinner } from "@/ui/spinner";
import { Hint, IconButton } from "./IconButton";
import { Logo } from "./Logo";

/** Windows runs without native decorations; the other platforms keep theirs. */
const DRAWS_CONTROLS = navigator.userAgent.includes("Windows");

export function TitleBar({
  problem,
  loading,
  handle,
  menu,
  onOpenPicker,
  onOpenProfile,
  onRemoveAccount,
  onOpenCodeforces,
}: {
  problem: { code: string | null; title: string } | null;
  loading: boolean;
  handle: string;
  menu: ReactNode;
  onOpenPicker: () => void;
  onOpenProfile: () => void;
  onOpenCodeforces: () => void;
  onRemoveAccount: () => void;
}) {
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 ps-3" data-tauri-drag-region>
      <Logo className="pointer-events-none me-1.5 size-5" />
      {problem && (
        <Hint label="Open another problem" shortcut="Ctrl N">
          <Button className="min-w-0 shrink gap-2" onClick={onOpenPicker} size="sm" variant="ghost">
            {problem.code && <span className="text-muted-foreground tabular-nums">{problem.code}</span>}
            <span className="truncate">{problem.title}</span>
            {loading ? <Spinner className="size-3.5" /> : <CaretDownIcon className="size-3" weight="bold" />}
          </Button>
        </Hint>
      )}
      <div className="flex-1 self-stretch" data-tauri-drag-region />
      {handle ? (
        <Menu>
          <MenuTrigger render={<Button size="sm" variant="ghost" />}>
            <UserIcon />
            {handle}
            <CaretDownIcon className="size-3" weight="bold" />
          </MenuTrigger>
          <MenuPopup align="end">
            <MenuItem onClick={onOpenCodeforces}>
              <ArrowSquareOutIcon />
              Open in Codeforces
            </MenuItem>
            <MenuItem onClick={onRemoveAccount}>
              <XIcon />
              Remove account
            </MenuItem>
          </MenuPopup>
        </Menu>
      ) : (
        <IconButton label="Add your Codeforces handle" onClick={onOpenProfile}>
          <UserIcon />
        </IconButton>
      )}
      {menu}
      {DRAWS_CONTROLS ? <WindowControls /> : <div className="w-2" />}
    </header>
  );
}

function WindowControls() {
  const [maximized, setMaximized] = useState(false);
  useEffect(() => {
    const appWindow = getCurrentWindow();
    const update = async () => setMaximized(await appWindow.isMaximized());
    update();
    const unlisten = appWindow.onResized(update);
    return () => void unlisten.then((stop) => stop());
  }, []);
  const control =
    "grid h-full w-11 place-items-center text-muted-foreground outline-none transition-colors duration-100 hover:bg-accent hover:text-foreground focus-visible:bg-accent";
  return (
    <div className="ms-1 flex self-stretch">
      <button aria-label="Minimize" className={control} onClick={() => getCurrentWindow().minimize()} type="button">
        <MinusIcon className="size-3.5" />
      </button>
      <button
        aria-label={maximized ? "Restore" : "Maximize"}
        className={control}
        onClick={() => getCurrentWindow().toggleMaximize()}
        type="button"
      >
        {maximized ? <CopySimpleIcon className="size-3.5 -scale-x-100" /> : <SquareIcon className="size-3.5" />}
      </button>
      <button
        aria-label="Close"
        className={`${control} hover:bg-[#c42b1c] hover:text-white`}
        onClick={() => getCurrentWindow().close()}
        type="button"
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  );
}
