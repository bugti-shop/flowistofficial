## Current request: four personal Progress cards
- [ ] Add memories from a year or six months ago, Wins Jar, monthly consistency and a never-shrinking pine garden using existing account-backed activity.
- [ ] Localize the new wording in all 20 app languages and check tests and desktop/mobile preview.

## Current request: Android Apple sign-in and iOS subscriptions
- [x] Hide Apple sign-in on Android onboarding/Profile and guard onboarding Apple actions.
- [x] Hide Lifetime purchase on iOS, keep Monthly/Yearly and existing permanent Pro access.
- [x] Read App Store trial duration and show it only for confirmed eligible buyers; fix bundled Apple plugin loading/retry. Fifteen focused tests pass; Android/iPhone browser visibility checked.
- [ ] Verify real Apple sign-in and eligible/ineligible 7-day trial checkout on rebuilt iPhones; physical iOS device/store identity unavailable here.

## Current request: secure sharing and new first launch
- [x] Restrict shared-note listing; anonymous listing denied, exact-link lookup checked, blocking security finding resolved on rescan.
- [x] Uploaded welcome → interactive focus → meadow → app; new/offline users proceed, existing accounts bypass; no first-launch paywall. Browser flow/reload and account-rule tests pass.
- [x] Remove feature tutorial UI, automatic/manual tour overlays and paywall-to-tour chains. Twenty-one focused tests pass; seven device-language browser checks pass.
- [ ] Verify actual Google/Apple sign-in and first launch on rebuilt Android/iOS devices; native devices/store identity unavailable here.

# Roadmap

