import { indentWithTab } from "@codemirror/commands";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { gotoLine, openSearchPanel, search } from "@codemirror/search";
import { Compartment, EditorState, type Extension, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import { findLanguage } from "@/lib/languages";
import type { Settings } from "@/lib/settings";

const highlighting = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.meta, t.bool, t.null], color: "var(--syntax-keyword)" },
  { tag: [t.typeName, t.className, t.namespace], color: "var(--syntax-type)" },
  { tag: [t.string, t.special(t.string), t.character, t.regexp], color: "var(--syntax-string)" },
  { tag: [t.number, t.escape], color: "var(--syntax-number)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "var(--syntax-function)" },
  { tag: t.comment, color: "var(--syntax-comment)" },
]);

const theme = EditorView.theme({
  "&": { backgroundColor: "transparent", color: "var(--foreground)" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.6" },
  ".cm-content": { padding: "10px 0", caretColor: "var(--brand)" },
  ".cm-cursor": { borderLeft: "2px solid var(--brand)" },
  ".cm-line": { padding: "0 16px 0 8px" },
  ".cm-gutters": { backgroundColor: "var(--background)", border: "0", color: "var(--syntax-comment)" },
  ".cm-lineNumbers .cm-gutterElement": { minWidth: "38px", padding: "0 6px 0 12px" },
  ".cm-foldGutter .cm-gutterElement": { padding: "0 4px 0 0" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "var(--muted)" },
  ".cm-activeLineGutter": { color: "var(--foreground)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": {
    backgroundColor: "color-mix(in srgb, var(--brand) 28%, transparent) !important",
  },
  "&.cm-focused .cm-matchingBracket": { backgroundColor: "var(--input)", color: "inherit" },
  "&.cm-focused .cm-nonmatchingBracket": {
    backgroundColor: "color-mix(in srgb, var(--destructive) 25%, transparent)",
  },
  ".cm-selectionMatch": { backgroundColor: "var(--accent)" },
  ".cm-searchMatch": { backgroundColor: "color-mix(in srgb, var(--warning) 30%, transparent)" },
  ".cm-searchMatch-selected": { backgroundColor: "color-mix(in srgb, var(--warning) 60%, transparent)" },
  ".cm-foldPlaceholder": { backgroundColor: "var(--accent)", border: "0", color: "var(--muted-foreground)" },
  ".cm-tooltip": {
    backgroundColor: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: "var(--radius-md)",
    overflow: "hidden",
  },
  ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "var(--accent)", color: "inherit" },
});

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
    Prec.high(theme),
    basicSetup,
    syntaxHighlighting(highlighting),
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
