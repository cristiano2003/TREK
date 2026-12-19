# Assistant parity harness

Proves the native assistant screens match TREK's web phone UI by pixel diff,
on the same simulator, size and safe areas. The web baseline runs inside this
app (`mode=web`, a full-screen WKWebView); the candidate is the native screen
(`mode=native`). Both read the same server-side thread, produced by a scripted
LLM, so they render the same conversation.

## Run

From the repo root:

1. Install and build the shared package. Metro reads `@trek/shared` from `shared/dist`, so the app bundle fails without it.
   `npm ci && npm run build --workspace=shared && (cd mobile && npm ci)`
2. Start a throwaway TREK on ports 3101 (API) and 5273 (web), on its own database:
   `(cd server && TREK_DB_FILE=/tmp/trek-parity.db PORT=3101 ADMIN_EMAIL=parity@trek.local ADMIN_PASSWORD=<pw> npm run dev)` and
   `(cd client && TREK_DEV_PORT=5273 TREK_DEV_API=http://localhost:3101 npm run dev)`.
   The local `verify-trek` skill does the same if you have it.
3. Start the scripted model: `node mobile/parity/fake-llm.mjs` (port 3199). It sends each reply in one chunk, so the captures always see the same frames. With `FAKE_LLM_WORD_MS=40` it sends text a word at a time, as a real model streams it, and a message with the word "long" gets three long paragraphs with links back. Use that to check how an answer grows while it is being written: a box sized once and held would keep its first line.
4. Seed: `node mobile/parity/seed.mjs --email parity@trek.local --password <pw>`. It finishes the forced password change, points the instance's AI at the scripted model, and prints one trip id per state (`welcome`, `pending`, `applied`). Without `--email` it reads the admin from the newest `verify-trek` run.
5. Boot the "iPhone 17 Pro Max" simulator, then build the Release app with the parity modes switched on. `EXPO_PUBLIC_PARITY=1` turns on the `trekmobile://capture` deep links. A build without it ignores them.
   `cd mobile && EXPO_PUBLIC_PARITY=1 LANG=en_US.UTF-8 DEVELOPER_DIR=/Applications/Xcode-27.2.app/Contents/Developer npx expo run:ios --configuration Release --device "iPhone 17 Pro Max" --no-bundler`
6. Capture the baselines first, then the candidates: `node parity/capture.mjs --mode web|native --trip <id> --scheme light|dark --out <png> --email <e> --password <p>`. The baselines are not in the repo. Capture each state with `--mode web` before you diff.
7. Diff: `node parity/diff.mjs <baseline> <candidate> <diff.png> [--mask x,y,w,h] [--threshold 0.1] [--max 0.001]`. `--max` is the share of differing pixels that still passes, and defaults to 0.

Baselines live in `.claude/verify-evidence/parity/baseline/<state>-<scheme>.png`. They are the spec: never edit or regenerate them to make a diff pass.

Captures run under Reduce Motion (the web's typewriter placeholder and shimmers hold still), status bar fixed at 9:41.

## The day plan

`plan-{light,dark}.png` are the trip's Travel view (`--screen plan`, trip 50 of the seed, its first day: three stops and two driven legs). Its legs come from the instance's routing (the TREK services' Valhalla through the relay), so the TREK under test needs that to answer as it did. The place photos are the web's 48px canvas thumbnails, which the app does not make; the app draws the photo itself, so the three avatars differ by design.

## Masks

| Rect (device px) | State | Why |
|---|---|---|
| 700,1220,80,50 | welcome | The mascot keeps a small idle motion under Reduce Motion on the web; it never holds one frame. |

## Baseline history

- `welcome-light.png` was recaptured once from the same, unchanged web UI (trip 5): the first capture had the simulator's Dynamic Island drawn into it (the shot came right after the app was relaunched). The old file is kept as `welcome-light.island-artifact.png`; outside the island the two differ by 12 px. `capture.mjs` now also refuses a blank frame as settled and needs three identical frames in a row.
- `showall-{light,dark}.png` (pending card after tapping "Show all 6 changes") were recaptured with a neutral tap: the first capture kept WebKit's sticky hover tint on the row under the tap. The old files are kept as `showall-*.hover-artifact.png`.

## Time-bound states

`applied` shows an undo button on each row and on the card for 15 minutes after the changes were applied, on both sides. A baseline taken inside that window and a candidate taken after it differ by those buttons alone. After the window, capture the web side again (`--mode web`) and diff against that capture; do not replace the baseline.

## Interaction states

`showall`: open a pending trip with `capture.mjs` (the scheme is part of the link, so each scheme opens a fresh screen), tap the element labelled "Show all 6 changes", then tap a neutral point (the thread's right margin, x=433pt y=500pt) on both sides so no hover or press state is left, then `capture.mjs --no-open`.

## Thresholds

`diff.mjs` uses pixelmatch's threshold 0.1 by default, which forgives anti-aliasing but also faint fills such as a hover tint. Report both `--threshold 0.1` and `--threshold 0.03`; at 0.03 a hover tint counts.
- The four dark baselines were recaptured after the WebView's default white backing was found showing under the status bar: the reference now paints the web's own `--m-bg` behind the page. The old files are kept as `<state>-dark.white-backing.png`.
