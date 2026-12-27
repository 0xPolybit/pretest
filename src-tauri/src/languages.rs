//! Language IDs must match `src/lib/languages.ts`.

use std::{collections::BTreeMap, path::PathBuf};

use serde::Serialize;

use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

use crate::{Res, store::Store, text};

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

pub type ToolPaths = BTreeMap<String, PathBuf>;

pub fn locate(tool: &str, paths: &ToolPaths) -> Option<PathBuf> {
    if let Some(path) = paths.get(tool) {
        return if path.is_absolute() && path.is_file() { which::which(path).ok() } else { None };
    }
    tool.split('|').find_map(|name| which::which(name).ok())
}

#[derive(Serialize)]
pub struct Tool {
    id: &'static str,
    name: String,
    languages: Vec<&'static str>,
    path: Option<PathBuf>,
    custom: bool,
    available: bool,
}

fn tools(paths: &ToolPaths) -> Vec<Tool> {
    let mut tools: Vec<Tool> = Vec::new();
    for language in LANGUAGES {
        for command in [language.compile, language.run] {
            let Some(&id) = command.first() else { continue };
            if id == EXE {
                continue;
            }
            if let Some(tool) = tools.iter_mut().find(|t| t.id == id) {
                tool.languages.push(language.id);
                continue;
            }
            let found = locate(id, paths);
            tools.push(Tool {
                id,
                name: id.replace('|', " or "),
                languages: vec![language.id],
                available: found.is_some(),
                path: paths.get(id).cloned().or(found),
                custom: paths.contains_key(id),
            });
        }
    }
    tools
}

#[tauri::command(async)]
pub fn toolchain(store: State<'_, Store>) -> Res<Vec<Tool>> {
    Ok(tools(&store.tool_paths()?))
}

// Only a native selection can authorize a new executable. Never accept its path from the webview.
#[tauri::command(async)]
pub fn configure_tool(app: AppHandle, store: State<'_, Store>, id: &str, reset: bool) -> Res<Vec<Tool>> {
    let mut paths = store.tool_paths()?;
    let tool = tools(&paths).into_iter().find(|t| t.id == id).ok_or("Unknown tool")?;
    if reset {
        paths.remove(id);
    } else {
        let selected = app.dialog().file().set_title(format!("Choose executable for {}", tool.name))
            .blocking_pick_file();
        let Some(file) = selected else { return Ok(tools(&paths)) };
        let path = file.into_path().map_err(text)?;
        if !path.is_absolute() || !path.is_file() || which::which(&path).is_err() {
            return Err("Choose an executable file.".into());
        }
        paths.insert(id.to_owned(), path);
    }
    store.save_tool_paths(&paths)?;
    Ok(tools(&paths))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shared_compiler_overrides_survive_reopening_and_reset() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store(dir.path().to_owned());
        let executable = std::env::current_exe().unwrap();
        let mut paths = store.tool_paths().unwrap();
        paths.insert("g++".into(), executable.clone());
        store.save_tool_paths(&paths).unwrap();
        let saved = store.tool_paths().unwrap();
        let compiler = tools(&saved).into_iter().find(|t| t.id == "g++").unwrap();
        assert_eq!(compiler.languages, ["cpp17", "cpp20"]);
        assert!(compiler.available && compiler.custom);
        assert_eq!(compiler.path, Some(executable));
        paths.remove("g++");
        store.save_tool_paths(&paths).unwrap();
        assert!(store.tool_paths().unwrap().is_empty());
    }

    #[test]
    fn missing_override_does_not_silently_switch_compilers() {
        let mut paths = ToolPaths::new();
        paths.insert("rustc".into(), std::env::temp_dir().join("pretest-missing-rustc"));
        assert!(locate("rustc", &paths).is_none());
    }
}
