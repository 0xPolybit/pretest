# Pretest design

Pretest is a quiet desk for one Codeforces problem. The statement, the code and the tests are the
interface. Everything else stays out of the way until it is needed.

## Brand

- **Name.** Pretests are the first tests Codeforces runs on a submission. Pretest runs them on your
  computer first. Write "Pretest" for the app and "pretests" for the tests.
- **Mark.** A white P on a blue squircle. The counter of the P is a play triangle: press run.
  The source is `assets/icon.svg`; `src/components/Logo.tsx` draws the same mark in the app.
- **Mark colour.** `#2468f2`, in every theme. Do not recolour, outline or tilt the mark.
- **One line.** "A focused desktop IDE for Codeforces."

## Colour

Tokens live in `src/tokens.css`. Use them instead of hex values in components.

| Token | Dark | Light | Use |
|---|---|---|---|
| `frame` | `#0c0c0c` | `#efefef` | Window behind the panels |
| `background` | `#161616` | `#ffffff` | Panels |
| `popover` | `#1e1e1e` | `#ffffff` | Menus, dialogs, messages |
| `foreground` | `#ededed` | `#1a1a1a` | Text |
| `muted-foreground` | `#9a9a9a` | `#666666` | Secondary text |
| `brand` | `#74a5ff` | `#1d5fe0` | Focus, links, caret, progress |
| `success` | `#4cc275` | `#17803d` | Passed |
| `destructive` | `#ff6f6a` | `#cf2a2a` | Failed, delete |
| `warning` | `#e8ac4a` | `#9a6200` | Time limit |

- Greys are neutral, with no blue or warm tint.
- Green, red and amber mean a verdict. The one exception is red for deleting data.
- A verdict always has an icon shape and words too, never colour alone.
- The Black theme changes only `frame`, `background` and `popover`.

## Type

| Face | Use |
|---|---|
| Hanken Grotesk Variable | Interface and statements |
| Commit Mono | Code, test data and compiler output, nothing else |

Interface text is 13px. Statements start at 15px and code at 14px, and both can be resized.
Numbers that change use tabular figures. Never set text in all capitals.

## Layout

- Three panels: statement on the left, code at the top right, pretests at the bottom right.
  The 8px gaps between them are also the resize handles.
- Panels have a 12px radius and no border. A block inside a panel with an 8px gap has a 4px radius, so
  the corners stay concentric.
- Every left-pane screen uses `Pane`, which shares the statement's margins, so titles line up.
- The window works down to 880 × 560.

## Components

- Base controls are Coss UI copies in `src/ui`. Restyle them through tokens.
- Icons are Phosphor, regular weight. Filled icons mark a verdict or the Run and Stop state.
- **Run** is the only button with the raised keycap finish (`.keycap`). Keep it that way.
- An icon without a label needs a tooltip, with its shortcut if it has one.
- Motion is short and explains a change: `animate-enter` (160ms) for a new screen or result, `animate-pop`
  (160ms) for a verdict, 100 to 150ms for hover, press, menus and dialogs. Never animate the code or typing.
  Movement uses `motion-safe`, so the reduced motion setting turns it off.

## Landing page

- `site` uses the app's tokens, panels and 8px gaps. The page is the desk, so panels sit straight on `frame`.
- The demo runs the visitor's code for real. Never fake a verdict.
- Loading a version of the code is the one place typing is animated: the cursor rewrites only what differs.
- Text is 15px or more outside the demo. Panels may rise once as they scroll in.
- The download panel is the one place filled with the mark colour.

## Voice

- Use the words Codeforces uses: "Wrong answer on pretest 2", "Pretests passed", "Compilation error".
- Say what happened, then what to do: "Codeforces has no readable statement for 999999A. Check the
  code, or open it in your browser."
- Use sentence case and short words. No exclamation marks, no jokes about failing.
- Add helper text only when the control cannot explain itself.
