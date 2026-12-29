# Architecture rules

- Await i18nReady before React renders; resolve supported native/browser device language only without an explicit selection, and load bundles before languageChanged. Localize app-owned labels via i18n/displayText and dates via i18n/dateFormat, never stored personal titles or parsing tokens, so translation does not change task semantics.


- Store optional task quantity goals on TodoItem; taskGoal owns validation and quantity extraction before date parsing, TaskGoalForm is the shared composer form, and TaskGoalRing preserves the completion-sized layout footprint/priority colors. TaskGoalQuantityDialog is shared by progress and completion rings so confirmed quantities follow one validation path. Preserve unit/period metadata on detail updates and use existing task persistence.
- Keep selectable goal metrics and NLP aliases in goalUnits, shared by Tasks and Habits, so both forms detect the same units while retaining original quantity spelling.

- Shuffle hints on editor open, never while typing or in values. shortGoalExamples shares the supplied titles/semantics across composers; taskGoal expands compact amounts before date parsing without consuming distance units.

- Initialize appearance centrally before React, never on page mounts.
- Keep accent selection independent of appearance in useAccentTheme, initialize alongside appearance, and map only brand tokens through accentThemes/global CSS; priority and overdue tokens never inherit accents. Use existing settings persistence and settingsUpdated hydration to preserve account choices. Send the resolved accent through widgetBridge and cache native appearance separately from task priorities so launcher controls follow the same selection.
- Notes previews use real opening content. Dashboard and Notes Calendar masonry cards use NotesMasonryGrid and NoteRichPreview with visible-only hydration for checklist/image fidelity and matching layouts; preserve the shared list-view renderer.
- Sections stay user-created; containerDeletion allows empty saved lists without bootstrap recreation.
- HabitWeekGrid owns cards/date cells (dial left, emoji right); HabitCalendarStrip owns week selection; habitPresentation is display-only; habitWeek owns saves. habitStreak shares anchored, distinct completed-date counting across storage/freeze presentation; freezes never invent completions. Ring labels use compactQuantity/WidgetGoalArtwork without changing stored amounts.
- HabitInputSheet/HabitSheetPage share TaskGoalForm; habitInputRules/catalog parse examples without positive limit goals. habitGoal validates per-date quantities; HabitQuantityDialog adds to that date. Reads never write stale snapshots; widget goalCurrent stays separate from daily amounts. Anchor calendar repeats to survive short months/leap years.
- Inbox/Calendar use TASK_FLAT_STYLE and row-wrapper stack boundaries to prevent geometry drift.
- Countdown uses deadline and taskCreationDate's custom/original anchor; customCreatedAt never replaces audit createdAt.
- Save task titles from the shared natural-language parser and use its metadata for inline scheduling; rotate composer examples through a shared non-repeating selector on open and send.

- Reuse the shared floating add control on Notes/Tasks/Notebooks/Habits and the header-action portal where used so web and native WebViews keep identical layouts and safe-area spacing; TaskInputSheet owns the shared app/launcher composer geometry and flat, motion-free styles so all entry points stay identical.
- Share the dashboard switcher/options glass group; Notes places FolderManager's plainHeader beside it to reuse folder interactions without duplicate state.
- Notes/Task Detail share capsule styles and NoteActionGlyph; original action PNGs including the nib use local Vite imports to avoid native/offline hosting failures. Keep the larger share glyph.
- Open all Regular Notes in reading mode; double-tap or edit reuses the rich editor. Persist checklist toggles. The nib edits a drawing attachment in the same note; save/back restores its reader. Store encoded drawing data outside editable HTML in synced content; keep edit at right.
- Centralize active note types and retired creation-link normalization in noteEntryRules for legacy content.
- Sketch: no auto shapes; coalesced draft beneath upper layers; culled ink inherits `pageMeta`. Draw/Hand routing prevents stray ink; scroll bounds apply after extension. Pages share one global grid rhythm; the separator snaps to the page above's last grid line.
- Private Pro links require backend verification. Permanent Pro uses protected account grants and signed, account-bound offline proofs; store writes cannot revoke them, and local flags/email lists never grant access.
- Share Notes date grouping, typography, ink and strip geometry across dashboards/notebooks.

- Android launcher layers: opaque white, logo inside the adaptive mask.
- Widget headers use separate transparent bundled logo resources; notification large icons and launcher icons keep their opaque artwork. Optimize native splash images losslessly and size bundled crown previews to their display needs; keep all theme variants offline.
- Accent catalog owns legacy-to-retained mappings; generate accessible brand ink separately from exact swatches/logo colors. Retain retired native aliases/assets mapped to their replacements so upgrades do not lose launcher entries.
- Generate logos from canonical source via scripts/generate-theme-logos.py; bundle native variants. AppLogo/themeLogo own branding; explicit selections call FlowistLauncherIcon (Android aliases/iOS alternates). Never prompt iOS on hydration/dark-mode changes, show its confirmation, or restart Android for icon refresh.
- Inline compact lossless transparent web logos through themeLogo for instant accents; retain opaque native masters. Section headers use AppLogo's shared size for consistent branding.
- Main navigation headers use SectionHeaderRow/shared section-header classes for identical geometry and typography; the shared calendar owns its month-year header to avoid duplicate titles.
- Notes/To-Do tabs navigate on pointer-down (keyboard via click), guarded by pending path.
- Source native subscription totals from the matching store product or offering and disable purchase until a localized price arrives; never substitute a USD estimate in the iOS paywall.
- `--safe-bottom` combines SystemBars' measured Android inset with the WebView safe-area inset; never fixed heights.
- Use native Android AlarmClock intents and a device-local reboot-restorable registry alongside existing local notifications; JS timers cannot wake a killed app or locked device.
- Match web/native alarm cards and Focus clock. Central SystemBars owns contrast/visibility, reapplies on resume/rotation, and serializes Focus exit restoration to avoid hidden indicators.
- Embed task settings in Notes Settings without nested nav; share versioned tab migration with customization.

