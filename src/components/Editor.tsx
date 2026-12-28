import { indentWithTab } from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import { gotoLine, openSearchPanel, search } from "@codemirror/search";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import { editorTheme } from "@/lib/editor-theme";
import { findLanguage } from "@/lib/languages";
import type { Settings } from "@/lib/settings";

const language = new Compartment();
const preferences = new Compartment();

type Preferences = Pick<Settings, "editorSize" | "tabSize" | "softTabs" | "codeFolding">;

function preferencesFor({ editorSize, tabSize, softTabs, codeFolding }: Preferences): Extension {
  return [
    EditorState.tabSize.of(tabSize),
    indentUnit.of(softTabs ? " ".repeat(tabSize) : "\t"),
    EditorView.theme({
      "&": { fontSize: `${editorSize}px` },
      ".cm-foldGutter": codeFolding ? {} : { display: "none !important" },
    }),
  ];
}

/** A new document object resets the undo history, even if the text is unchanged. */
export type EditorDocument = { text: string; cursor: number };

export type EditorHandle = {
  getSource: () => string;
  /** Replaces the text as an edit that can be undone. */
  replace: (source: string) => void;
  focus: () => void;
  find: (replace: boolean) => void;
  goToLine: () => void;
};

export function Editor({
  ref,
  document: opened,
  languageId,
  settings,
  onChange,
}: {
  ref: Ref<EditorHandle>;
  document: EditorDocument;
  languageId: string;
  settings: Settings;
  onChange: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const latest = useRef({ languageId, settings, onChange });
  latest.current = { languageId, settings, onChange };

  const extensions = () => [
    editorTheme,
    basicSetup,
    search({ top: true }),
    EditorState.phrases.of({ "match case": "Match case", regexp: "Regex", "by word": "Whole word" }),
    keymap.of([indentWithTab]),
    language.of(findLanguage(latest.current.languageId).syntax()),
    preferences.of(preferencesFor(latest.current.settings)),
    EditorView.contentAttributes.of({ "aria-label": "Source code", spellcheck: "false" }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) latest.current.onChange();
    }),
  ];

  useEffect(() => {
    view.current = new EditorView({ parent: host.current! });
    return () => view.current!.destroy();
  }, []);

  useEffect(() => {
    view.current!.setState(
      EditorState.create({ doc: opened.text, selection: { anchor: opened.cursor }, extensions: extensions() }),
    );
    view.current!.focus();
  }, [opened]);

  useEffect(() => {
    view.current!.dispatch({ effects: language.reconfigure(findLanguage(languageId).syntax()) });
  }, [languageId]);

  const { editorSize, tabSize, softTabs, codeFolding } = settings;
  useEffect(() => {
    view.current!.dispatch({
      effects: preferences.reconfigure(preferencesFor({ editorSize, tabSize, softTabs, codeFolding })),
    });
  }, [editorSize, tabSize, softTabs, codeFolding]);

  useImperativeHandle(ref, () => ({
    getSource: () => view.current!.state.doc.toString(),
    replace: (insert) =>
      view.current!.dispatch({ changes: { from: 0, to: view.current!.state.doc.length, insert } }),
    focus: () => view.current!.focus(),
    find: (replace) => {
      openSearchPanel(view.current!);
      if (replace) view.current!.dom.querySelector<HTMLInputElement>(".cm-search [name=replace]")?.focus();
    },
    goToLine: () => gotoLine(view.current!),
  }));

  return <div className="min-h-0 flex-1 select-text" ref={host} />;
}
