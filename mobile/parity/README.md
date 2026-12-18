# Assistant parity harness

Proves the native assistant screens match TREK's web phone UI by pixel diff,
on the same simulator, size and safe areas. The web baseline runs inside this
app (`mode=web`, a full-screen WKWebView); the candidate is the native screen
(`mode=native`). Both read the same server-side thread, produced by a scripted
LLM, so they render the same conversation.

## Run

1. Start an isolated TREK: `node .claude/skills/verify-trek/scripts/trek-verify.mjs launch` (repo root).
2. Start the scripted model: `node mobile/parity/fake-llm.mjs` (port 3199).
3. Seed: `node mobile/parity/seed.mjs` → prints trip ids per state (`welcome`, `pending`, `applied`).
4. Build the Release app (no dev launcher or overlays in the shot):
   `cd mobile && LANG=en_US.UTF-8 DEVELOPER_DIR=/Applications/Xcode-27.2.app/Contents/Developer npx expo run:ios --configuration Release --device "iPhone 17 Pro Max" --no-bundler`
5. Capture: `node parity/capture.mjs --mode web|native --trip <id> --scheme light|dark --out <png> --email <e> --password <p>`
6. Diff: `node parity/diff.mjs <baseline> <candidate> <diff.png> [--mask x,y,w,h]`

Baselines live in `.claude/verify-evidence/parity/baseline/<state>-<scheme>.png`. They are the spec: never edit or regenerate them to make a diff pass.

Captures run under Reduce Motion (the web's typewriter placeholder and shimmers hold still), status bar fixed at 9:41.

## Masks

| Rect (device px) | State | Why |
|---|---|---|
| 700,1220,80,50 | welcome | The mascot keeps a small idle motion under Reduce Motion on the web; it never holds one frame. |

## Baseline history

- `welcome-light.png` was recaptured once from the same, unchanged web UI (trip 5): the first capture had the simulator's Dynamic Island drawn into it (the shot came right after the app was relaunched). The old file is kept as `welcome-light.island-artifact.png`; outside the island the two differ by 12 px. `capture.mjs` now also refuses a blank frame as settled and needs three identical frames in a row.
- `showall-{light,dark}.png` (pending card after tapping "Show all 6 changes") were recaptured with a neutral tap: the first capture kept WebKit's sticky hover tint on the row under the tap. The old files are kept as `showall-*.hover-artifact.png`.

## Interaction states

`showall`: open a pending trip with `capture.mjs`, tap the element labelled "Show all 6 changes", then tap a neutral point (the thread's right margin, x=433pt y=500pt) on both sides so no hover or press state is left, then `capture.mjs --no-open`.

## Thresholds

`diff.mjs` uses pixelmatch's threshold 0.1 by default, which forgives anti-aliasing but also faint fills such as a hover tint. Report both `--threshold 0.1` and `--threshold 0.03`; at 0.03 a hover tint counts.
