//! Compile once per run and reuse the executable across all pretests.

use std::{
    env,
    path::Path,
    process::Command,
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering::Relaxed},
    },
    time::Duration,
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State, ipc::Channel};

use crate::{
    Res,
    languages::{self, EXE, ToolPaths},
    process::{End, Finished, Limits, execute},
    text,
};

const COMPILE_LIMITS: Limits = Limits { time: Duration::from_secs(60), output: 1024 * 1024 };

/// Raised to stop the run in progress. A new run replaces it.
#[derive(Default)]
pub struct CurrentRun(Mutex<Arc<AtomicBool>>);

#[derive(Deserialize)]
pub struct Test {
    input: String,
    /// Blank means there is nothing to compare with.
    expected: String,
}

#[derive(Serialize, PartialEq, Debug, Clone, Copy)]
#[serde(rename_all = "camelCase")]
pub enum Verdict {
    Passed,
    WrongAnswer,
    RuntimeError,
    TimeLimit,
    OutputLimit,
    /// Ran fine, but the test has no expected output.
    Finished,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TestResult {
    verdict: Verdict,
    stdout: String,
    stderr: String,
    exit_code: Option<i32>,
    time_ms: u64,
    memory_kb: u64,
    /// First line (from 1) that differs from the expected output.
    wrong_line: Option<usize>,
}

#[derive(Serialize, Clone)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Event<R> {
    Started { index: usize },
    Finished { index: usize, result: R },
}

#[derive(Serialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Outcome {
    Completed,
    CompileError { log: String },
    Stopped,
}

/// The judge ignores trailing whitespace and blank lines at the end of the output.
fn lines(output: &str) -> Vec<&str> {
    let mut lines: Vec<_> = output.lines().map(str::trim_end).collect();
    while lines.last().is_some_and(|l| l.is_empty()) {
        lines.pop();
    }
    lines
}

fn same_line(actual: &str, expected: &str) -> bool {
    if actual == expected {
        return true;
    }
    // Keep each separator in the comparison, even when an answer token ignores case.
    actual.len() == expected.len()
        && actual.split_inclusive(char::is_whitespace)
            .zip(expected.split_inclusive(char::is_whitespace))
            .all(|(actual, expected)| {
                let word = expected.trim_end();
                actual == expected
                    || ((word.eq_ignore_ascii_case("yes") || word.eq_ignore_ascii_case("no"))
                        && actual.eq_ignore_ascii_case(expected))
            })
}

/// First line (from 1) where the outputs differ. YES/NO answer tokens ignore case.
fn first_difference(actual: &str, expected: &str) -> Option<usize> {
    let (actual, expected) = (lines(actual), lines(expected));
    let shared = actual.iter().zip(&expected).take_while(|(a, b)| same_line(a, b)).count();
    (shared < actual.len().max(expected.len())).then_some(shared + 1)
}

fn judge(finished: Finished, expected: &str) -> Option<TestResult> {
    let mut exit_code = None;
    let mut wrong_line = None;
    let verdict = match finished.end {
        End::Cancelled => return None,
        End::TimedOut => Verdict::TimeLimit,
        End::TooMuchOutput => Verdict::OutputLimit,
        End::Exited(status) => {
            exit_code = status.code();
            wrong_line = first_difference(&finished.stdout, expected);
            if !status.success() {
                wrong_line = None;
                Verdict::RuntimeError
            } else if expected.trim().is_empty() {
                wrong_line = None;
                Verdict::Finished
            } else if wrong_line.is_some() {
                Verdict::WrongAnswer
            } else {
                Verdict::Passed
            }
        }
    };
    Some(TestResult {
        verdict,
        stdout: finished.stdout,
        stderr: finished.stderr,
        exit_code,
        time_ms: finished.time.as_millis() as u64,
        memory_kb: finished.memory_kb,
        wrong_line,
    })
}

fn command(paths: &ToolPaths, words: &[&str], dir: &Path) -> Res<Command> {
    let exe = dir.join(if cfg!(windows) { "main.exe" } else { "main" });
    let program = if words[0] == EXE {
        exe.clone()
    } else {
        languages::locate(words[0], paths)
            .ok_or_else(|| format!("{} was not found. Check Settings > Compiler paths.", words[0].replace('|', " or ")))?
    };
    let mut command = Command::new(program);
    command.current_dir(dir);
    for word in &words[1..] {
        if *word == EXE { command.arg(&exe) } else { command.arg(word) };
    }
    Ok(command)
}

