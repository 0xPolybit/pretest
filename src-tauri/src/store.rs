use std::{
    fs, io,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{Res, languages, text};

const MAX_SNAPSHOTS: usize = 3;

pub struct Store(pub PathBuf);

#[derive(Serialize, Deserialize, PartialEq, Debug)]
pub struct CustomTest {
    input: String,
    expected: String,
}

/// Codes become file names, so only `1971D`, `1600F2` and the like get through.
pub fn check_code(code: &str) -> Res<()> {
    let digits = code.bytes().take_while(u8::is_ascii_digit).count();
    let index = &code.as_bytes()[digits..];
    let valid = (1..=6).contains(&digits)
        && (1..=3).contains(&index.len())
        && index[0].is_ascii_uppercase()
        && index[1..].iter().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit());
    if valid { Ok(()) } else { Err(format!("“{code}” is not a problem code")) }
}

fn write_atomic(path: &Path, content: &str) -> io::Result<()> {
    let dir = path.parent().unwrap();
    fs::create_dir_all(dir)?;
    let mut file = tempfile::NamedTempFile::new_in(dir)?;
    io::Write::write_all(&mut file, content.as_bytes())?;
    file.persist(path)?;
    Ok(())
}

fn read_optional(path: &Path) -> Res<Option<String>> {
    match fs::read_to_string(path) {
        Ok(content) => Ok(Some(content)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(text(e)),
    }
}

#[derive(Serialize, Deserialize)]
pub struct Workspace {
    #[serde(default)]
    handle: Option<String>,
    language: String,
    layouts: std::collections::BTreeMap<String, String>,
}

#[tauri::command]
pub fn load_workspace(store: State<Store>) -> Res<Option<Workspace>> {
    read_optional(&store.0.join("workspace.json"))?
        .map(|json| serde_json::from_str(&json).map_err(text))
        .transpose()
}

#[tauri::command]
pub fn save_workspace(store: State<Store>, workspace: Workspace) -> Res<()> {
    languages::find(&workspace.language)?;
    let json = serde_json::to_string(&workspace).map_err(text)?;
    write_atomic(&store.0.join("workspace.json"), &json).map_err(text)
}

impl Store {
    pub fn tool_paths(&self) -> Res<languages::ToolPaths> {
        match read_optional(&self.0.join("tool-paths.json"))? {
            Some(json) => serde_json::from_str(&json).map_err(text),
            None => Ok(Default::default()),
        }
    }

    pub fn save_tool_paths(&self, paths: &languages::ToolPaths) -> Res<()> {
        let json = serde_json::to_string(paths).map_err(text)?;
        write_atomic(&self.0.join("tool-paths.json"), &json).map_err(text)
    }

    fn problem_file(&self, code: &str) -> Res<PathBuf> {
        check_code(code)?;
        Ok(self.0.join("problems").join(format!("{code}.html")))
    }

    pub fn problem(&self, code: &str) -> Res<Option<String>> {
        read_optional(&self.problem_file(code)?)
    }

    pub fn save_problem(&self, code: &str, html: &str) -> Res<()> {
        write_atomic(&self.problem_file(code)?, html).map_err(text)
    }

    fn source_dir(&self, code: &str, language: &str) -> Res<PathBuf> {
        check_code(code)?;
        languages::find(language)?;
        Ok(self.0.join("code").join(code).join(language))
    }

    fn tests_file(&self, code: &str) -> Res<PathBuf> {
        check_code(code)?;
        Ok(self.0.join("tests").join(format!("{code}.json")))
    }

    /// Snapshot timestamps, newest first.
    fn snapshots(&self, code: &str, language: &str) -> Res<Vec<u64>> {
        let Ok(entries) = fs::read_dir(self.source_dir(code, language)?.join("snapshots")) else {
            return Ok(vec![]);
        };
        let mut stamps: Vec<u64> = entries
            .flatten()
            .filter_map(|e| e.path().file_stem()?.to_str()?.parse().ok())
            .collect();
        stamps.sort_unstable_by(|a, b| b.cmp(a));
        Ok(stamps)
    }

    fn snapshot(&self, code: &str, language: &str, stamp: u64) -> Res<()> {
        let dir = self.source_dir(code, language)?;
        let Some(source) = read_optional(&dir.join("current.txt"))? else { return Ok(()) };
        let file = |stamp: &u64| dir.join("snapshots").join(format!("{stamp}.txt"));
        let existing = self.snapshots(code, language)?;
        if let Some(latest) = existing.first()
            && read_optional(&file(latest))?.as_ref() == Some(&source)
        {
            return Ok(());
        }
        write_atomic(&file(&stamp), &source).map_err(text)?;
        for old in existing.iter().skip(MAX_SNAPSHOTS - 1) {
            fs::remove_file(file(old)).map_err(text)?;
        }
        Ok(())
    }
}

#[tauri::command]
pub fn load_source(store: State<Store>, code: &str, language: &str) -> Res<Option<String>> {
    read_optional(&store.source_dir(code, language)?.join("current.txt"))
}

#[tauri::command]
pub fn save_source(store: State<Store>, code: &str, language: &str, source: &str) -> Res<()> {
    write_atomic(&store.source_dir(code, language)?.join("current.txt"), source).map_err(text)
}

#[tauri::command]
pub fn take_snapshot(store: State<Store>, code: &str, language: &str) -> Res<()> {
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map_err(text)?;
    store.snapshot(code, language, now.as_millis() as u64)
}

#[tauri::command]
pub fn list_snapshots(store: State<Store>, code: &str, language: &str) -> Res<Vec<u64>> {
    store.snapshots(code, language)
}

#[tauri::command]
pub fn read_snapshot(store: State<Store>, code: &str, language: &str, stamp: u64) -> Res<String> {
    let dir = store.source_dir(code, language)?;
    fs::read_to_string(dir.join("snapshots").join(format!("{stamp}.txt"))).map_err(text)
}

#[tauri::command]
pub fn load_tests(store: State<Store>, code: &str) -> Res<Vec<CustomTest>> {
    match read_optional(&store.tests_file(code)?)? {
        Some(json) => serde_json::from_str(&json).map_err(text),
        None => Ok(vec![]),
    }
}

#[tauri::command]
pub fn save_tests(store: State<Store>, code: &str, tests: Vec<CustomTest>) -> Res<()> {
    let json = serde_json::to_string_pretty(&tests).map_err(text)?;
    write_atomic(&store.tests_file(code)?, &json).map_err(text)
}

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Cache {
    Problems,
    Code,
}

#[tauri::command]
pub fn clear_cache(store: State<Store>, cache: Cache) -> Res<()> {
    let dir = store.0.join(match cache {
        Cache::Problems => "problems",
        Cache::Code => "code",
    });
    match fs::remove_dir_all(dir) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(text(e)),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn legacy_workspace_keeps_the_existing_webview_handle() {
        let old: Workspace = serde_json::from_str(r#"{"language":"cpp17","layouts":{}}"#).unwrap();
        assert_eq!(old.handle, None);
    }

    #[test]
    fn codes_cannot_escape_the_data_directory() {
        for good in ["4A", "1971D", "1600F2", "100001ZZZ"] {
            assert!(check_code(good).is_ok(), "{good}");
        }
        for bad in ["", "A", "1971", "1971d", "../4A", "4A/..", "4A.", "1234567A", "4ABCD", "42"] {
            assert!(check_code(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn snapshots_keep_the_three_newest_distinct_versions() {
        let dir = tempfile::tempdir().unwrap();
        let store = Store(dir.path().into());
        let current = store.source_dir("4A", "rust").unwrap().join("current.txt");
        store.snapshot("4A", "rust", 1).unwrap();
        assert!(store.snapshots("4A", "rust").unwrap().is_empty());
        for stamp in 1..=5 {
            write_atomic(&current, &format!("v{stamp}")).unwrap();
            store.snapshot("4A", "rust", stamp).unwrap();
        }
        store.snapshot("4A", "rust", 6).unwrap();
        assert_eq!(store.snapshots("4A", "rust").unwrap(), [5, 4, 3]);
    }

    #[test]
    fn unknown_languages_are_rejected() {
        assert!(Store("x".into()).source_dir("4A", "../..").is_err());
    }
}