- [x] Owner batch (30 Dec): Skip for now on onboarding steps, red Google button, paywall replaces "You're all set", Virtual Journey deleted, Focus clock-ticking button deleted, levels renamed Starter→Flowist, one self-chosen theme color per level, Progress wording in all 20 languages.
- [x] Store 7-day free trial (owner's choice): paywall shows trial wording and "Start free trial" only when the store reports a trial; onboarding paywall preselects that plan.
- [ ] Verify the owner-configured 7-day trial offers on rebuilt phones (native stores unavailable here); explicit Android offer-ID wiring from the prior request remains pending.

- [x] Add eight permanent Flow-level theme rewards with a persisted highest score and historical peak recovery. Thirty focused tests pass; desktop/mobile signed-out preview verifies free reward selection, reload, all eight rewards retained at zero current points and a nonreward color opening Pro. Real cross-device account recovery and native launcher behavior remain unverified.

- [x] Seven-language translations: every English text key now has es/pt/fr/de/id/ja/ko wording (about 2,290 added per language); onboarding, calendar tabs/weekdays, paywall price lines and reviews translated. Browser-checked main screens, top menus, paywall and full onboarding in ko/de/ja.
- [ ] Open each remaining sheet and secondary dialog in the seven languages for wording still written directly in code (template sentences); default "Inbox" notebook name is stored data and stays as created.
- [x] Initialize first installation in supported device language before rendering, preserve explicit selections and load bundles before switching. Ten detection tests pass; browser verifies fresh Korean device language, all seven Settings language switches and French Notebooks after navigation. Native device detection needs a rebuilt phone check.
- [x] Run current localization audit, 22 focused tests and seven-language Settings browser checks. Newest build entry is OK; full-app translation coverage and native phone checks remain open above.

- [x] Match alarm background/Stop to selected accent on web and Android; compact glass card, 6px near-title square image gap and raised 60px Stop. Mobile/desktop browser checks pass across five accent/appearance combinations; 22 alarm regression tests pass. Native appearance needs a rebuilt physical Android phone.

- [x] Match the selected full-screen alarm reference on web and Android: pale-red glass background/card, rounded silhouette, date then equal-size time above task title, square image without caption and red Stop. Mobile browser artwork/date/time and Stop dismissal checked; 12 alarm regressions pass and build OK. Native appearance needs a rebuilt Android phone.

- [x] Strengthen Android full-screen alarm delivery with permission-gated direct display, Android 15/16 PendingIntent creator opt-in, shared full-screen/overlay permission checks and immersive focus restoration; preserve task image and Stop. Eleven permission/artwork tests pass; native compilation and lock-screen delivery remain unverified without an Android SDK/device.
- [ ] Verify scheduled Android alarms on a rebuilt physical phone while locked, using another app and with display permission denied; no Android device is available here.

- [x] Make task images dominant on web/native alarm screens and Android alarm notifications; keep a small title, scheduled date/time and unchanged Stop button, removing other full-screen text. Four artwork tests pass; signed-in 360px browser verifies stored image, 18px title and Stop dismissal.
- [ ] Verify task-image Android full-screen/expanded notifications on a rebuilt phone; native device/toolchain unavailable here.

- [x] Stop automatic grocery aisle sections in the shared composer and legacy conversion; preserve existing tasks and sections. Browser verifies milk/rice save and reload without aisle creation; regression tests cover selected destinations and non-destructive legacy conversion.

- [x] Add Lifetime as the third paywall plan at a $99 one-time USD base price, using Google Play `flowist_lifetime` / `flowist-lifetime-buy` and Apple `com.flowist.app.lifetime`; automatic free trials remain disabled and Lifetime is recognized as non-renewing Pro. Fifteen focused tests pass; signed-in desktop/mobile first-launch paywall verifies all three cards, Lifetime selection, one-time terms and CTA without errors or horizontal overflow.
- [ ] Verify real Google Play/App Store Lifetime purchase and restore on rebuilt apps; native stores and physical devices are unavailable in browser verification.

- [x] Add opt-in Tough Love notifications, honest postponement confirmation and morning unfinished-task review; deadline/daily/weekly pressure bars and permission-controlled Android floating task bubbles. 14 focused tests pass; preview build OK. Signed-in task-detail UI check was blocked by paywall/tour overlays; temporary task removed.
- [ ] Verify new native bubbles and lock-screen pressure on rebuilt phones; Android/iOS toolchains and physical devices unavailable.
- [x] Remove Energy; implement Android public lock-screen pins and system-confirmed individual home-widget requests, deadline-only nonrepeat badge, opt-in honest two-hour alerts, quiet Focus ticking, independent Tasks/Habits multi-selection Blur (Notes excluded), and subtle three-day task aging. Eighteen focused tests pass; signed-in task creation → menu → selection → blur → reload → completion unlock verified; Notes unblurred and Habit menu inspected; verification task removed. Fixed menu-dismissal race and elevated selector above blur overlay.
- [ ] Verify rebuilt Android/iOS lock-screen pins, launcher widget placement/badge numbers, early notifications and Focus ticking on devices; physical phones/native toolchains unavailable. Phone privacy settings can hide notifications, launchers control badge numbers, Android widget placement needs confirmation, and iOS cannot auto-place widgets or make notifications non-dismissible.

- [x] Add task-bound auto-start Focus with explicit completion/5-minute extension, editable offline micro-steps and shared completion feedback. Signed-in steps/save/reload, timer expiry without auto-completion, extension and completion read-back verified; test task deleted and absence confirmed after reload. Native sound/haptics need rebuilt phone checks.
- [x] Remove Constellation/Terrarium and the mountain summit ring; migrate retired preferences to Tree. Three-scene menu checked in signed-in Focus; 28 focused tests pass.

- [x] Enrich night sky with moon/Jupiter/clouds/birds/visible mountains; grow a wide sand mountain and seven terrarium pines beyond breaking glass. Timer phases pass regressions; early/full scenes inspected at desktop and 360px.
- [x] Show all-date and undated tasks across Home, Matrix, Calendar and widget payloads; auto-file orphan tasks/notes. Fix Home cached-state rewrite on remount. Signed-in create, completion read-back and repeated cross-view deletion checks pass; temporary tasks removed. Twenty-six regressions pass.
- [ ] Verify refreshed Focus scenes and launcher widget updates on rebuilt Android/iOS apps; physical devices unavailable here.

- [x] Add Focus scene menu: default Tree, Mountain (sand-built Great Pyramid of Giza), Constellation, Campfire and Terrarium; 23 focused tests pass, signed-in task Focus selection/start/pause/saved preference checked, desktop/phone growth stages inspected. Native phone rendering requires a rebuilt app/device.

- [x] Stabilize note images as document blocks shared by reader/editor; preserve size and media refs, scroll with text, move downward on Enter, and dismiss red selection on outside/text taps. Eighteen regressions pass; browser reproduced the original stuck image/selector, verified repaired scroll and Enter movement, and signed-in upload/save/reload/edit read-back. Temporary notes removed. Physical phone keyboard verification requires a rebuilt app/device.
- [ ] Change global streak and daily ticks to meaningful performed activity (including theme/appearance changes), not opens/views; preserve individual habit completion streaks and verify persistence.
- [ ] Deliver a sourced USA/worldwide grocery shopping integration plan for Flowist; distinguish public APIs from approval-only partnerships and safe link-based options.
- [ ] Diagnose and stop intermittent black-screen flashes while the Focus pine runs; verify the relevant animation and screen changes.

- [ ] Deliver detailed TikTok and Google Ads research grounded in uploaded creative screenshots, PKR1,800 campaign results and one-phone/Canva constraints; distinguish paid 19.9K views from organic results and specify measurement/budget safeguards without view guarantees.

- [x] End Focus growth at the reference pine tree; remove the round crown stage and match growth to timer progress. Timeline regressions pass; final pine visually inspected at 360px.
- [x] Add Custom Task Creation in Task Detail with reset, preserved audit date and custom Days passed anchor. Shared editor save/read-back and countdown verified in a signed-in isolated browser view; full dashboard flow could not be verified reliably.
- [x] Enable deletion of the last task section/folder, Notes folder, notebook and habit section; retain contents and empty lists on reload. Folder-scoped fallback and empty-list regressions pass; 31 focused tests pass and preview build OK. Actual last-container account UI flow remains unverified.

- [x] Preserve Pure Blue #0000FF and add Azure Blue #3C78F0 with matching app/widget/Android/iOS logos and accessible light/dark ink; 24 focused tests pass and signed-in picker selection verified. Phone launcher rendering needs rebuilt apps/devices.
- [x] Show large English Days passed beside remaining time from original task creation day; calendar-day tests and signed-in saved-task countdown verified, mobile/light/dark inspected. Temporary task deleted. Missing legacy creation dates display an unknown value instead of an invented date.

- [x] Audit accent colors: 34 distinct selectable themes, 42 retired mappings, Default/Deep Teal/Mocha preserved. 21 tests pass including 1,122 perceptual pair checks and AA brand contrast; signed-in picker/reload verified. Matching app/widget/Android/iOS logos bundled with equal source-bound sizing; HEX/removal report delivered. Physical launcher changes need rebuilt apps/devices.

- [x] Grant the verified bugtishop account permanent server-authorized Pro; protect it from store overwrites and verify signed account-bound offline proofs. Twelve tests pass; authenticated browser confirms server grant, cached proof after reload, and paid Cobalt selection with store/backend blocked and no paywall. Native behavior requires updated bundled apps and phone verification; fresh installations need online sign-in first.

- [x] Add task deadline Countdown below Focus Mode with an accent-themed full-screen calendar page and Hours/Days/Months/Years views. Fifteen tests pass; signed-in saved-task checks confirm live seconds, automatic sub-day hours, unit switching, Back preserving details and deadline after reload; mobile/dark/desktop inspected, build OK. Both temporary verification tasks removed.

- [x] Enlarge all 55 native launcher logos to equal 75% occupancy; inspect centered artwork and identical foreground bounds. Phone verification remains blocked on a fresh native build/device.
- [x] Add all 50 rotating Habit hints and scheduled/prioritized Task hints; 253 tests pass, signed-in browser confirms reopen rotation and stable hints while typing, 10k parses as 10000.

- [x] Apply Pro access to visual tree, blurred Task History, non-Default/Mocha accents and all widgets except Individual Note/Task, Add Notes and Notes List. Lean launcher shell mounts the paywall; entitlement checked before paid editors/actions.
- [x] Shared repeat-aware distinct-date streaks, width-limited hints retaining all NLP examples, compact web/native ring quantities; 136 focused tests pass.
- [x] Regenerate all 55 native launcher themes plus Android default resources with identical centered bounds; Android foreground visible bounds (114,117)-(316,314) across all 55. Screenshot-exact TickTick equality awaits phone validation.
- [x] Signed-in free account verifies Mocha permitted, Cobalt blocked, Theme preserved after paywall dismissal, launcher Add Task paywall and free Individual Task composer; no browser errors, preview build OK.
- [ ] Verify premium/free widgets, enlarged launcher icons and streak display on rebuilt Android/iOS devices; native toolchain/devices unavailable here.

- [x] Immediate Habit ring updates: side-effect-free guarded reads, selected-date quantity confirmation, separate widget period total/daily amounts, stale launcher base protection. Signed-in browser verified 1→2 and 2 after reload.
- [x] Capture each task quantity action's own timestamp, preserving queued times; tests distinguish 5:14 from 6:53 with unchanged modifiedAt. Old incorrect timestamps cannot be reconstructed.
- [x] Enlarge Habit cards modestly and lower weekday rings; phone screenshot verifies full-width cards with a 10px dial-to-days gap. Shared composer preserves the Tracker background and matches Task keyboard positioning.
- [x] Add all 60 rotating Habit hints, numeric/cadence parsing and automatic emojis; 182 focused tests pass, signed-in composer verifies monthly 2-hour detection; preview build OK.
- [ ] Verify updated native Habit rings/keyboard placement on a rebuilt Android launcher; Android toolchain/device unavailable here.

- [x] Remove individual Note/Task/Habit headers, logos and outer surfaces. Tasks copy the native row and reuse ring painters; Habits reuse the original collection card renderer including all seven checkmarks; Notes match masonry corners, padding and type. Collection and Add widgets unchanged; chooser/detail/quantity actions retained.
- [x] Validate 106 Android XML resources, Java syntax of the provider/renderers and 30 widget/goal regression tests; preview build OK.
- [ ] Verify individual cards and tap actions on a rebuilt Android launcher; Android SDK/JDK/device unavailable here.

- [x] Keep premium dismissal on the originating screen; account browser verified Task History remains open after dismissing Premium.
- [x] Prevent saving untouched new notes and blank sketches; browser verified both leave note count at 10, including saving an empty attached sketch.
- [x] Match Calendar task goal rings to Inbox and capture quantity/completion history without year limits; account browser verified 3/10 persists after reload and reads back as a dated history entry. Repeats retain series identity, history is owner-only and event retries are idempotent; 40 regression tests passed.
- [x] Task History recording remains lifelong for all; viewing changed to Pro with blurred free previews at the user's later request.

- [x] Add protected read-only MCP tools, consent/login return flow and browser-local navigation; catalog extraction and 12 privacy tests passed, preview build OK.
- [x] MCP integration removed at the user's request; assistant verification/publication tasks cancelled.

- [x] Replace Add Task/Notes artwork with the selected notebook/target and add matching Add Habits sprout; shared 2×2 square sizing, transparent clipped corners, identical plus geometry and resolved accent backgrounds. Crimson/teal artwork inspected; all resource XML parses and 21 widget regression tests pass; preview build OK.
- [ ] Verify the three replacement Add widgets on a rebuilt Android launcher; Android SDK/JDK/device unavailable here.

- [x] Add all requested goal metrics, plural/abbreviation aliases and currencies to both shared selectors and NLP; retain title spelling and custom units. Habit dial reduced to 40px within unchanged card tracks with inset quantity text. 152 focused tests pass; signed-in browser verifies Habit flashcards, Task ₨1,500, manual clinical/media unit selections and no page errors.

- [x] Replace Habit creation and opening with compact task-style composer/detail sheets; five options, automatic emojis, anchored Daily/Weekly/Monthly/Yearly repeats and shared Goal form. Browser verifies plus menu, automatic meditation emoji and 10-minute goal detection. Existing Free capacity remains enforced.
- [x] Add 44px brand goal dials without card growth and shared quantity confirmation, including launcher amount-check entry points. Signed-in edit, cancellation, 2/8 partial, 8/8 completion and reload verified; row remains 93px, 38 regression tests pass and preview build OK. Native launcher/device reminder checks remain blocked by unavailable toolchain/device below.

- [x] Add five standalone Android launcher widgets: selected Task, Habit, Note, illustrated Add Task and Add Note; configuration chooses the individual item before placement; reuse launcher editors, goal confirmation and durable check-ins.
- [x] Validate widget resources, 19 Java files via syntax parsing, 26 payload/persistence/quantity regression tests and shared launcher task submission/note editing; preview build OK.
- [ ] Compile/install and verify five new widgets, configuration cancellation/reselection, theme backgrounds, habit check-ins and launcher quantity/detail flows on Android; SDK/JDK/device unavailable here, so real launcher rendering and account read-back remain unverified.

- [x] Add task-widget goal rings at the maximum 36dp existing row-content height with priority colors and current/target quantities, no row growth. Goal and completion taps reuse launcher quantity confirmation and task persistence. Eighteen focused tests pass; preview build OK.
- [ ] Verify new task-widget goal rendering and ring-tap quantity flow on a rebuilt Android device; native toolchain/device unavailable here.

- [x] Bundle all 55 transparent widget header logos separately from opaque launcher/notification artwork; retain quantity/unit text and add common goal units; put both calendars' modes beside month-year. Signed-in 360px calendar controls and goal-title save/reload verified without page errors. Asset compression removes 10,515,428 bytes before 532,330 bytes of widget logos (net ~9.5 MiB), retaining all themes/offline assets; regression tests and preview build pass.
- [ ] Measure final optimized AAB/IPA release sizes and verify native widget rendering; Android/iOS toolchains and physical devices unavailable here.

- [x] Unify both dashboards' main headers, tighten Inbox/logo spacing, use month-year Calendar headers, remove main header back/settings/help icons, show numeric notebook count at right and accent-colored populated calendar dates. Signed-in checks verify all ten tabs: matching 56px rows, 40px logos and 18px titles; both Inbox titles start at x54/y16. Calendar month/date/today controls work, populated dates follow the chosen blue accent, desktop has no overflow, 19 regression tests pass and build OK.

- [x] Put one enlarged, equal-size transparent theme logo on the left of app section headers, including both dashboard homes/calendars, Habits, Progress, Profile, Matrix, Settings and Notebooks; preserve opaque native launcher icons. Signed-in mobile/desktop checks confirm 40×40 logos on ten routes with no page errors; all 110 transparent variants validated and 15 theme tests pass.

- [x] Speed up theme-change logos with compact lossless embedded variants; full-resolution/native assets untouched. All 110 light/dark variants covered by 15 passing tests. Signed-in Settings verifies Mocha, Cobalt, Cornflower and Default with zero logo requests and no page errors; native launcher refresh timing remains device-controlled.

- [x] Connect original logo to all 55 themes throughout app and Android/iOS launcher icons, without user downloads; preserve geometry and platform safeguards. Fifteen tests pass; account Settings verifies logo/favicon selection, reload, dark tone and Default. Native declarations/resources validated; actual phone verification remains below.
- [ ] Verify alternate launcher icons on rebuilt Android/iOS devices; native devices/toolchains unavailable here.

- [x] Add 23 distinct screenshot accents (55 total), skipping repeated/near-identical reds, white/off-white and near-black additions. Twelve tests pass; live account Settings verifies 55 cards, Cornflower Blue exact light/dark tones, selection and Default reset without page errors.

- [x] Add Settings Theme with 32 exact light/dark accents and Default reset, persisted through existing settings and applied instantly to brand tokens/surfaces; priority and overdue untouched. Live account Settings verified Mocha selection, all 32 cards, reload persistence, exact light/dark RGB and Default reset; 20 focused tests pass. Native launcher controls receive resolved accent.
- [ ] Verify accent-following launcher controls on a rebuilt Android app; Android SDK/device unavailable here.

- [x] Enlarge goal rings/numbers while preserving their existing layout footprint; shared quantity confirmation now guards goal recording and task completion rings. All 23 focused tests pass and build OK.
- [ ] Verify enlarged rings and quantity completion through signed-in account read-back; account Inbox remained empty after launcher-sheet saves in browser verification. Physical native device unavailable.

- [x] Add composer Goal form with units, Auto/Manual/Complete recording, daily quantity NLP and client/server validation. Browser verified daily 5km, manual 10km override, saved detail read-back and ring increment to 1/10; 58 focused tests passed and build OK.

- [x] Add editable optional task quantity goals and same-size right-side priority-colored progress rings; browser confirms 2/3 saved and displayed, both rings 24px with matching priority color, unchanged 52px row, ten focused tests passed; actual row screenshot provided.
- [ ] Verify quantity-goal account reload and native durability; authenticated account loading could not be consistently established during this check.

- [x] Apply the selected flat Task Input Sheet across app and launcher with no shadows or animations; preserved options under plus, verified browser launcher creation/details/local read-back, mobile/desktop geometry and no runtime errors; 39 focused tests passed.
- [ ] Verify the selected Task Input Sheet in a rebuilt Android/iOS app and physical launcher; native devices unavailable here.

- [x] Add Android Notes and Habit Tracker launcher lists with matching dimensions, four Notes / three Habits visible, scrolling, Notes folders, and independent add/detail overlays.
- [x] Verify collection widget rules (22 focused tests), standalone Notes/Habits creation and durable local read-back, and widget XML parsing.
- [ ] Compile/install new Notes/Habits widgets and verify scrolling, folder selection, check-ins, opening/back and offline on a physical launcher; Android SDK/device unavailable here.

- [x] Configure shared-origin bundled overlay before first navigation; transparent host and keyboard bridge; await durable task saves and preserve input on failure.
- [x] Add native task-change broadcasts, serialized refresh, completion acknowledgment after persistence, and existing Task Detail in independent launcher overlay.
- [x] Square outer/task cards, compact five-row pages with navigation arrows, larger + tap area; browser add/readback verified and offline persistence regression tests added.
- [ ] Verify Android APK compilation and physical launcher add/detail/keyboard/back/completion flows; Android SDK/device unavailable in sandbox.

- [x] Account-backed data: notes, tasks/subtasks, folders, sections, tags, settings, habits + one-per-date completions, streak/notebook settings saved to the signed-in account with versions, server timestamps, soft deletes and retry-safe IDs; one-time "move this device's data" choice; Saved/Saving…/Offline/Couldn't save — Retry indicator; English "sync" wording replaced.
- [ ] Verify the account flow end-to-end with a real signed-in user (no accounts exist in the preview yet).
- [x] Move device files (voice recordings, task images/attachments) into private account file storage; local copy kept for offline, other devices download on open.
- [x] Replace account "sync" wording in all translations (calendar/sketch audio features keep their own meaning).
- [x] Native offline detection via phone network status; changes queue and save when back online.
- [x] Native Android Tasks widget: full-width card, scrollable ListView (no paging arrows), in-app ring (24dp/2dp, exact priority colors), Completed section per folder, header strip (Flowist logo + folder title + chevron folder picker + red circled +), light/dark following the app theme, rounded corners, debounced native refreshes so rapid adds can't hang the launcher, + opens the warm QuickAddOverlayActivity sheet instantly (no deep link), ring taps complete on the launcher and title taps open Task Detail in the overlay; the app consumes completions on resume.
- [x] Widget v2: app task/folder/section edits reach the widget (To-Do folders, Inbox folder mapped), sections + collapsible Completed, floating native folder picker, chevron beside title, + 50% bigger, real preview image, WebView engine pre-warm for first +.
- [ ] Test widget on a real Android phone after `git pull` + `npx cap sync`: place widget, scroll the list, pick folders from the chevron, add/complete tasks rapidly from the launcher (watch for hangs), confirm the + sheet opens fast the second time, verify light/dark follows the app theme.

- [x] Use supplied bundled nib PNG, separate dark Notes surfaces, replace Notes folder flyout with an in-place chooser, and move To-Do Folders beneath Switch Folder. Browser verified loaded/inverted nib, populated dark cards/borders, single-folder filtering, and task folder creation/deletion persisting after reload; 16 regression tests pass and build OK. Physical native testing needs rebuilt apps/devices.

- [x] Bundle original back/undo/share/edit PNG artwork across Notes reader/editor, Sketch back and Task Detail; saved-note/task browser checks confirm local 512px images, dark inversion and offline visibility; eleven Notes regression tests pass. Physical Android/iOS verification still needs sync/rebuild and devices.
- [x] Restore bundled Notes/Task Detail vector glyphs without native hosting/mask dependencies; saved-note reading/editing and Inbox-created Task Detail verified in browser, with offline Notes glyph visibility.
- [x] Correct native system-indicator contrast through shared SystemBars ownership, visible defaults and resume restoration; preserve immersive Focus and exit cleanup. Eleven regression tests pass and preview build OK.
- [ ] Verify restored glyphs and time/battery/signal contrast on physical Android/iOS after sync/rebuild; devices unavailable here.

- [x] Compact Matrix into one screen with smaller fonts, internal scroll and shared quadrant chooser; 360×619 shows seven short rows, all quadrants fit, selected Delegate task/completion persist after reload.
- [x] Make default Low Priority blue throughout task controls and task Focus free; 38 focused tests pass. Removed timer gate and Pro crown.
- [x] Restore reader inline/local and detached images; saved local image loads before editing, verified in browser without runtime errors.
- [x] Verify task Focus start end-to-end using an Inbox-created task; start, quiet screen, tap reveal, pause, resume and stop work.

- [x] Implement selected pastel 2×2 Matrix with gray Eliminate, full task titles and working rings/add controls. Phone/desktop checked; real task creation and completion persist after reload, quadrant navigation works, 34 task tests pass and build OK.

- [x] Raise the Free Plan habit limit to four everywhere; comparison uses the shared allowance. Browser verified fourth creation/save/reload and fifth blocked; allowance test passes.
- [x] Reuse Notes dashboard masonry cards and rich previews in Notes Calendar. Browser verified two columns, persisted checklist/bullets, full contained image, and opening the note reader; 14 focused tests passed and build OK.

- [x] Compact Habits header, calendar and cards; lift rings within cards. Four 90px cards fit above navigation at 360×619; calendar switching, persisted check-ins and editing verified, 13 tests passed and build OK.

- [x] Redesign Habits to supplied white header/calendar/elevated emoji cards; split displayed goal text from bold titles; replace Habits navigation icon. Thirteen tests passed; phone/desktop checked, calendar week switching works, check-ins persist, full original title remains editable. Native emoji appearance requires device testing; local sandbox has no emoji font.

- [x] Increase Habits title/weekday fonts to 18px/14px, tighten weekday/ring tracks to 252px maximum, remove column highlight, and restore chosen emojis before titles. Phone/desktop screenshots verified no overflow; ten focused tests pass and build OK. Existing add/edit icon chooser retained; sandbox lacks some emoji glyphs.

- [x] Show Notes preview images fully without cropping; tighten Habits ring spacing while preserving title-above-rings layout and extend selected-day highlight behind titles. Phone/desktop browser checks passed, square logo fully visible, check-in persisted after reload; 11 focused tests pass and build OK.

- [x] Habits: all unchecked rings keep red borders/light-red fill, today highlight unchanged; title emojis removed without deleting saved choices, 16px full-width titles above seven weekday cells fit five words at 360px; 28px rings reduced 5% to 26.6px. Browser verified no overflow and check-in persistence after reload; ten habit tests pass, build OK.

- [x] Make Notes dashboard default to reference masonry cards with three-line text, checklist/bullet previews and attached images. Fourteen focused tests pass; saved local notes verified after reload at 360px and 1280px, checklist completion and bullets preserved, image loads, no overflow/runtime errors, reading mode retains full text. Build OK.

- [x] Implement reference Habits weekly grid, Today high-priority rings, chosen emojis, compact plus and working 1–7 days/week choice. Ten focused tests pass; browser verified creation, 3-day quota edit/read-back, persisted day check-in, plus opening Gallery and no phone/desktop overflow. Cloud sync unavailable because preview has no auth users; chosen emoji is stored/rendered but sandbox lacks its emoji font. Build OK.

- [x] Lower the Notes list by 3% of screen height (3vh top padding on the list container). Live seeded Notes verified a 18.6px header-to-card gap on a 619px viewport (exactly 3vh), cards unclipped, headings unchanged. Build OK.

- [x] Drop the Notes "Today" heading (timestamps already say today), keep Yesterday/day/month headings, and lift the note cards tighter under the folder row. Shared renderer change so all Notes views agree; 9 focused tests pass; seeded live Notes verified headings `Yesterday, September` with no Today and a 0px header-to-card gap. Build OK.


- [x] Remove Notes home search/branding and white header band; put plain, uncolored folder names at the top and raise the notes. Live header verified with options intact, no search, and no runtime errors; eight preview/grouping tests pass. Populated-note and physical-device visual checks remain unavailable.


- [x] Lock Sketch scrolling horizontally while preserving pinch navigation; replace inter-page gaps with a faint black horizontal separator. 18 tests pass; isolated live Sketch verified diagonal drag/inertia keep horizontal position, pinch changes viewport, and separator renders without a gap. Build OK; physical Android check remains outstanding.

- [x] Remove Sketch's default top gap, constrain ordinary scrolling to paper boundaries, and speed up vertical navigation; preserve pinch zoom. 22 focused tests pass; isolated live Sketch screen verified default coverage, clamped diagonal drag and fast wheel extension to five pages. Build OK; physical Android and signed-in note attachment checks remain outstanding.

- [x] Add Draw / Hand switching for finger and pen, with two-finger pan/pinch in both modes. Browser verified real touch and pen input, ink-free Hand navigation, pinch without stray draft ink, and saved sketch reopening; 18 tests pass and build OK. Signed-in attachment verification remains blocked by no auth users; physical Android testing remains outstanding.

- [x] Stack Sketch pages vertically, inherit paper and size, append on downward scrolling, distinguish finger scrolling from pen drawing, and remove the bottom page slider. Browser verified grid inheritance, real finger scrolling without ink, page-local drawing and saved-page reopening; 24 focused tests pass. Signed-in attachment testing remains blocked by no auth users.

- [x] Match Task Detail back/share/options artwork and capsules to Notes; remove only the header comment shortcut.

- [x] Sketch multi-page notebook: A4/Letter/Square pages, Blank/Lined/Dot/Cornell/Weekly paper, live thumbnails, add/duplicate/delete/reorder; old drawings stay infinite.
- [x] Keep Sketch draft transparent on Android and wrap scheduled redraws so frame timestamps cannot become canvas targets.

- [x] Enlarge the Notes editor export (share) glyph to 22px while back and undo stay 19px, after a four-size render comparison picked 22px as the best visual match.

- [x] Use the same new back glyph on the Sketch overlay header so both note screens share one navigation icon. Served editor module renders the masked glyph in both headers; type-check clean, 382 tests pass, build OK.
- [x] Even out the stroke weight of the back, undo and share glyphs so all three read at one thickness. Re-cut artwork measures 42.4/40.0/41.0px on a 512 canvas (was 45/40/32 before sizing); light and dark render checks confirm uniform weight, no lost detail.


- [x] Replace the Notes editor header back, undo and share icons with the supplied chevron, undo-arrow and share-tray artwork, masked to the header ink color. Both headers rendered in light and dark, type-check clean, preview serves the new markup and all three icon files load.

- [x] Swap the Regular Note reading nib and edit glyphs for the supplied pen-tool and compose artwork, masked to the reader ink color so light and dark both tint correctly. Both glyphs rendered and checked in light and dark; the running preview serves the new markup and both icon files load.

- [x] Attach Sketch to its originating Regular Note, remove details form, save/back returns to that note, and shrink reading controls by 5%. 27 focused tests pass; preview build OK.
- [ ] Verify attached Sketch save/reopen in a signed-in preview; blocked because the project has no auth users.

- [x] Remove retired note creation choices and automatic sketch recognition; open Regular Notes directly in reading mode, enable double-tap editing, route nib to a separate Sketch and reduce bottom icons by 3%. Saved legacy notes remain intact; templates create supported types. 22 focused tests pass; changed-file syntax checks pass. Public preview has no runtime errors; authenticated editor visual checks remain unavailable.

- [x] Match only Notes card typography, compact strip sizing, spacing and ink to the supplied Inter reference; navigation and surrounding controls unchanged. Verified a real locally created note after save/reload on desktop and phone; Inter 14px/600 title, dark preview/time ink and 50px strip height. Eight existing preview/grouping tests pass; build OK.

- [x] Add 240 paired daily-life/work note placeholders and rotate each opening without immediate repeats; bodies stay within two sentences. Ten focused tests pass; browser verified changed pairs, empty values, and saved user content read-back. Existing note layouts unchanged.

- [x] Match Calendar task card size, spacing, rings, width, and stack corners to Inbox through shared styles; date controls and task actions unchanged. 44 focused tests pass; build OK. Signed-in visual verification remains blocked by no auth users in preview.

- [x] Widen task cards, straighten every edge except first top corners, shorten Inbox header, default to Flat; replace examples and rotate on open/send; save scheduling tokens as metadata rather than titles. All 42 focused tests pass.
- [x] Make the rotating example an "e.g." hint in larger medium-weight visible text, give a too-long example its own second composer line, push task cards down 3%, and remove the scan and AI buttons from the input sheet. 28 focused tests pass; build OK.
- [ ] Visually verify Inbox and composer submission with a signed-in account; preview has no auth users and currently shows the public landing page.

- [x] Restore Notes body previews; restyle task titles/rings/cards and Inbox header; remove dashboard search; stop automatically creating task sections. Verified saved task reload, 16px title, tinted blue Low ring, #f6f3ee background, empty section list and complete Notes preview; 16 focused tests pass.

- [x] Remove Inbox/Mustafa folder chips and the header folder icon, paint the strip between task cards with the page background instead of white, and tighten the card gap. Verified on desktop (3 cards, 6px gap, gap pixel #f6f3ee, card white) and phone (2 cards, same gap and colours, header "Inbox" with no icon, no pills).

- [x] Whiten Notes group outer borders, reduce all strips by 9%, show only complete short previews, fix Task Detail dark surfaces and unify startup/system theme.
- [ ] Verify Task Detail and existing Notes visually with a signed-in account; requesting user's preview session unavailable.

- [x] Match Notes and Calendar lower-page backgrounds in light/Obsidian, sync active notes and deletion across both, add Calendar row dividers, vary short previews without ellipses, and follow phone dark mode with Obsidian.

- [x] Make Obsidian the free default dark palette and correct dark surfaces on task, notes, settings, habits, and matrix screens.
- [x] Fix Notes bottom icon sizing and fit approximately one more six-letter word per line.
- [x] Rotate native Focus fullscreen horizontally and stop ambient audio on Stop or exit.

- [x] Restore separate left checklist/pen and right edit controls, enlarge their icons, and make legacy note titles and checklist text consistent in reading mode.

- [x] Compact and lower Notes reading capsules, enlarge their icons and slightly enlarge checklist text; add backend-verified private Pro link redemption for signed-in users and guests without a login screen.

- [x] Match reference checklist alignment, circle/text density and bottom icon size; fix completion toggles in reading and editing modes.

- [x] Open every rich-text note in reading mode; add the reference bottom checklist/edit controls, editable checklist titles, red checked circles without strike-through, and restore the existing toolbar on edit.

- [x] Brighten the glass capsules with a faint shadow; compact the Notes editor header, move undo beside share/options, remove redo and the metadata row, and raise title/body.

- [x] Match the Notes editor header to the circular back/undo controls and borderless share/options capsule in the reference; make dashboard capsules smaller and remove their outlines.

- [x] Match the screenshot's native sans-serif type in the Notes editor without rewriting saved notes; use black glass-capsule icons in light mode and white in dark mode.

- [x] Put Notes and To-Do dashboard navigation and horizontal options dots in a matching right-aligned frosted glass capsule.

- [x] Match Notes section headings to the Flowist header typeface and sentence case; enlarge only note preview text within fixed-height strips and remove note-type icons.

- [x] Compact grouped Notes rows and headings, show a one-line content preview beside the date, tighten card typography, and preserve timestamps when a note is only opened.

- [x] Restyle all Notes cards as quiet white, rounded date-grouped rows with date and optional tags; use the reference's geometric font in cards and note content without changing surrounding controls.

- [x] Separate the To-Do Inbox chip from the search bar visibly and add the feature tutorial to Settings.

- [x] Remove the Notes selection-format strip and dashboard theme/help icons; tighten header and Inbox spacing, shrink the add glyph, and animate task entry.

- [x] Replace Notes, notebook, and task add bars with right-aligned red rounded-square buttons; relocate folder menus to the header, remove Folders labels, and tighten safe-area-aware top spacing.

- [x] Audit notification and launcher references; replace cached legacy web notification images with versioned white-background logo and monochrome badge.
- [x] Refresh Android notification resources and show the current white-background Flowist logo on reminder, focus, and alarm cards without changing launcher artwork.
- [x] Add a securely signed Codemagic AAB workflow with automatic increasing Android version codes.
- [x] Reduce the Android launcher mark further, move it to a fresh 2028 resource, and clean native builds to exclude stale icons.
- [x] Shrink the Android launcher mark again and use a fresh opaque-white resource name to defeat stale green icon caching.
- [x] Force Android push/reminder cards to refresh from the corrected white-background launcher icon and a fresh monochrome notification resource.
- [x] Make the Android launcher logo smaller again while keeping its white background and mask-safe fit.
- [x] Replace Android launcher green grid with white and use the original opaque logo at a smaller mask-safe fit.

- [x] Replace iOS App Store and Android launcher icons with the supplied white-background Flowist logo; keep native icon backgrounds opaque.
- [x] Enlarge the visible logo to a balanced fit inside the iOS and Android app icons without clipping it.
- [x] Smooth Home and Progress tab switches by removing duplicate chart work and rendering Timeline rows incrementally without changing task actions.
- [x] Make To-Do bottom navigation use Notes-style immediate pointer-down navigation, retaining keyboard activation and Profile origin.
- [x] Keep Progress statistics warm and live across tab switches while deferring secondary work to prevent scroll stalls.
- [x] Remove Progress's blocking loading screen and delay below-fold heavy cards until after the tab switch paints.
- [x] Keep iPhone alarms at Apple's maximum permitted behavior: Time Sensitive lock-screen alerts plus a looping full-screen card after opening.
- [x] Make To-Do Home → Progress → Profile navigation respond on one tap without blinking.
- [x] Show the Flowist logo instead of Android's generic info icon for all local reminders, push notifications, focus alerts, and alarm notifications.
- [x] Update iOS notification permission handling and add a Permissions screen for reminder/alarm status and device settings.
- [x] Address App Store review 3.1.2(c): make the actual recurring billed total dominant throughout the iOS purchase flow, with trial terms secondary and no unverified prices.
- [x] Complete Flowist red rebrand, logo replacement, and native splash refresh
- [x] Apply the latest Flowist logo to Android, enlarge the splash logo, and update the crowned paywall artwork
- [x] Make Timeline Board free and default, with a persistent light-red selected bottom tab
- [x] Refine active bottom-navigation icon fills and make the selected pill glide without bounce
- [x] Keep bottom navigation above Android gesture and three-button system controls using device-reported insets
- [x] Add device-local Android exact alarms with lock-screen alarm, ringtone, vibration, snooze, and reboot restoration
- [x] Add iOS Time Sensitive alarms with native scheduling, priority details, and Snooze/Dismiss actions that survive app termination
- [x] Remove email/password sign-in (sheet deleted; Google + Apple buttons remain on profile/onboarding)
- [x] CRON_SECRET saved by user via secure form
- [x] Android full-screen alarm: light stacked-card UI, swipe-up to dismiss, 10-min snooze, Android 14+ full-screen permission check + settings prompt, notification fallback when denied
- [ ] Verify alarms on real Android/iOS devices; Apple Critical Alerts entitlement must be approved before Silent/DND bypass can be signed and enabled
- [ ] Verify full-screen alarm on a real Android device after `npx cap sync` (grant full-screen permission when prompted)
- [x] Match the web Test Alarm screen to the light stacked-card Android alarm design
- [x] Remove Wake-up Challenge from Settings and Android alarm while retaining Test Alarm
- [x] Show the reminder title prominently and its exact scheduled date/time beneath it in the same light card on web and Android
- [x] Keep existing notifications while showing Android full-screen alarms for task, note, habit, and countdown reminders; animate the swipe-up cue
- [x] Use one Android alarm Activity for both locked and unlocked screens, launched by AlarmManager rather than relying on a background broadcast to open it
- [x] Fix the first-open crash caused by subscription legal links rendering before the app's navigation is available
- [x] Play real looping alarm audio with a sound-cycle progress bar on web and Android alarm cards; silence on Stop or swipe, including native Test Alarm
- [x] Give task, note, habit, countdown, extra, and focus reminders an iPhone Time Sensitive alert with bundled sound and show the light alarm card with looping audio when the app is foregrounded or opened from the alert

## Alarm UI ideas + web alarm testing (2026-09-29)
- [x] Generate 10 alarm screen concept images (logo + task, light neutral theme)
- [x] Web Test Alarm shows the in-app overlay; lock-screen testing requires a rebuilt Android app

- [x] To-Do: start tasks higher, cut card gap to 2px, thicker rings, joined Todoist-style card stack (rounded only at top of first / bottom of last), #f1f4f9 background, oldest tasks on top, remove completion sound (vibration already off), random p1–p4 example tasks in add-task box.
- [ ] Notes preview empty for long notes — user's message cut off; waiting for the full description.

- [x] Preserve placed Notes images in reading mode; persisted photo matches editing at x90/y167 and 160×160.
- [x] Simplify Focus controls; running hides controls until screen tap; verified reveal and auto-hide.
- [x] Set To-do tabs to Home, Matrix, Progress, Calendar, Habits; move task settings into Notes settings. Six regression tests pass; task defaults sheet opens from Notes Settings.
- [x] Apply Home, Progress, Matrix, Calendar, Habits to existing saved navigation too; verified old-layout migration in browser.
- [x] Match horizontal Focus fullscreen on web, Android and iOS; browser verified running session and tap reveal; native bridge tests pass.
- [ ] Verify horizontal Focus rotation and hidden system bars on physical Android/iOS after syncing and rebuilding; devices unavailable here.

## Subscriptions, Countdown Pro, reading mode, note resume (2026-10-28)
- [x] Keep Pro access unless a fresh store read confirms it ended; retry store setup and paywall prices with a manual retry
- [x] Countdown is Pro-only and opens the paywall for free users
- [x] Reading mode shows headings, bold/italic/underline, lists, quotes and code like the editor
- [x] Reopen a note in the same editing state after the app is killed mid-typing (browser verified)
- [ ] Verify Pro access/price loading and test-subscription expiry on a rebuilt phone app; store unavailable here

- [x] Widget stale/deleted/old tasks: widget reads stored data
- [x] Auto-file unfiled tasks/notes into existing folder
- [x] 14 required theme colors + logos

## Alarm account refresh and square images (2026-12-18)
- [x] Re-set native task alarms after saved time/image changes and remove completed/deleted alarms; retain the reboot-restorable local registry.
- [x] Auto-crop alarm artwork to a square around visually prominent content; rounded corners on web and Android; preserve the original task image and Stop size.
- [ ] Verify alarm delivery/crop after lock and reboot on a rebuilt Android phone; no Android device available here.
- [ ] Receive new cloud edits while the app is fully closed: requires a native background delivery mechanism; current alarms use the last received account data.

## Progress: Flow Points (replaced the retention checklist)

- [x] Progress shows only Flow Points and Virtual Journey; the app-wide streak, week circles, all certificates, share/QR card, Completed Tasks chart, stat grid, month card, streak popups and streak reminders were removed at the user's request.
- [x] Flow Points: eight levels, daily (5) and weekly (25) goals with streaks, days off, vacation mode, celebrations, on/off, 7-day trend, Home header count. Checked at 360px with rule tests.
- [ ] Not checked on a real phone or in the seven other languages on screen.
