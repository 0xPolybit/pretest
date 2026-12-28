# Pretest: guide for coding agents

Pretest is a desktop IDE for Codeforces, built with Tauri 2. It is a rebuild of
[CP Ally IDE](https://github.com/0xPolybit/cp-ally-ide) (Java Swing).

Part 1 is how to work. It follows the
[Karpathy guidelines](https://github.com/multica-ai/andrej-karpathy-skills).
Part 2 is what you need to know about this repository.

# Part 1: How to work

These rules favour caution over speed. Use judgment for trivial tasks.

## 1. Think before coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

- State your assumptions. If you are unsure, ask.
- If a request has several readings, present them instead of picking one silently.
- If a simpler approach exists, say so. Push back when it is warranted.
- If something is unclear, stop, name what is confusing, and ask.

## 2. Simplicity first

**Write the minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for code that is used once.
- No configurability nobody requested.
- No error handling for cases that cannot happen.
- If you wrote 200 lines and 50 would do, rewrite it.

Ask: would a senior engineer call this overcomplicated? If so, simplify.

**Comments**

- Explain non-obvious decisions, edge cases, pitfalls, and business rules.
- Remove stale comments and narration that repeats names or obvious code.
- Preserve tooling and lint directives, and keep public API docs that add context beyond the signature.

## 3. Surgical changes

**Touch only what you must. Clean up only your own mess.**

- Don't improve nearby code, comments or formatting.
- Don't refactor what isn't broken.
- Match the existing style, even where you would do it differently.
- Mention unrelated dead code; don't delete it.
- Remove the imports, variables and functions that your own change orphaned.

Every changed line should trace back to the request.

## 4. Goal-driven execution

**Define what success looks like. Loop until it is verified.**

- "Add validation" becomes "write tests for invalid input, then make them pass".
- "Fix the bug" becomes "write a test that reproduces it, then make it pass".
- "Refactor X" becomes "the tests pass before and after".

For work with several steps, state a short plan with a check for each step.

# Part 2: This repository

## Layout

| Path | What lives there |
|---|---|
| `src-tauri/src/judge.rs` | Compile, run, compare, verdicts |
| `src-tauri/src/process.rs` | One child process: time and output limits, peak memory |
| `src-tauri/src/languages.rs` | Compile and run commands per language |
| `src-tauri/src/net.rs` | Codeforces pages and allowed JSON endpoints |
| `src-tauri/src/store.rs` | Files on disk: problem cache, code, snapshots, tests |
| `src/lib/` | Pure TypeScript logic, with tests beside it |
| `src/components/` | The app's own components |
| `src/ui/` | Coss UI kit components, restyled through tokens |
| `src/tokens.css` | Fonts, colours and the Run button finish, shared with `site` |
| `src/styles.css` | App theme and statement typography |
| `site/` | Landing page, published to GitHub Pages from `main` |
| `DESIGN.md` | Brand, colour, type and voice |

## Commands

```bash
npm run tauri dev                                    # run the app
npm run build                                        # type-check and bundle the front end
npm run site                                         # run the landing page
npm run site:build                                   # type-check and bundle the landing page
npm test                                             # front-end tests
cargo test --manifest-path src-tauri/Cargo.toml      # back-end tests; needs Python and rustc
```

## Rules

- **UI work:** use the `product-design-rules` skill
  ([source](https://github.com/smmd999/product-design-rules)) and read `DESIGN.md` first.
  Where they conflict, `DESIGN.md` wins.
- **Trust boundary:** the webview is untrusted. Problem codes and language ids are validated in Rust
  before they become paths, JSON requests go through an allowlist, and statement HTML goes through
  DOMPurify. Keep it that way.
- **User data:** never delete or overwrite source code or custom tests without a confirmation or a
  snapshot. Changing a stored format needs a migration.
- **Network:** identify as `Pretest/<version>`. Do not impersonate a browser or work around a
  Codeforces browser check; show the error instead.
- **Adding a language:** add it to `languages.rs` and `src/lib/languages.ts`, with the same id, and its
  commands to `site/languages.ts`.
- **Verdict wording** follows Codeforces, for example "Wrong answer on pretest 2".
