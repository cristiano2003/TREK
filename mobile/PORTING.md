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
| `i18n/resolveTemplate.ts` | resolving a key in `@trek/shared/i18n/en` |

## Ported (the web version renders DOM)

Each of these is a React Native rewrite of the web markup and its Tailwind
classes. The behaviour follows the source; only the rendering differs.

| Native file | Web source |
|---|---|
| `src/assistant/chatStore.ts` | the chat actions of `client/src/store/assistantStore.ts` (send, decide, undo, undo all, threads, retry, stop), reduced to one trip |
| `src/assistant/Thread.tsx` | `components/Assistant/AssistantThread.tsx`, `AssistantWelcome.tsx`, `AssistantError.tsx`, `components/shared/EmptyState.tsx` |
| `src/assistant/Message.tsx` | `components/Assistant/AssistantMessage.tsx`, `AssistantToolSteps.tsx`, `AssistantLiveStep.tsx`, `AssistantFollowUps.tsx` |
| `src/assistant/Markdown.tsx` | `components/Assistant/AssistantMarkdown.tsx` (a subset: paragraphs, headings, lists, code, quotes, bold, italic, links) |
| `src/assistant/ChangeCard.tsx` | `components/Assistant/AssistantChangeCard.tsx`, `AssistantWeekOverview.tsx`, `AssistantFitCheck.tsx`, `cards/parts/CardHeader.tsx` |
| `src/assistant/ChangeRows.tsx` | `components/Assistant/AssistantChangeFields.tsx`, `AssistantPlanFields.tsx`, `cards/parts/KindTile.tsx`, `components/Planner/planParts.tsx` (`SoftPill`) |
| `src/assistant/PlanEditSheet.tsx` | the plan field editor of `AssistantPlanFields.tsx`, as a sheet |
| `src/assistant/changeModel.ts` | `components/Assistant/useWeekDays.ts`, `cards/useChangeExclusions.ts` (simplified), the undo clock of `AssistantChangeCard.tsx` |
| `src/assistant/Composer.tsx` | `components/Assistant/AssistantComposer.tsx`, `useTypewriterPlaceholder.ts` |
| `src/assistant/useSuggestions.ts` | the context half of `AssistantWelcome.tsx` (day focus, suggestions) |
| `src/trip/permissions.ts` | the trip half of `can()` in `store/permissionsStore.ts` (owner or member), over `evaluatePermission` from `@trek/shared`; the levels come from `/auth/app-config` |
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
- `src/ui/StatusBarEdge.tsx`: the scroll edge WKWebView draws under the status
  bar in the dark appearance, measured from the dark references.
- `src/polyfills.ts`: an English-only `Intl.PluralRules` for Hermes.