/// Puts the compiler's folder first on PATH, so its runtime DLLs win over another toolchain's.
fn prefer_toolchain(paths: &ToolPaths, command: &mut Command, compiler: &str) -> Res<()> {
    if let Some(dir) = languages::locate(compiler, paths).as_deref().and_then(Path::parent) {
        let path = env::var_os("PATH").unwrap_or_default();
        let dirs = std::iter::once(dir.to_owned()).chain(env::split_paths(&path));
        command.env("PATH", env::join_paths(dirs).map_err(text)?);
    }
    Ok(())
}

fn run_tests(
    paths: &ToolPaths,
    language: &str,
    source: &str,
    tests: &[Test],
    limits: Limits,
    cancel: &AtomicBool,
    send: impl Fn(Event<TestResult>),
) -> Res<Outcome> {
    let language = languages::find(language)?;
    let dir = tempfile::Builder::new().prefix("pretest-").tempdir().map_err(text)?;
    std::fs::write(dir.path().join(language.file), source).map_err(text)?;

    if !language.compile.is_empty() {
        let built = execute(command(paths, language.compile, dir.path())?, "", COMPILE_LIMITS, cancel).map_err(text)?;
        match built.end {
            End::Cancelled => return Ok(Outcome::Stopped),
            End::Exited(status) if status.success() => {}
            end => {
                let mut log = format!("{}{}", built.stdout, built.stderr);
                if end == End::TimedOut {
                    log.push_str("\nThe compiler was stopped after 60 seconds.");
                }
                return Ok(Outcome::CompileError { log: log.trim().to_owned() });
            }
        }
    }

    for (index, test) in tests.iter().enumerate() {
        let mut program = command(paths, language.run, dir.path())?;
        if let Some(compiler) = language.compile.first() {
            prefer_toolchain(paths, &mut program, compiler)?;
        }
        send(Event::Started { index });
        let finished = execute(program, &test.input, limits, cancel).map_err(text)?;
        let Some(result) = judge(finished, &test.expected) else { return Ok(Outcome::Stopped) };
        send(Event::Finished { index, result });
    }
    Ok(Outcome::Completed)
}

#[tauri::command]
pub async fn run(
    app: AppHandle,
    language: String,
    source: String,
    tests: Vec<Test>,
    time_limit_ms: u64,
    output_limit: usize,
    on_event: Channel<Event<TestResult>>,
) -> Res<Outcome> {
    let paths = app.state::<crate::store::Store>().tool_paths()?;
    let current = app.state::<CurrentRun>();
    let cancel = Arc::new(AtomicBool::new(false));
    std::mem::replace(&mut *current.0.lock().unwrap(), cancel.clone()).store(true, Relaxed);
    let limits = Limits { time: Duration::from_millis(time_limit_ms), output: output_limit };
    tauri::async_runtime::spawn_blocking(move || {
        run_tests(&paths, &language, &source, &tests, limits, &cancel, |event| {
            let _ = on_event.send(event);
        })
    })
    .await
    .map_err(text)?
    .inspect_err(|e| log::error!("run failed: {e}"))
}

#[tauri::command]
pub fn stop(current: State<CurrentRun>) {
    current.0.lock().unwrap().store(true, Relaxed);
}

#[cfg(test)]
mod tests {
    use std::{cell::RefCell, thread, time::Instant};

    use super::*;

    const LIMITS: Limits = Limits { time: Duration::from_secs(5), output: 64 * 1024 };

    fn run_with(language: &str, source: &str, cases: &[(&str, &str)], limits: Limits) -> (Outcome, Vec<TestResult>) {
        let tests: Vec<_> =
            cases.iter().map(|(i, e)| Test { input: i.to_string(), expected: e.to_string() }).collect();
        let results = RefCell::new(vec![]);
        let outcome = run_tests(&ToolPaths::new(), language, source, &tests, limits, &AtomicBool::new(false), |event| {
            if let Event::Finished { result, .. } = event {
                results.borrow_mut().push(result);
            }
        });
        (outcome.unwrap(), results.into_inner())
    }

    fn python(source: &str, input: &str, expected: &str, limits: Limits) -> TestResult {
        run_with("python", source, &[(input, expected)], limits).1.remove(0)
    }

    #[test]
    fn custom_interpreter_is_used_for_pretests() {
        let python = languages::locate("py|python3|python", &ToolPaths::new()).unwrap();
        let paths = ToolPaths::from([("pypy3|pypy".to_owned(), python)]);
        let tests = [Test { input: String::new(), expected: "42".into() }];
        let outcome = run_tests(&paths, "pypy", "print(42)", &tests, LIMITS, &AtomicBool::new(false), |event| {
            if let Event::Finished { result, .. } = event {
                assert_eq!(result.stdout.trim(), "42");
            }
        });
        assert!(matches!(outcome, Ok(Outcome::Completed)));
    }

