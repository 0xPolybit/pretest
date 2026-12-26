import { useCallback, useState } from "react";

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

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...read("settings", {}) }));
  const update = useCallback((change: Partial<Settings>) => {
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
