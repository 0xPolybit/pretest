<div align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="">
  <h1>Pretest</h1>
  <p><b>A focused desktop IDE for Codeforces.</b><br>Read the problem, write the code and run the pretests in one window.</p>
  <p>
    <a href="https://github.com/0xPolybit/pretest/releases/latest"><img src="assets/release-badge.svg" alt="Latest release"></a>
    <a href="https://github.com/0xPolybit/pretest/actions/workflows/ci.yml"><img src="https://github.com/0xPolybit/pretest/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2468f2" alt="MIT license"></a>
  </p>
  <p><a href="https://0xpolybit.github.io/pretest/"><b>Try it in your browser</b></a></p>
  <p>
    <a href="#features">Features</a> ·
    <a href="#installation">Installation</a> ·
    <a href="#usage">Usage</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#contributing">Contributing</a> ·
    <a href="#license">License</a>
  </p>
</div>

![Pretest with a Codeforces problem on the left, a C++ solution on the right and the pretests passing below it](assets/screenshot.png)

Pretest runs your solution against a problem's sample tests on your own computer, before you submit it. It is
built with Rust and [Tauri 2](https://tauri.app), and succeeds
[CP Ally IDE](https://github.com/0xPolybit/cp-ally-ide). It is an independent project, not affiliated with
Codeforces.

## Features

| Area | What you get |
|---|---|
| **Problems** | Open any problem by code or link, with its limits, rating and tags. Statement text and samples are cached for offline use. |
| **Pretests** | Run the samples and your own tests with one key. Import and export tests as files. |
| **Verdicts** | Codeforces wording, such as "Wrong answer on pretest 2", with time, peak memory and the first line that differs. |
| **Languages** | 15 languages, using the compilers already on your computer. Code is kept separately for each problem and language. |
| **Autosave** | Code and tests save as you type. The last three snapshots of each solution can be restored. |
| **Profile** | Add your handle to see your rating, streaks, activity, submissions and latest unsolved problems, and to import your last submission. |
| **Contests** | See upcoming rounds and registrations in your time zone. Open ongoing rounds to browse problems and run their samples locally. |
| **Appearance** | Dark, Black and Light themes, with resizable panels and text. |

Pretest never asks for your Codeforces password. **Submit** copies your code and opens the submit page in your
browser.

## Installation

### Windows 10 and 11

1. Download the installer from the [latest release](https://github.com/0xPolybit/pretest/releases/latest) and run it.
2. The installer is not signed, so Windows may warn you. Choose **More info**, then **Run anyway**.
3. Install a compiler or interpreter for your language if you don't have one. See [Languages](#languages).

### Debian 12 and 13 (amd64)

Download the `.deb` from the [latest release](https://github.com/0xPolybit/pretest/releases/latest)
and install it with `apt`.

```bash
sudo apt install ./Pretest_0.1.2_amd64.deb
```

### Arch Linux (x86-64)

Download the `.pkg.tar.zst` from the [latest release](https://github.com/0xPolybit/pretest/releases/latest).
Install it with `pacman`, then launch **Pretest** from your app menu.

```bash
sudo pacman -U ./pretest-0.1.2-1-x86_64.pkg.tar.zst
```

### Updates

On versions with in-app updates, the sidebar shows an install button when a signed release is available.
Click it to save your work and install the release. Pretest reopens your problem afterward. On Debian or
Arch Linux, approve the system prompt so the package manager can update Pretest. Install v0.1.2 manually
if you are on v0.1.1 or earlier.

### From source

You need [Node.js](https://nodejs.org) 24, [Rust](https://rustup.rs) 1.95 or later, and the
[Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.

```bash
git clone https://github.com/0xPolybit/pretest.git
cd pretest
npm install
npm run tauri build
```

The installer is written to `src-tauri/target/release/bundle`.

## Usage

1. Press <kbd>Ctrl</kbd> <kbd>N</kbd> and enter a problem code such as `1971D`, or paste its link.
2. Choose a language and write your solution.
3. Press <kbd>Ctrl</kbd> <kbd>Enter</kbd> to run every pretest.
4. Choose **Submit** and paste your code on Codeforces.

> [!WARNING]
> Solutions run as normal programs with your own permissions. Time and output limits stop runaway code, but
> they are not a sandbox. Only run code you trust.

### Languages

Pretest finds these tools on your `PATH`. To use a different one, go to **Settings > Compiler paths**.

| Language | Needs | Language | Needs |
|---|---|---|---|
| C++17, C++20 | `g++` | JavaScript | `node` |
| C11 | `gcc` | Kotlin | `kotlinc`, `java` |
| Java | `javac`, `java` | C# | `csc` |
| Python 3 | `py`, `python3` or `python` | PHP | `php` |
| PyPy 3 | `pypy3` or `pypy` | Ruby | `ruby` |
| Rust | `rustc` | Perl | `perl` |
| Go | `go` | Scala | `scalac`, `scala` |

<details>
<summary><b>Keyboard shortcuts</b></summary>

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

</details>

<details>
<summary><b>Pretest file formats</b></summary>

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

</details>

Installed copies also open `pretest://` links, such as `pretest://problem/1971D`.

## Architecture

The interface is a React and TypeScript app in a Tauri webview. Everything that touches files, processes or the
network is Rust.

```mermaid
flowchart LR
  UI["Interface<br>React, CodeMirror"] -->|Tauri commands| Rust["Back end<br>Rust"]
  Rust --> Judge["judge, process<br>compile, run, compare"]
  Rust --> Store["store<br>problems, code, tests"]
  Rust --> Net["net<br>web requests"]
  Judge --> Tools["Your compilers"]
  Store --> Disk["App data folder"]
  Net --> Web["Codeforces, GitHub,<br>CP Ally problem sheets"]
```

| Path | Contents |
|---|---|
| `src/components`, `src/ui` | Screens and the shared UI kit |
| `site` | The landing page, with a working demo |
| `src/lib` | Parsing, autosave, profile and contest logic, with tests beside it |
| `src-tauri/src/judge.rs` | Compiles once per run, then compares each test's output |
| `src-tauri/src/process.rs` | Time and output limits, peak memory, and stopping a program's child processes |
| `src-tauri/src/languages.rs` | Compile and run commands, and tool detection |
| `src-tauri/src/net.rs` | Codeforces pages and an allowlist of JSON endpoints |
| `src-tauri/src/store.rs` | Atomic saves, snapshots and the problem cache |

- **The webview is untrusted.** Rust validates problem codes and language ids before using them in paths, and
  statement HTML is sanitized before it is shown.
- **Your code and tests stay on your computer.** Pretest contacts Codeforces for problems, contests and profiles,
  GitHub for updates, and CP Ally's problem sheet service with the code of the problem you open.

## Contributing

Bug reports and ideas are welcome in [issues](https://github.com/0xPolybit/pretest/issues). For a larger change,
open an issue before you write it.

1. Fork the repository and create a branch.
2. Read [AGENTS.md](AGENTS.md) for the project rules, and [DESIGN.md](DESIGN.md) before changing the interface.
3. Make a focused change, with a test for new logic.
4. Run the checks below and open a pull request.

```bash
npm run tauri dev                                 # run the app
npm test                                          # front-end tests
npm run build                                     # type-check and bundle
npm run site                                      # run the landing page
cargo test --manifest-path src-tauri/Cargo.toml   # back-end tests; needs Python and rustc
```

<details>
<summary><b>Releasing</b> (maintainers)</summary>

1. Set the same version in `package.json`, `src-tauri/Cargo.toml`, their lockfiles and `packaging/arch/PKGBUILD`. Update `CHANGELOG.md`.
2. Push a matching tag. GitHub Actions builds and signs all three packages, adds `latest.json` and drafts the release.
3. Verify the packages, then publish the draft.

Release signing uses the `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository
secrets. Keep a secure backup of the signing key. Installed builds use its public key to verify updates.

</details>

## License

Pretest is released under the [MIT License](LICENSE).
