<div align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="">
  <h1>Pretest</h1>
  <p><b>A focused desktop IDE for Codeforces.</b><br>Read the problem, write the code and run the pretests in one window.</p>
  <p>
    <a href="https://github.com/0xPolybit/pretest/actions/workflows/ci.yml"><img src="https://github.com/0xPolybit/pretest/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2468f2" alt="MIT license"></a>
  </p>
</div>

![Pretest with a Codeforces problem on the left, a C++ solution on the right and the pretests passing below it](assets/screenshot.png)

Pretest is a rebuild of [CP Ally IDE](https://github.com/0xPolybit/cp-ally-ide) in Rust and
[Tauri 2](https://tauri.app). It is a personal project and is not affiliated with Codeforces.

## Features

- **Open any problem** by its code (`1971D`) or its link. Statements show the rating and tags, keep
  their maths and images, and are saved for offline use.
- **Run the pretests** with one key. Sample tests load by themselves, and you can add, import and export
  your own.
- **Verdicts you know**, such as "Wrong answer on pretest 2", with time, memory and the first line that
  differs.
- **Real limits.** Each test has a time limit and an output limit. Peak memory is measured but not
  limited. Stop ends everything your program started.
- **15 languages**, with your code kept separately for each problem and language.
- **Your work is safe.** Code saves as you type, and the last three snapshots can be restored.
- **Your profile.** Add your handle to see your rating, streak, activity and submissions, and whether you have
  solved the open problem. Pretest lists your latest unsolved problems and can import your last submission.
- **Contests.** See ongoing and upcoming rounds in your time zone, and which ones you have registered for.
- **Dark, Black and Light** themes.

Pretest does not log in to Codeforces. **Submit** copies your code and opens the submit page in your browser.

## Install

On Windows 10 or 11, download the installer from the
[latest release](https://github.com/0xPolybit/pretest/releases/latest) and run it. The installer is not signed,
so Windows may warn you: choose **More info**, then **Run anyway**. Pretest uses the compilers you already have;
see [Languages](#languages).

### Build it yourself

You need:

- [Node.js](https://nodejs.org) 24
- [Rust](https://rustup.rs) 1.95 or later
- The [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system

```bash
git clone https://github.com/0xPolybit/pretest.git
cd pretest
npm install
npm run tauri build
```

The installer is written to `src-tauri/target/release/bundle`.

Pretest is developed and used on Windows. The back end is also tested on Linux and macOS, but the app itself
has not been tried there.

## Languages

Pretest looks for compilers and interpreters on your `PATH`. In **Settings > Compiler paths**,
choose **Browse** to select an executable or **Reset** to use automatic detection again.
Changes apply to the next run.

| Language | Needs | Language | Needs |
|---|---|---|---|
| C++17, C++20 | `g++` | JavaScript | `node` |
| C11 | `gcc` | Kotlin | `kotlinc`, `java` |
| Java | `javac`, `java` | C# | `csc` |
| Python | `py`, `python3` or `python` | PHP | `php` |
| PyPy | `pypy3` or `pypy` | Ruby | `ruby` |
| Rust | `rustc` | Perl | `perl` |
| Go | `go` | Scala | `scalac`, `scala` |

## Shortcuts

On macOS, use <kbd>Cmd</kbd> in place of <kbd>Ctrl</kbd>.

| Keys | Action |
|---|---|
| <kbd>Ctrl</kbd> <kbd>N</kbd> | Open a problem |
| <kbd>Ctrl</kbd> <kbd>E</kbd> | Empty editor |
| <kbd>Ctrl</kbd> <kbd>R</kbd> or <kbd>Ctrl</kbd> <kbd>Enter</kbd> | Run all pretests |
| <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>T</kbd> | Add a pretest |
| <kbd>Ctrl</kbd> <kbd>F</kbd> / <kbd>Ctrl</kbd> <kbd>H</kbd> | Find / replace |
| <kbd>Ctrl</kbd> <kbd>G</kbd> | Go to line |
| <kbd>Ctrl</kbd> <kbd>+</kbd> / <kbd>-</kbd> / <kbd>0</kbd> | Larger, smaller or default text, in the panel you are using |
| <kbd>Ctrl</kbd> <kbd>P</kbd> | Settings |

## Importing pretests

Import a `.json` or `.txt` file, or paste from the clipboard. Exports from CP Ally work too.

```json
[{ "input": "1\n0101\n", "expected": "3\n" }]
```

```text
Input:
1
0101
Expected:
3
```

## Links

Installed copies open `pretest://` links, for example `pretest://problem/1971D`.

## Safety

Solutions run as normal programs with your own permissions. The limits stop runaway code, but they are not a
sandbox, so only run code you trust.

## Development

```bash
npm run tauri dev                                 # run the app
npm test                                          # front-end tests
cargo test --manifest-path src-tauri/Cargo.toml   # back-end tests; needs Python and rustc
```

The interface is React and TypeScript in `src`. Everything that touches files, processes or the network is
Rust in `src-tauri`. See [AGENTS.md](AGENTS.md) for the layout and project rules, and [DESIGN.md](DESIGN.md)
for the design.

### Releasing

1. Set the same version in `package.json` and `src-tauri/Cargo.toml`, and rewrite `CHANGELOG.md` for it.
2. Push a tag such as `v0.1.0`. GitHub Actions builds the installer and drafts a release.
3. Try the installer, then publish the draft. Installed copies offer the new version when they next start.

## License

[MIT](LICENSE)
