import { invoke } from "@tauri-apps/api/core";
import { useCallback, useState } from "react";
import { useDefaultLayout } from "react-resizable-panels";
import { createAutosave } from "./autosave";

export type Settings = {
  theme: "dark" | "black" | "light";
  editorSize: number;
  statementSize: number;
  tabSize: number;
  softTabs: boolean;
  codeFolding: boolean;
  minTimeLimit: number;
  outputLimitMb: number;
  showExamples: boolean;
  language: string;
  handle: string;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  editorSize: 14,
  statementSize: 15,
  tabSize: 4,
  softTabs: true,
  codeFolding: true,
  minTimeLimit: 2,
  outputLimitMb: 1,
  showExamples: false,
  language: "cpp17",
  handle: "",
};

export const FONT_SIZES = { min: 10, max: 28 };

export type Recent = { code: string; title: string };

export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}

type Workspace = { handle: string; language: string; layouts: Record<string, string> };

const initialSettings = { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>("settings", {}) };
let workspace: Workspace = { handle: initialSettings.handle, language: initialSettings.language, layouts: {} };

export async function restoreWorkspace() {
  const saved = await invoke<Workspace | null>("load_workspace");
  if (saved) workspace = { ...saved, handle: saved.handle ?? initialSettings.handle };
  if (saved?.handle == null && workspace.handle) saveWorkspace();
}

const workspaceSave = createAutosave(console.error);
export const flushWorkspace = workspaceSave.flush;

function saveWorkspace() {
  workspaceSave.schedule(() => invoke("save_workspace", { workspace }));
}

const layoutStorage = {
  getItem(key: string) {
    return workspace.layouts[key] ?? localStorage.getItem(key);
  },
  setItem(key: string, value: string) {
    workspace.layouts[key] = value;
    localStorage.setItem(key, value);
    saveWorkspace();
  },
};

export function usePanelLayout(id: string) {
  return useDefaultLayout({ id, storage: layoutStorage, onlySaveAfterUserInteractions: true });
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() => ({ ...initialSettings, handle: workspace.handle, language: workspace.language }));
  const update = useCallback((change: Partial<Settings>) => {
    if (change.language !== undefined || change.handle !== undefined) {
      workspace.language = change.language ?? workspace.language;
      workspace.handle = change.handle ?? workspace.handle;
      saveWorkspace();
    }
    setSettings((previous) => {
      const next = { ...previous, ...change };
      localStorage.setItem("settings", JSON.stringify(next));
      return next;
    });
  }, []);
  return [settings, update] as const;
}

export function useRecents() {
  const [recents, setRecents] = useState<Recent[]>(() => read("recents", []));
  const add = useCallback((recent: Recent) => {
    setRecents((previous) => {
      const next = [recent, ...previous.filter((r) => r.code !== recent.code)].slice(0, 15);
      localStorage.setItem("recents", JSON.stringify(next));
      return next;
    });
  }, []);
  return [recents, add] as const;
}
