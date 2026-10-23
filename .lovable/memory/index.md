# Project Memory

## Core
Use #db252d as primary; supplied pen-check logo transparent except enlarged on white Android/iOS splash screens.
Disable all haptic and vibration feedback across the entire app, including navigation, buttons, sheets, gestures, and reminders.
AI features NEVER gated by subscription/trial/RevenueCat/Stripe. Only sign-in + daily cap + concurrency lock. `src/utils/aiFeatureGuard.ts` is locked.
Markdown shortcuts in notes editor body must always be active — never gate on the settings toggle.
No-argument slash shortcuts in notes editor should auto-run when complete, especially on mobile.
User hates device-to-device "sync": account cloud is single source of truth; never show words sync/syncing/last synced/sync now — only Saved, Saving…, Offline, Couldn't save — Retry. Nothing goes public without explicit Share.

## Memories
- [Continuous Sketch pages](mem://features/sketch-vertical-pages) — Vertical inherited pages, automatic extension and finger-versus-pen input
- [Regular note entry and sketch access](mem://features/note-entry-and-sketch) — Direct reading-mode notes, nib opens sketch, no automatic drawing detection
- [Rotating everyday note placeholders](mem://preferences/rotating-note-placeholders) — Different paired title/body examples each opening, hundreds of daily-life/work examples, maximum two body sentences
- [AI guard locked](mem://constraints/ai-guard-locked) — aiFeatureGuard.ts is the single truth; hasPaidAi always true; no billing hooks
- [Web clipper full page capture](mem://preferences/web-clipper-clean-article) — full page, start-to-finish, read-only embed; never excerpt-only or editable
- [Sketch tool persistence](mem://features/sketch-editor/tool-persistence) — sketch editor state
- [Markdown always on](mem://preferences/markdown-shortcuts-always-on) — RichTextEditor markdown shortcuts must not depend on the settings toggle
- [Slash shortcuts auto-run](mem://preferences/slash-shortcuts-auto-run) — RichTextEditor slash commands should not require extra Space/Enter when complete
- [Flowist red brand system](mem://design-brand-refresh) — Red primary, pen-check logo, transparent placements, white native splash screens
- [Task quantity goal rings](mem://design/task-goal-ring) — 42px max dial centered on the ring button; never enlarge the task card; label px multiplied by 24/dialSize in viewBox units
- [Free Timeline and selected navigation](mem://features/free-timeline-navigation) — Timeline is free; Flat is default; active bottom tabs use a soft red pill
- [Todoist task list reference](mem://design/task-list-reference) — Wide straight strips, compact header and rotating everyday task examples
- [Apple Notes concept reference](mem://preferences/apple-notes-concept-reference) — For the ten screenshot concepts, improve the uploaded Apple Notes UI itself, not Flowist
- [Notes card and editor typography](mem://design/notes-date-cards) — Equal-height grouped Notes strips, sentence-case Flowist-style headings, larger inline previews, no type icons; leave surrounding controls alone
- [Inbox heading inset](mem://design/inbox-header-spacing) — To-Do home header matches Notes home exactly; no extra top gap
