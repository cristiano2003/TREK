# Porting the assistant's schedule flow

The native assistant screen is a port of the web phone UI
(`client/src/mobile/screens/trip/assistant/MAssistantScreen.tsx`, which renders
the shared `client/src/components/Assistant/` surface). Logic that has no DOM in
it is **imported**, not copied: Metro resolves `@trek/web/*` to `client/src/*`
(`metro.config.js`), and `tsc` reads declarations generated from those files
(`scripts/gen-web-types.mjs`, into the git-ignored `src/web/types/`), because the
client is not strict-clean. Contracts and strings come from `@trek/shared`.

## Imported as is (`@trek/web/...`)

| Module | Used for |
|---|---|
| `store/assistantMessages.ts` | `applyChunk`, `markDecisions`, message shapes: the stream reducer |
| `api/uiMessageStream.ts` | `parseUiMessageStream`: the SSE parser |
| `components/Assistant/assistantParts.ts` | `messageBlocks` and the part guards the thread renders from |
| `components/Assistant/assistantModel.ts` | the error view, tool step labels, suggestions, trip phase |
| `components/Assistant/assistantFollowUpRules.ts` | the follow-up chips after an answer |
| `components/Assistant/dayAfterModel.ts` | the fit check (`buildDayAfter`, `changedDays`) |
| `components/Assistant/assistantPlanFieldsModel.ts` | the per-change plan fields and their validation |
| `components/Assistant/cards/cardLooks.ts` | kind tones and icons of a change row |
| `utils/dayLabel.ts`, `utils/localDate.ts` | the day chip and the suggestion context |
| `components/Planner/today.ts` | `findFocusDayId`: the day a trip opens on, as `useMTripDayResume.ts` picks it |
| `components/Assistant/providerCatalog.ts` | `providerLabel`: the provider the privacy note and the error line name |
| `components/Assistant/sourceHost.ts` | `sourceHost`: the host a source chip names (the phone runs it on the URL Expo installs, which parses as Safari's does) |
| `i18n/resolveTemplate.ts` | resolving a key in `@trek/shared/i18n/en` |
| `mobile/screens/trip/plan/planTimelineModel.ts` | the day plan's rows, connectors, hotel legs and chips, the up-next pick |
| `components/Map/dayRouteLegs.ts` | the day's routed legs (`dayRouteRuns`, `routeDayRuns`), through the web's whole routing chain (`RouteCalculator`, Valhalla relay, OSRM) |
| `utils/dayMerge.ts`, `utils/dayOrder.ts`, `utils/dayWeather.ts`, `utils/dayNoteTime.ts`, `utils/formatters.ts` | the merged day, the hotel bookends, the forecast's anchor, times |
| `components/Planner/stopNumbers.ts`, `dayRoute.ts` (`dayExportStops`), `dayDetailModel.ts` (`toDisplayTemp`), `DayPlanSidebar.constants.ts` | stop numbers, whether the day has a Maps hand-off, the temperature, row icons |
| `components/Weather/weatherIcons.ts`, `components/shared/categoryIcons.ts`, `mobile/screens/trip/dockTabs.ts` | the forecast's icon, a place's fallback icon, the dock's sections |
| `pages/tripPlanner/tripPlannerModel.ts` | `assignmentsForDays`, `placesForDays`: the day lists and places as the planner hands them to the timeline (a stay's own stop hidden, the service stops as the traveller keeps them) |
| `utils/tripAddons.ts` | `plannerAddonsOf`: which addons apply to the trip, its own list over the instance's, as `usePlannerAddons` reads them |

### Web plumbing the imported modules reach (`src/web-shims/`)

The routing chain ends in four web modules this app cannot run: the settings store
(localStorage, the browser's language), the axios client, the routing relay's cookie
request and the IndexedDB route cache. `src/web-shims/redirects.json` names them;
`metro.config.js` and `vitest.config.mts` send every import of one of them, by its
resolved path under `client/src`, to the app's version beside it, typed against the
web module so a change there fails `tsc`. The settings shim reads `src/settings.ts`,
which holds the account's whole settings object over the web's defaults.

## Ported (the web version renders DOM)

Each of these is a React Native rewrite of the web markup and its Tailwind
classes. The behaviour follows the source; only the rendering differs.

| Native file | Web source |
|---|---|
| `src/assistant/chatStore.ts` | the chat actions of `client/src/store/assistantStore.ts` (send, decide, undo, undo all, threads, retry, continue here, stop, AI status and the privacy acknowledgement), reduced to one trip |
| `src/assistant/Thread.tsx` | `components/Assistant/AssistantThread.tsx`, `AssistantWelcome.tsx`, `AssistantError.tsx`, `components/shared/EmptyState.tsx` |
| `src/assistant/PrivacyBanner.tsx` | `components/Assistant/AssistantPrivacyBanner.tsx` (the trip wording; the Studio's book wording is not ported) |
| `src/assistant/Message.tsx` | `components/Assistant/AssistantMessage.tsx`, `AssistantToolSteps.tsx`, `AssistantLiveStep.tsx`, `AssistantFollowUps.tsx` |
| `src/assistant/Markdown.tsx` | `components/Assistant/AssistantMarkdown.tsx` (a subset: paragraphs, headings, nested and numbered lists, code, quotes, bold, italic, links). Links keep the web's sanitizer policy: only http(s), irc(s), mailto and xmpp stay links; a link into TREK reads as text, as this app has no screen for it |
| `src/assistant/Sources.tsx` | `components/Assistant/AssistantSources.tsx` (no tooltip: a touch has no hover) |
| `src/assistant/Remembered.tsx` | `components/Assistant/AssistantRemembered.tsx`. Editing the trip's notes (`AssistantMemoryDialog.tsx`) is not ported: its pencil is drawn but not offered |
| `src/assistant/ChangeCard.tsx` | `components/Assistant/AssistantChangeCard.tsx`, `AssistantWeekOverview.tsx`, `AssistantFitCheck.tsx`, `cards/parts/CardHeader.tsx` |
| `src/assistant/ChangeRows.tsx` | `components/Assistant/AssistantChangeFields.tsx`, `AssistantPlanFields.tsx`, `cards/parts/KindTile.tsx`, `components/Planner/planParts.tsx` (`SoftPill`) |
| `src/assistant/PlanEditSheet.tsx` | the plan field editor of `AssistantPlanFields.tsx`, as a sheet |
| `src/assistant/changeModel.ts` | `components/Assistant/useWeekDays.ts`, `cards/useChangeExclusions.ts` (simplified), the undo clock of `AssistantChangeCard.tsx` |
| `src/assistant/Composer.tsx` | `components/Assistant/AssistantComposer.tsx`, `useTypewriterPlaceholder.ts` |
| `src/assistant/useSuggestions.ts` | the context half of `AssistantWelcome.tsx` (day focus, suggestions) |
| `src/trip/permissions.ts` | the trip half of `can()` in `store/permissionsStore.ts` (owner or member), over `evaluatePermission` from `@trek/shared`; the levels come from `/auth/app-config` |
| `src/settings.ts`, `src/i18n.ts` | the account's `dark_mode` as `theme/applyAppearance.ts` resolves it, and its `language` as `i18n/TranslationContext.tsx` loads it (one catalogue from `@trek/shared/i18n/<language>`, English as the fallback) |
| `src/screens/TripScreen.tsx` | `mobile/screens/trip/MTripShell.tsx` in the plan tab's Travel view: the top controls, the day chips, the dock, and `sheets/MMehrSheet.tsx` with its assistant row |
| `src/plan/Timeline.tsx`, `src/plan/Rows.tsx`, `src/plan/PlaceAvatar.tsx` | `plan/MPlanTimeline.tsx` in go mode (`UpNextCard`, `TimelineHeader`), `plan/MPlanTimelineRows.tsx` (place, connector, hotel leg, note, booking rows), `components/shared/PlaceAvatar.tsx` (no canvas thumbnail: the photo is drawn as it comes) |
| `src/plan/useDayPlan.ts`, `src/plan/dayPlanModel.ts` | `plan/useMPlanTimeline.ts`, the parts the Travel view reads |
| `src/screens/AssistantScreen.tsx` | `components/Assistant/AssistantHeader.tsx` in its phone form, the screen frame of `MAssistantScreen.tsx` |
| `src/ui/Mascot.tsx` | the chat pose of `client/src/mobile/components/MDancingTrek.tsx` (one still frame; the mark's path is extracted by the token script) |

## Generated, never edited

| Output | Generator | Source |
|---|---|---|
| `src/theme/cssVars.gen.ts` | `scripts/gen-tokens.mjs` (`--check` to verify) | `client/src/index.css`, `client/src/mobile/mobile.css`, `client/tailwind.config.js` (shadows, type tiers), the tints of `DialogShell.tsx` and `AssistantChangeCard.tsx`, the mascot tile of `EmptyState.tsx` on `AssistantWelcome.tsx`'s surface, `MDancingTrek.tsx` |
| `assets/fonts/*.ttf` | `scripts/gen-fonts.py` | `@fontsource/poppins`, `@fontsource/geist-sans` (the woff2 files the web serves) |
| `src/web/types/` | `scripts/gen-web-types.mjs` | the imported modules above |

`npm run gen` runs all three. The token script resolves the CSS (`var()`,
`color-mix(in srgb, ...)`, Tailwind's `rgb(r g b / a)`) to concrete values;
`src/theme/theme.ts` maps them onto the semantic tokens the components use.
Nothing in the components is a hex literal.

## Native only

- `src/theme/type.ts`: the per-style baseline shifts that put React Native's
  glyphs where WebKit draws them, measured with the calibration screen
  (`src/parity/Calibrate.tsx`).
- `src/ui/primitives.tsx` (`T`): text boxes exactly lines x line height tall,
  as CSS lays them out (React Native rounds them up to the next device pixel).
  The held size is measured again whenever the words change: a held box lays
  its text out inside itself, so a streamed answer would otherwise keep its
  first line.
- `src/ui/fallback.ts`, `src/ui/graphemes.ts`: the face WebKit's font stack draws each character cluster in (Hermes has no `Intl.Segmenter`, so the cluster rules that decide a face are written out; `test/graphemes.test.ts` holds them to ICU's).
- `src/polyfills.ts`: `Intl.PluralRules` for Hermes, from make-plural's CLDR cardinal rules for every language (`test/plurals.test.ts` holds it to ICU's answers for each language TREK has).
- `src/ui/primitives.tsx` (`IconGlyph`): the web's icon for a control whose feature is not ported (the map pins, the attachment clip, share): drawn as the web draws it, but not pressable and hidden from VoiceOver. The day plan does the same for Plan, Places, the map and day-picker buttons, the day pill, the Maps button, the up-next arrow and the dock's other sections.
