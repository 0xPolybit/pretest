import { DotsThreeVerticalIcon, PaperPlaneTiltIcon, PlayIcon, StopIcon, WarningIcon } from "@phosphor-icons/react";
import { getVersion } from "@tauri-apps/api/app";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Group, Panel } from "react-resizable-panels";
import { CompilerPaths } from "@/components/CompilerPaths";
import { ContestProblems } from "@/components/ContestProblems";
import { Contests } from "@/components/Contests";
import { Editor, type EditorDocument, type EditorHandle } from "@/components/Editor";
import { Gutter } from "@/components/Gutter";
import { Hint } from "@/components/IconButton";
import { ImportSubmission } from "@/components/ImportSubmission";
import { Pane } from "@/components/Pane";
import { Preferences } from "@/components/Preferences";
import { ProblemPicker } from "@/components/ProblemPicker";
import { ProfileScreen } from "@/components/ProfileScreen";
import { type Screen, Sidebar } from "@/components/Sidebar";
import { StatementPane } from "@/components/StatementPane";
import { type RunState, TestsPane } from "@/components/TestsPane";
import { TitleBar } from "@/components/TitleBar";
import {
  canInstallUpdate,
  checkUpdate,
  clearCache,
  exportFile,
  fetchProblem,
  fetchSheets,
  fetchProblemSubmissions,
  findUpdate,
  installUpdate,
  listSnapshots,
  loadSource,
  loadTests,
  openLogs,
  readSnapshot,
  runTests,
  SCRATCH,
  type Sheet,
  saveSource,
  saveTests,
  stopRun,
  takeSnapshot,
  type Tool,
  toolchain,
} from "@/lib/backend";
import { createAutosave } from "@/lib/autosave";
import { parseCode, splitCode } from "@/lib/code";
import type { Contest } from "@/lib/contests";
import { findLanguage, LANGUAGES } from "@/lib/languages";
import { latestMatchingSubmission, problemStatus, type Submission } from "@/lib/profile";
import { DEFAULT_SETTINGS, FONT_SIZES, flushWorkspace, read, usePanelLayout, useRecents, useSettings } from "@/lib/settings";
import { parseStatement, type Statement } from "@/lib/statement";
import { formatReport, isFailure, parseTests, type TestCase, type TestInput } from "@/lib/tests";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@/ui/alert-dialog";
import { Button } from "@/ui/button";
import { Dialog, DialogPopup, DialogTitle } from "@/ui/dialog";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuSub,
  MenuSubPopup,
  MenuSubTrigger,
  MenuTrigger,
} from "@/ui/menu";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "@/ui/select";
import { toastManager } from "@/ui/toast";

const IDLE: RunState = { running: false, current: null, results: {}, compileError: null, stale: false };
const UPDATE_RESUME = "resume-after-update";
const LANGUAGE_ITEMS = LANGUAGES.map((l) => ({ value: l.id, label: l.name }));

/** A null statement identifies the scratch editor. */
type Problem = { code: string; statement: Statement | null; contestPage: boolean };

const notifyError = (title: string, error: unknown) =>
  toastManager.add({ type: "error", title, description: String(error) });

const newTest = (test?: TestInput): TestCase => ({
  id: crypto.randomUUID(),
  custom: true,
  input: test?.input ?? "",
  expected: test?.expected ?? "",
});

function autosave() {
  return createAutosave((error) => notifyError("Your changes were not saved", error));
}

