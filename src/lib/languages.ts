import { cpp } from "@codemirror/lang-cpp";
import { go } from "@codemirror/lang-go";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { php } from "@codemirror/lang-php";
import { python } from "@codemirror/lang-python";
import { rust } from "@codemirror/lang-rust";
import { type StreamParser, StreamLanguage } from "@codemirror/language";
import { csharp, kotlin, scala } from "@codemirror/legacy-modes/mode/clike";
import { perl } from "@codemirror/legacy-modes/mode/perl";
import { ruby } from "@codemirror/legacy-modes/mode/ruby";
import type { Extension } from "@codemirror/state";

/** `|` marks where the cursor starts. */
type Language = { id: string; name: string; syntax: () => Extension; template: string };

const legacy = (parser: StreamParser<unknown>) => () => StreamLanguage.define(parser);
const CPP = "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n\t|\n\treturn 0;\n}\n";
const PYTHON = 'import sys\n\ndef main():\n\t|pass\n\nif __name__ == "__main__":\n\tmain()\n';

/** Ids match `src-tauri/src/languages.rs`. */
export const LANGUAGES: Language[] = [
  { id: "cpp17", name: "C++17", syntax: cpp, template: CPP },
  { id: "cpp20", name: "C++20", syntax: cpp, template: CPP },
  { id: "c11", name: "C11", syntax: cpp, template: "#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n\t|\n\treturn 0;\n}\n" },
  { id: "java", name: "Java", syntax: java, template: "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n\tpublic static void main(String[] args) throws Exception {\n\t\tScanner sc = new Scanner(System.in);\n\t\t|\n\t\tsc.close();\n\t}\n}\n" },
  { id: "python", name: "Python 3", syntax: python, template: PYTHON },
  { id: "pypy", name: "PyPy 3", syntax: python, template: PYTHON },
  { id: "rust", name: "Rust", syntax: rust, template: "use std::io::{self, Read};\n\nfn main() {\n\tlet mut input = String::new();\n\tio::stdin().read_to_string(&mut input).unwrap();\n\t|\n}\n" },
  { id: "go", name: "Go", syntax: go, template: "package main\n\nfunc main() {\n\t|\n}\n" },
  { id: "javascript", name: "JavaScript", syntax: javascript, template: "function main() {\n\t|\n}\n\nmain();\n" },
  { id: "kotlin", name: "Kotlin", syntax: legacy(kotlin), template: "fun main() {\n\t|\n}\n" },
  { id: "csharp", name: "C#", syntax: legacy(csharp), template: "using System;\n\npublic class Program {\n\tpublic static void Main() {\n\t\t|\n\t}\n}\n" },
  { id: "php", name: "PHP", syntax: php, template: "<?php\n|" },
  { id: "ruby", name: "Ruby", syntax: legacy(ruby), template: "|" },
  { id: "perl", name: "Perl", syntax: legacy(perl), template: "use strict;\nuse warnings;\n\n|" },
  { id: "scala", name: "Scala", syntax: legacy(scala), template: "object Main {\n\tdef main(args: Array[String]): Unit = {\n\t\t|\n\t}\n}\n" },
];

export const findLanguage = (id: string) => LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0];
