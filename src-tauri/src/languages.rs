//! How each language is compiled and run. Ids match `src/lib/languages.ts`.

use std::path::PathBuf;

use serde::Serialize;

use crate::Res;

/// Placeholder for the compiled program's path.
pub const EXE: &str = "{exe}";

pub struct Language {
    pub id: &'static str,
    pub file: &'static str,
    /// Empty for interpreted languages. The first word lists alternatives, separated by `|`.
    pub compile: &'static [&'static str],
    pub run: &'static [&'static str],
}

const fn lang(
    id: &'static str,
    file: &'static str,
    compile: &'static [&'static str],
    run: &'static [&'static str],
) -> Language {
    Language { id, file, compile, run }
}

// Codeforces gives solutions a 256 MB stack; Windows would give them 1 MB.
#[cfg(windows)]
const STACK: &str = "-Wl,--stack=268435456";
#[cfg(not(windows))]
const STACK: &str = "-O2";

static LANGUAGES: &[Language] = &[
    lang("cpp17", "main.cpp", &["g++", "-std=c++17", "-O2", STACK, "main.cpp", "-o", EXE], &[EXE]),
    lang("cpp20", "main.cpp", &["g++", "-std=c++20", "-O2", STACK, "main.cpp", "-o", EXE], &[EXE]),
    lang("c11", "main.c", &["gcc", "-std=c11", "-O2", STACK, "main.c", "-o", EXE, "-lm"], &[EXE]),
    lang("java", "Main.java", &["javac", "-encoding", "UTF-8", "Main.java"], &["java", "-Xss64m", "-cp", ".", "Main"]),
    lang("python", "main.py", &[], &["py|python3|python", "main.py"]),
    lang("pypy", "main.py", &[], &["pypy3|pypy", "main.py"]),
    lang("rust", "main.rs", &["rustc", "--edition=2021", "-O", "main.rs", "-o", EXE], &[EXE]),
    lang("go", "main.go", &["go", "build", "-o", EXE, "main.go"], &[EXE]),
    lang("javascript", "main.js", &[], &["node", "main.js"]),
    lang("kotlin", "main.kt", &["kotlinc", "main.kt", "-include-runtime", "-d", "main.jar"], &["java", "-Xss64m", "-jar", "main.jar"]),
    lang("csharp", "main.cs", &["csc", "/nologo", "/optimize", "/out:main.exe", "main.cs"], &[EXE]),
    lang("php", "main.php", &[], &["php", "main.php"]),
    lang("ruby", "main.rb", &[], &["ruby", "main.rb"]),
    lang("perl", "main.pl", &[], &["perl", "main.pl"]),
    lang("scala", "Main.scala", &["scalac", "Main.scala"], &["scala", "-cp", ".", "Main"]),
];

pub fn find(id: &str) -> Res<&'static Language> {
    LANGUAGES.iter().find(|l| l.id == id).ok_or_else(|| format!("Unknown language “{id}”"))
}

/// First of the `a|b|c` alternatives found on PATH.
pub fn locate(tool: &str) -> Option<PathBuf> {
    tool.split('|').find_map(|name| which::which(name).ok())
}

#[derive(Serialize)]
pub struct Tool {
    name: String,
    path: Option<PathBuf>,
}

#[tauri::command(async)]
pub fn toolchain(language: &str) -> Res<Vec<Tool>> {
    let language = find(language)?;
    Ok([language.compile, language.run]
        .iter()
        .filter_map(|command| command.first())
        .filter(|tool| **tool != EXE)
        .map(|tool| Tool { name: tool.replace('|', " or "), path: locate(tool) })
        .collect())
}