export function App() {
  const [settings, updateSettings] = useSettings();
  const [recents, addRecent] = useRecents();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [document, setDocument] = useState<EditorDocument>({ text: "", cursor: 0 });
  const [tests, setTests] = useState<TestCase[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [run, setRun] = useState<RunState>(IDLE);
  const [tools, setTools] = useState<Tool[]>([]);
  const [snapshots, setSnapshots] = useState<number[]>([]);
  const [screen, setScreen] = useState<Screen | "paths" | "contest">("problem");
  const [activeContest, setActiveContest] = useState<Contest | null>(null);
  const [availableUpdate, setAvailableUpdate] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [resumeAfterUpdate] = useState(() => read<Pick<Problem, "code" | "contestPage"> | null>(UPDATE_RESUME, null));
  const checkingUpdate = useRef(false);
  const installingUpdate = useRef(false);
  const [dialog, setDialog] = useState<"picker" | "import" | "clearCode" | null>(null);
  const editor = useRef<EditorHandle>(null);
  const request = useRef(0);
  const runId = useRef(0);
  const columns = usePanelLayout("columns");
  const rows = usePanelLayout("rows");

  const language = findLanguage(settings.language);
  const selected = tests.find((t) => t.id === selectedId) ?? tests[0];
  const missingTools = (id: string) => tools.filter((t) => !t.available && t.languages.includes(id)).map((t) => t.name);
  const missing = missingTools(language.id);
  const realCode = problem && problem.code !== SCRATCH ? problem.code : null;

  const status = realCode === null ? null : problemStatus(submissions, splitCode(realCode).index);
  const match = latestMatchingSubmission(submissions, language.id);

  const [source] = useState(autosave);
  const [testFile] = useState(autosave);

  // Finish saving before replacing the editor contents. Scratch documents have no snapshots.
  const leaveEditor = async () => {
    if (!problem) return;
    await Promise.all([source.flush(), testFile.flush()]);
    await takeSnapshot(problem.code, language.id);
  };

  const cancelRun = () => {
    runId.current++;
    void stopRun();
    setRun((r) => ({ ...r, running: false, current: null }));
  };

  const showSource = (saved: string | null, languageId: string) => {
    if (saved !== null) {
      setDocument({ text: saved, cursor: 0 });
      return;
    }
    const indent = settings.softTabs ? " ".repeat(settings.tabSize) : "\t";
    const template = findLanguage(languageId).template.replaceAll("\t", indent);
    setDocument({ text: template.replace("|", ""), cursor: template.indexOf("|") });
  };

  const open = async (code: string, contestPage = false) => {
    if (!contestPage) setScreen("problem");
    if (code === problem?.code) {
      if (contestPage) {
        setProblem({ ...problem, contestPage });
        setScreen("problem");
      }
      setDialog(null);
      return;
    }
    const mine = ++request.current;
    setLoading(code);
    setLoadError(null);
    try {
      const statement = code === SCRATCH ? null : parseStatement(await fetchProblem(code, false, contestPage));
      if (mine !== request.current) return;
      await leaveEditor();
      const [saved, custom] = await Promise.all([loadSource(code, language.id), loadTests(code)]);
      if (mine !== request.current) return;
      const samples = (statement?.samples ?? []).map((s, i) => ({ ...s, id: `sample-${i}`, custom: false }));
      cancelRun();
      setRun(IDLE);
      showSource(saved, language.id);
      setTests([...samples, ...custom.map(newTest)]);
      setSelectedId(null);
      setSubmissions([]);
      setSheets([]);
      setProblem({ code, statement, contestPage });
      if (contestPage) setScreen((current) => current === "contest" ? "problem" : current);
      setDialog(null);
      if (statement) {
        addRecent({ code, title: statement.title });
        // Sheet lookup must not block opening a cached problem offline.
        fetchSheets(code).then((found) => mine === request.current && setSheets(found), console.warn);
      }
    } catch (error) {
      if (mine !== request.current) return;
      if (contestPage) {
        notifyError(`Could not open ${code}`, error);
      } else {
        setLoadError(String(error));
        if (realCode) setDialog("picker");
      }
    } finally {
      if (mine === request.current) setLoading(null);
    }
  };

  const refresh = async () => {
    const code = realCode!;
    const contestPage = problem!.contestPage;
    const mine = ++request.current;
    setLoading(code);
    try {
      const statement = parseStatement(await fetchProblem(code, true, contestPage));
      if (mine !== request.current) return;
      setProblem({ code, statement, contestPage });
      const samples = statement.samples.map((s, i) => ({ ...s, id: `sample-${i}`, custom: false }));
      setTests((all) => [...samples, ...all.filter((t) => t.custom)]);
    } catch (error) {
      if (mine === request.current) notifyError("The statement was not updated", error);
    } finally {
      if (mine === request.current) setLoading(null);
    }
  };

  const changeLanguage = async (id: string) => {
    try {
      await leaveEditor();
      const saved = await loadSource(problem!.code, id);
      cancelRun();
      setRun(IDLE);
      showSource(saved, id);
      updateSettings({ language: id });
    } catch (error) {
      notifyError("The language was not changed", error);
    }
  };

  const restoreSnapshot = async (stamp: number) => {
    try {
      const old = await readSnapshot(realCode!, language.id, stamp);
      await leaveEditor();
      editor.current!.replace(old);
    } catch (error) {
      notifyError("The snapshot was not restored", error);
    }
  };

  const changeTests = (next: TestCase[]) => {
    setTests(next);
    testFile.schedule(() => saveTests(problem!.code, next.filter((t) => t.custom)));
  };

  const addTests = (added: TestInput[] = [{ input: "", expected: "" }]) => {
    const created = added.map(newTest);
    changeTests([...tests, ...created]);
    setSelectedId(created[0].id);
  };

  const editTest = (id: string, change: Partial<TestInput>) => {
    changeTests(tests.map((t) => (t.id === id ? { ...t, ...change } : t)));
    setRun((r) => {
      const { [id]: _, ...results } = r.results;
      return { ...r, results };
    });
  };

  const deleteTest = (id: string) => {
    const index = tests.findIndex((t) => t.id === id);
    const removed = tests[index];
    const rest = tests.filter((t) => t.id !== id);
    changeTests(rest);
    setSelectedId((rest[index] ?? rest.at(-1))?.id ?? null);
    const { code } = problem!;
    const toast = toastManager.add({
      title: "Pretest deleted",
      actionProps: {
        children: "Undo",
        onClick: () => {
          toastManager.close(toast);
          latest.current.undoDelete(code, removed);
        },
      },
    });
  };

  const undoDelete = (code: string, removed: TestCase) => {
    if (problem?.code !== code || tests.some((t) => t.id === removed.id)) return;
    changeTests([...tests, removed]);
    setSelectedId(removed.id);
  };

  const importTests = (text: string) => {
    const found = parseTests(text);
    if (found.length > 0) addTests(found);
    else notifyError("No pretests found", "Use JSON, or text with “Input:” and “Expected:” headings.");
  };

  const copy = async (text: string, message = "Copied") => {
    await navigator.clipboard.writeText(text);
    toastManager.add({ type: "success", title: message });
  };

  const execute = async (chosen: TestCase[]) => {
    if (!problem || run.running) return;
    if (chosen.length === 0) {
      addTests();
      return;
    }
    const mine = ++runId.current;
    const current = () => mine === runId.current;
    let firstFailure: string | null = null;
    setRun({ ...IDLE, running: true });
    try {
      const outcome = await runTests(
        {
          language: language.id,
          source: editor.current!.getSource(),
          tests: chosen.map(({ input, expected }) => ({ input, expected })),
          timeLimitMs: Math.max(settings.minTimeLimit * 1000, problem.statement?.timeLimitMs ?? 0),
          outputLimit: settings.outputLimitMb * 1024 * 1024,
        },
        (event) => {
          if (!current()) return;
          const { id } = chosen[event.index];
          if (event.type === "started") {
            setRun((r) => ({ ...r, current: id }));
            return;
          }
          if (isFailure(event.result.verdict) && !firstFailure) {
            firstFailure = id;
            setSelectedId(id);
          }
          setRun((r) => ({ ...r, results: { ...r.results, [id]: event.result } }));
        },
      );
      if (!current()) return;
      setRun((r) => ({
        ...r,
        running: false,
        current: null,
        compileError: outcome.type === "compileError" ? outcome.log : null,
      }));
    } catch (error) {
      if (!current()) return;
      setRun(IDLE);
      notifyError("Your code did not run", error);
    }
  };

  const submit = async () => {
    await copy(editor.current!.getSource(), "Code copied. Paste it on Codeforces.");
    if (realCode && problem?.contestPage) {
      const { contest, index } = splitCode(realCode);
      await openUrl(`https://codeforces.com/contest/${contest}/submit/${index}`);
    } else {
      await openUrl("https://codeforces.com/problemset/submit");
    }
  };

  const zoom = (step: number | null) => {
    const inEditor = window.document.activeElement?.closest(".cm-editor");
    const key = inEditor || !problem?.statement ? "editorSize" : "statementSize";
    const size = step === null ? DEFAULT_SETTINGS[key] : settings[key] + step;
    updateSettings({ [key]: Math.min(FONT_SIZES.max, Math.max(FONT_SIZES.min, size)) });
  };

  const checkForUpdate = async (silent: boolean) => {
    if (checkingUpdate.current || installingUpdate.current) return;
    checkingUpdate.current = true;
    try {
      const version = await getVersion();
      const tag = await findUpdate(version);
      const found = tag && await canInstallUpdate() ? await checkUpdate() : null;
      setAvailableUpdate(found);
      if (found) {
        if (!silent) toastManager.add({ type: "info", title: `Pretest ${found} is ready to install from the sidebar` });
      } else if (tag && !silent) {
        toastManager.add({
          type: "info",
          title: `Pretest ${tag} is available`,
          timeout: 0,
          actionProps: {
            children: "Download",
            onClick: () => openUrl("https://github.com/0xPolybit/pretest/releases/latest"),
          },
        });
      } else if (!silent) {
        toastManager.add({ type: "success", title: `Pretest ${version} is the latest version` });
      }
    } catch (error) {
      if (!silent) notifyError("Could not check for updates", error);
    } finally {
      checkingUpdate.current = false;
    }
  };

  const applyUpdate = async () => {
    if (!availableUpdate || installingUpdate.current) return;
    if (!problem || loading || run.running || dialog) {
      toastManager.add({ type: "info", title: "Finish your current action before updating Pretest" });
      return;
    }
    installingUpdate.current = true;
    setUpdating(true);
    try {
      await Promise.all([leaveEditor(), flushWorkspace()]);
      localStorage.setItem(UPDATE_RESUME, JSON.stringify({ code: problem.code, contestPage: problem.contestPage }));
      await installUpdate(availableUpdate);
    } catch (error) {
      localStorage.removeItem(UPDATE_RESUME);
      installingUpdate.current = false;
      setUpdating(false);
      notifyError("Pretest could not install the update", error);
    }
  };

  const shortcuts: Record<string, () => void> = {
    n: () => problem && openPicker(),
    e: () => void open(SCRATCH),
    r: () => void execute(tests),
    enter: () => void execute(tests),
    p: () => setScreen("settings"),
    "shift+t": () => problem && addTests(),
    f: () => editor.current?.find(false),
    h: () => editor.current?.find(true),
    g: () => editor.current?.goToLine(),
    "=": () => zoom(1),
    "shift++": () => zoom(1),
    "+": () => zoom(1),
    "-": () => zoom(-1),
    "0": () => zoom(null),
  };
  const openPicker = () => {
    setScreen("problem");
    setLoadError(null);
    if (realCode) setDialog("picker");
    else requestAnimationFrame(() => window.document.querySelector<HTMLInputElement>("#home-problem")?.select());
  };

  // Listeners registered once read the current closures from here.
  const latest = useRef({ open, shortcuts, leaveEditor, undoDelete, dialog });
  latest.current = { open, shortcuts, leaveEditor, undoDelete, dialog };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "F5") event.preventDefault();
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = `${event.shiftKey ? "shift+" : ""}${event.key.toLowerCase()}`;
      const action = latest.current.shortcuts[key];
      if (!action) return;
      event.preventDefault();
      event.stopPropagation();
      if (latest.current.dialog === null && !installingUpdate.current) action();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  useEffect(() => {
    const openLinks = (urls: string[] | null) => {
      if (installingUpdate.current) return;
      const code = urls?.map(parseCode).find((c) => c !== null);
      if (code) void latest.current.open(code);
    };
    localStorage.removeItem(UPDATE_RESUME);
    const resumedCode = resumeAfterUpdate && parseCode(resumeAfterUpdate.code);
    void latest.current.open(resumedCode || SCRATCH, !!resumedCode && !!resumeAfterUpdate?.contestPage);
    void getCurrent().then(openLinks);
    const unlistenLinks = onOpenUrl(openLinks);
    const appWindow = getCurrentWindow();
    const unlistenClose = appWindow.onCloseRequested(async (event) => {
      if (installingUpdate.current) {
        event.preventDefault();
        return;
      }
      try {
        await latest.current.leaveEditor();
      } catch (error) {
        event.preventDefault();
        notifyError("Pretest stayed open because your code was not saved", error);
      }
    });
    void appWindow.show();
    void checkForUpdate(true);
    const updateTimer = window.setInterval(() => void checkForUpdate(true), 30 * 60_000);
    return () => {
      clearInterval(updateTimer);
      void unlistenLinks.then((stop) => stop());
      void unlistenClose.then((stop) => stop());
    };
  }, []);

  useLayoutEffect(() => {
    const classes = window.document.documentElement.classList;
    classes.toggle("dark", settings.theme !== "light");
    classes.toggle("black", settings.theme === "black");
  }, [settings.theme]);

  useEffect(() => {
    let live = true;
    toolchain().then((found) => live && setTools(found), (error) => {
      if (live) notifyError("Could not load compiler paths", error);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    setSubmissions([]);
    if (!realCode || !settings.handle) return;
    let live = true;
    fetchProblemSubmissions(settings.handle, realCode).then((found) => live && setSubmissions(found), console.warn);
    return () => {
      live = false;
    };
  }, [realCode, settings.handle]);

  const picker = (
    <ProblemPicker error={loadError} loading={loading} onOpen={(code) => void open(code)} recents={recents} />
  );

  const menu = (
    <Menu
      onOpenChange={(isOpen) => {
        if (isOpen && realCode) listSnapshots(realCode, language.id).then(setSnapshots, console.error);
      }}
    >
      <MenuTrigger render={<Button aria-label="Menu" size="icon-sm" variant="ghost" />}>
        <DotsThreeVerticalIcon weight="bold" />
      </MenuTrigger>
      <MenuPopup align="end" className="min-w-56">
        <MenuItem disabled={!problem} onClick={openPicker}>
          Open problem
          <MenuShortcut>Ctrl N</MenuShortcut>
        </MenuItem>
        <MenuItem onClick={() => void open(SCRATCH)}>
          Empty editor
          <MenuShortcut>Ctrl E</MenuShortcut>
        </MenuItem>
        <MenuSub>
          <MenuSubTrigger disabled={!realCode || snapshots.length === 0}>Restore snapshot</MenuSubTrigger>
          <MenuSubPopup>
            {snapshots.map((stamp) => (
              <MenuItem key={stamp} onClick={() => void restoreSnapshot(stamp)}>
                {new Date(stamp).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </MenuItem>
            ))}
          </MenuSubPopup>
        </MenuSub>
        <MenuSeparator />
        <MenuItem
          onClick={() =>
            clearCache("problems").then(
              () => toastManager.add({ type: "success", title: "Downloaded problems cleared" }),
              (error) => notifyError("Downloaded problems were not cleared", error),
            )
          }
        >
          Clear downloaded problems
        </MenuItem>
        <MenuItem onClick={() => setDialog("clearCode")}>Delete saved code…</MenuItem>
        <MenuSeparator />
        <MenuItem onClick={() => void checkForUpdate(false)}>Check for updates</MenuItem>
        <MenuItem onClick={() => openLogs().catch((error) => notifyError("Could not open the logs", error))}>
          Open logs
        </MenuItem>
        <MenuItem onClick={() => openUrl("https://github.com/0xPolybit/pretest#readme")}>Pretest on GitHub</MenuItem>
      </MenuPopup>
    </Menu>
  );

  const workspace = problem && (
    <Group defaultLayout={rows.defaultLayout} onLayoutChanged={rows.onLayoutChanged} orientation="vertical">
      <Panel className="flex flex-col overflow-hidden rounded-xl bg-background" id="editor" minSize={200}>
        <div className="flex h-11 shrink-0 items-center gap-1.5 px-2">
          <Select items={LANGUAGE_ITEMS} onValueChange={(id) => id && void changeLanguage(id)} value={language.id}>
            <SelectTrigger
              aria-label="Language"
              className="w-auto min-w-0 border-transparent bg-transparent shadow-none before:hidden hover:bg-accent dark:bg-transparent dark:hover:bg-accent"
              size="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectPopup alignItemWithTrigger={false} className="min-w-36">
              {LANGUAGE_ITEMS.map(({ value, label }) => {
                const unavailable = missingTools(value);
                return (
                  <SelectItem
                    className={unavailable.length ? "text-muted-foreground data-highlighted:text-muted-foreground" : undefined}
                    key={value}
                    title={unavailable.length ? `${unavailable.join(", ")} not found` : undefined}
                    value={value}
                  >
                    {label}
                  </SelectItem>
                );
              })}
            </SelectPopup>
          </Select>
          {missing.length > 0 && (
            <Hint label={`Choose ${missing.join(" and ")} in Settings → Compiler paths to run ${language.name}.`}>
              <span className="flex items-center gap-1.5 truncate text-sm text-warning" tabIndex={0}>
                <WarningIcon className="size-4 shrink-0" weight="fill" />
                {missing.join(", ")} not found
              </span>
            </Hint>
          )}
          <div className="ms-auto flex gap-1.5">
            {realCode && match?.problem.contestId && (
              <Hint label={`Import the latest ${match.programmingLanguage} submission by ${settings.handle}`}>
                <Button
                  disabled={!!loading || run.running}
                  onClick={() => setDialog("import")}
                  size="sm"
                  variant="ghost"
                >
                  Import
                </Button>
              </Hint>
            )}
            {realCode && (
              <Hint label="Copies your code and opens the submit page">
                <Button onClick={() => void submit()} size="sm" variant="ghost">
                  <PaperPlaneTiltIcon />
                  Submit
                </Button>
              </Hint>
            )}
            {run.running ? (
              <Button className="keycap w-20" onClick={cancelRun} size="sm">
                <StopIcon weight="fill" />
                Stop
              </Button>
            ) : (
              <Hint label="Run every pretest" shortcut="Ctrl R">
                <Button className="keycap w-20" onClick={() => void execute(tests)} size="sm">
                  <PlayIcon weight="fill" />
                  Run
                </Button>
              </Hint>
            )}
          </div>
        </div>
        <Editor
          document={document}
          languageId={language.id}
          onChange={() => {
            const text = editor.current!.getSource();
            source.schedule(() => saveSource(problem.code, language.id, text));
            setRun((r) => (r.stale || r.running ? r : { ...r, stale: true }));
          }}
          ref={editor}
          settings={settings}
        />
      </Panel>
      <Gutter horizontal label="Resize editor and pretests" />
      <Panel className="overflow-hidden rounded-xl bg-background" defaultSize="34%" id="tests" minSize={160}>
        <TestsPane
          onAdd={addTests}
          onCopy={(text) => void copy(text)}
          onCopyReport={() => void copy(formatReport(language.name, tests, run.results))}
          onDelete={deleteTest}
          onEdit={editTest}
          onExport={() =>
            exportFile(
              `${realCode ?? "pretests"}.json`,
              JSON.stringify(tests.map(({ input, expected }) => ({ input, expected })), null, 2),
            ).then(
              (saved) => saved && toastManager.add({ type: "success", title: "Pretests exported" }),
              (error) => notifyError("The pretests were not exported", error),
            )
          }
          onImport={importTests}
          onRunOne={(id) => void execute(tests.filter((t) => t.id === id))}
          onSelect={setSelectedId}
          run={run}
          selected={selected}
          tests={tests}
        />
      </Panel>
    </Group>
  );

  return (
    <div className="flex h-full flex-col">
      <TitleBar
        handle={settings.handle}
        loading={loading !== null}
        menu={menu}
        onOpenPicker={openPicker}
        onOpenCodeforces={() => void openUrl(`https://codeforces.com/profile/${encodeURIComponent(settings.handle)}`)
          .catch((error) => notifyError("Could not open Codeforces", error))}
        onRemoveAccount={() => updateSettings({ handle: "" })}
        onOpenProfile={() => setScreen("profile")}
        problem={problem && { code: realCode, title: problem.statement?.title ?? "Empty editor" }}
      />
      <div className="flex min-h-0 flex-1 pe-1.5 pb-1.5">
        <Sidebar
          onSelect={(next) => setScreen(next === "contests" && activeContest ? "contest" : next)}
          screen={screen === "paths" ? "settings" : screen === "contest" ? "contests" : screen}
          update={availableUpdate ? { version: availableUpdate, install: () => void applyUpdate() } : undefined}
        />
        <main className="min-w-0 flex-1">
          {problem ? (
            <Group defaultLayout={columns.defaultLayout} onLayoutChanged={columns.onLayoutChanged}>
              <Panel className="overflow-hidden rounded-xl bg-background" defaultSize="44%" id="statement" minSize={320}>
                <div className="h-full motion-safe:animate-enter" hidden={screen !== "problem"} key={problem.code}>
                  {problem.statement ? (
                    <StatementPane
                      code={problem.code}
                      contestPage={problem.contestPage}
                      fontSize={settings.statementSize}
                      onRefresh={() => void refresh()}
                      onToggleExamples={() => updateSettings({ showExamples: !settings.showExamples })}
                      refreshing={loading === problem.code}
                      sheets={sheets}
                      showExamples={settings.showExamples}
                      statement={problem.statement}
                      status={status}
                    />
                  ) : (
                    <section className="mx-auto flex h-full max-w-[46.625rem] flex-col py-6 ps-7 pe-9.5" aria-label="Open a problem">
                      <h1 className="mb-4 text-xl font-semibold">Open a problem</h1>
                      <ProblemPicker
                        error={loadError}
                        home={{ handle: settings.handle, onProfile: () => setScreen("profile") }}
                        loading={loading}
                        onOpen={(code) => void open(code)}
                        recents={recents}
                      />
                    </section>
                  )}
                </div>
                {screen === "contest" && activeContest ? (
                  <ContestProblems
                    contest={activeContest}
                    key={activeContest.id}
                    onBack={() => {
                      setActiveContest(null);
                      setScreen("contests");
                    }}
                    onOpen={(code) => void open(code, true)}
                    opening={loading}
                  />
                ) : screen === "contests" ? (
                  <Contests handle={settings.handle} key={settings.handle} onOpen={(contest) => {
                    setActiveContest(contest);
                    setScreen("contest");
                  }} />
                ) : screen === "paths" ? (
                  <CompilerPaths tools={tools} onChange={setTools} onBack={() => setScreen("settings")} />
                ) : screen !== "problem" && (
                  <Pane key={screen} title={screen === "settings" ? "Settings" : "Profile"}>
                    {screen === "settings" ? (
                      <Preferences onChange={updateSettings} onPaths={() => setScreen("paths")} settings={settings} />
                    ) : (
                      <ProfileScreen handle={settings.handle} onHandleChange={(handle) => updateSettings({ handle })} />
                    )}
                  </Pane>
                )}
              </Panel>
              <Gutter label="Resize statement and editor" />
              <Panel id="work" minSize={460}>
                {workspace}
              </Panel>
            </Group>
          ) : (
            <div className="mx-auto max-w-md pt-12">{loadError && picker}</div>
          )}
        </main>
      </div>

      {dialog === "import" && realCode && match && (
        <ImportSubmission
          code={realCode}
          handle={settings.handle}
          onClose={() => setDialog(null)}
          onImport={async (text) => {
            const current = request.current;
            try {
              await leaveEditor();
              if (current !== request.current) return;
              editor.current!.replace(text);
              await source.flush();
              setDialog(null);
            } catch (error) {
              notifyError("Could not save the import", error);
            }
          }}
          submission={match}
        />
      )}
      <Dialog onOpenChange={(isOpen) => !isOpen && setDialog(null)} open={dialog === "picker"}>
        <DialogPopup className="max-h-[60vh] max-w-md p-2" showCloseButton={false}>
          <DialogTitle className="sr-only">Open a problem</DialogTitle>
          {picker}
        </DialogPopup>
      </Dialog>
      <AlertDialog open={updating}>
        <AlertDialogPopup className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Updating Pretest to {availableUpdate}</AlertDialogTitle>
            <AlertDialogDescription role="status">
              Pretest saves your work, installs the update, then reopens your problem.
            </AlertDialogDescription>
          </AlertDialogHeader>
        </AlertDialogPopup>
      </AlertDialog>
      <AlertDialog onOpenChange={(isOpen) => !isOpen && setDialog(null)} open={dialog === "clearCode"}>
        <AlertDialogPopup className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-semibold text-base">Delete all saved code?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes your solutions and snapshots for every problem from this computer. You can’t undo it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="ghost" />}>Cancel</AlertDialogClose>
            <Button
              onClick={async () => {
                setDialog(null);
                try {
                  await clearCache("code");
                  toastManager.add({ type: "success", title: "Saved code deleted" });
                } catch (error) {
                  notifyError("The saved code was not deleted", error);
                }
              }}
              variant="destructive"
            >
              Delete code
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>
  );
}