    #[test]
    fn comparison_ignores_trailing_space_and_yes_no_case() {
        assert_eq!(first_difference("1 2 \r\n3\n\n", "1 2\n3"), None);
        assert_eq!(first_difference("yes\nNo", "YES\nNO"), None);
        assert_eq!(first_difference("abc", "ABC"), Some(1));
        assert_eq!(first_difference("1\n2", "1\n3"), Some(2));
        assert_eq!(first_difference("1", "1\n2"), Some(2));
        assert_eq!(first_difference("1\n2", "1"), Some(2));
        assert_eq!(first_difference("", "1"), Some(1));
    }

    #[test]
    fn comparison_ignores_case_only_for_yes_no_tokens_in_mixed_output() {
        assert_eq!(first_difference("yEs 2\n1 3\nnO", "YES 2\n1 3\nNO"), None);
        assert_eq!(first_difference("yes 2\nabc", "YES 2\nABC"), Some(2));
        assert_eq!(first_difference("yes 2\nYES", "YES 2\nNO"), Some(2));
        assert_eq!(first_difference("yes  2", "YES 2"), Some(1));
        assert_eq!(first_difference("yesman 2", "YESMAN 2"), Some(1));
    }

    #[test]
    fn verdicts() {
        let double = "print(int(input()) * 2)";
        let passed = python(double, "21", "42", LIMITS);
        assert_eq!(passed.verdict, Verdict::Passed);
        assert_eq!(python("print('yEs 2\\n1 3\\nnO')", "", "YES 2\n1 3\nNO", LIMITS).verdict, Verdict::Passed);
        assert!(passed.memory_kb > 1000, "{} KB", passed.memory_kb);
        let wrong = python(double, "21", "41", LIMITS);
        assert_eq!((wrong.verdict, wrong.wrong_line), (Verdict::WrongAnswer, Some(1)));
        assert_eq!(python(double, "21", " \n", LIMITS).verdict, Verdict::Finished);
        let crashed = python("import sys; sys.exit(3)", "", "1", LIMITS);
        assert_eq!((crashed.verdict, crashed.exit_code), (Verdict::RuntimeError, Some(3)));
    }

    #[test]
    fn limits_stop_runaway_programs() {
        let short = Limits { time: Duration::from_millis(700), ..LIMITS };
        let start = Instant::now();
        // The grandchild inherits the pipes, so this hangs unless the whole tree is killed.
        let forks = "import subprocess, sys\nsubprocess.run([sys.executable, '-c', 'while True: pass'])";
        assert_eq!(python(forks, "", "", short).verdict, Verdict::TimeLimit);
        assert!(start.elapsed() < Duration::from_secs(4));

        let flood = python("while True: print('x' * 1000)", "", "", LIMITS);
        assert_eq!(flood.verdict, Verdict::OutputLimit);
        assert_eq!(flood.stdout.len(), LIMITS.output);
    }

    #[test]
    fn large_input_nobody_reads_does_not_hang() {
        let input = "1 ".repeat(2_000_000);
        assert_eq!(python("print('ok')", &input, "ok", LIMITS).verdict, Verdict::Passed);
    }

    #[test]
    fn cancelling_stops_the_run() {
        let cancel = Arc::new(AtomicBool::new(false));
        let raise = cancel.clone();
        thread::spawn(move || {
            thread::sleep(Duration::from_millis(400));
            raise.store(true, Relaxed);
        });
        let test = [Test { input: String::new(), expected: String::new() }];
        let outcome = run_tests(&ToolPaths::new(), "python", "while True: pass", &test, LIMITS, &cancel, |_| {});
        assert!(matches!(outcome, Ok(Outcome::Stopped)));
    }

    #[test]
    fn compiles_once_and_reports_compile_errors() {
        let source = "fn main() { let mut s = String::new(); std::io::stdin().read_line(&mut s).unwrap(); print!(\"{s}\"); }";
        let (outcome, results) = run_with("rust", source, &[("a", "a"), ("b", "c")], LIMITS);
        assert!(matches!(outcome, Outcome::Completed));
        assert_eq!(results.iter().map(|r| r.verdict).collect::<Vec<_>>(), [Verdict::Passed, Verdict::WrongAnswer]);

        let (outcome, results) = run_with("rust", "fn main() { oops }", &[("", "")], LIMITS);
        assert!(matches!(outcome, Outcome::CompileError { log } if log.contains("oops")));
        assert!(results.is_empty());
    }
}