- Matrix: scoped tokens, scroll regions, shared quadrant chooser; preserve mapping/saves.
- Reader preserves floating coordinates and sanitized images without controls.
- freeFeatures owns accent/widget allowances and basic Focus exemption. Launcher intents carry widget_type; the React host checks subscriptions before paid editors/actions, never cached native Pro flags.
- Alarm intents/events carry the scheduled occurrence so the ring screen shows the chosen time, not the current clock.
- Run Android alarm audio and vibration independently; denied full-screen access falls back to a notification.
- Android notification icons: white-backed large, monochrome small (small can't show color).
- iOS task reminders: AlarmKit (iOS 26+) rings on lock screen; iOS 15-25 falls back to a time-sensitive bundled-sound notification with Stop/Complete actions in FlowistAlarmKitPlugin. Apple forbids custom lock-screen UI.
- Use Android JDK 21; sign AABs via Codemagic's `flowist_keystore`, derive versions from `CM_BUILD_NUMBER`; never commit secrets.
- Android alarms: setAlarmClock → receiver → ringing service full-screen notification; the service may also open the alarm Activity when the app is visible or full-screen plus overlay permissions allow it, because unlocked Android otherwise uses heads-up banners. Never launch unconditionally from the receiver or bypass denied access.

- Signed-in data: accountStore writes via version-checked account_write; account rows beat device cache; devices never exchange data.
- Widget: ListView+RemoteViewsService; broadcast template; todoFolders/sections via widgetPayload; native folder popup; + adds to it; no MainActivity.
- Task widget payload includes validated goals; native dials fit the existing row content height, and goal/completion taps use the launcher host's shared quantity dialog and persistence instead of native completion flags.
- Notes/Habits widgets share collection provider geometry and per-widget Notes folders; native check-ins use acknowledged absolute per-date events, while the warm launcher host reuses NoteEditor and isolated Habit routes without MainActivity so offline edits stay durable and retry-safe.
- Widget picker previews use plain inline views only; launchers drop previews they cannot inflate.
- Individual widgets show only item cards: Tasks reuse widget_task_row/ring painters, Habits reuse the collection card renderer, Notes match masonry geometry. Keep chooser/launcher overlays; never add outer chrome or change collections. WidgetAddArtwork retains equal clipped accent-colored Add cards and offline artwork.

- No agent integrations: the MCP server, OAuth consent routes and WebMCP browser tools were removed at the user's request; do not re-add src/lib/mcp, useWebMCP registrations or `/.lovable/oauth/*` routes.


- Task history is append-only/owner-scoped in task_history_entries; capture action time, never task modifiedAt, before account writes clear the outbox. Retries preserve times/IDs, recurring tasks retain seriesId, and hydration clears only temporary events, never history, separating lifetime history from payload limits.
- New note persistence uses hasMeaningfulNoteContent, including serialized drawing pages and media, so untouched drafts do not create records while existing note clearing remains valid.
- Premium overlays preserve underlying sheets and block outside dismissal; ordinary dismissal never launches onboarding.
- Garden progress grows its existing pine through completion.
- Global activity streak uses server-dated, owner-serialized actions; passive views never count and habit streaks stay independent.
- Widgets read stored data, not WebView memory (stale caches resurrected tasks); folderAutoAssign files only folderless items.
- TaskInputSheet routes grocery tasks through groceryTasks into real folderless aisle sections, never folders; groceryCategories owns English/Roman Urdu detection and comma/quantity parsing. groceryTaskMigration makes one idempotent, non-destructive move of legacy groceryItems into existing task persistence; folderAutoAssign excludes grocery tasks.

- Alarm screens resolve subject-focused square copies through alarmTaskImage/alarmImageCrop, preserving the original task photo; Android caches them privately for reboot/offline alarms. alarmReconcile refreshes the native registry from stored account task changes without prompting permissions in the background; it never claims to fetch cloud changes while the app is killed.

- Onboarding wording lives in firstLaunch/strings and is translated through displayText by rewriting the document before it runs (typed/animated text cannot be translated afterwards); sentences with {{tokens}} use displayKey.
- First launch uses one bundled onboarding document in a scripts-only sandboxed frame; validate message source and run authentication, task saving and the notification permission request in the host (the frame cannot submit forms or prompt). firstLaunchRules gates start-up notification prompts until onboarding ends. Account creation metadata distinguishes new sign-ins from returning accounts; never launch feature tours or a first-launch paywall.
- Public notes allow owner-only table reads; shared pages use an exact-slug public RPC with no owner identifiers so anonymous callers cannot list notes.
