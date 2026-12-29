# Changelog

All dates are GMT+8. **Starting with V1.9.1, the repository keeps only two versioned HTML files: the current version + the previous version** (Q1: the 8 old snapshots formerly at the repository root, v1.5.2~v1.8.0, have been deleted, about 5 MB); a baseline snapshot is additionally kept locally under `archive/` for rollback and is not committed to the repository;
the per-version technical details and pitfall records live in the local development doc `PROCESS.md` (**contains working notes, not committed to the repository**);
development notes, per-round task/review checklists and one-off audit scripts are likewise **not committed** (the convention and its machine-enforceable gate are described in `scripts/repo_hygiene.mjs` and in the "Repository layout" section of the README).

The version is written in the footer (`CISTrack · Vx.y.z`), and the bottom bar of exported images carries the same version number.

> 🌐 [中文](CHANGELOG.md) | **English**

---

## [V2.0.0.819AF]（数字轨迹 2.0.0.711） — 2026-12-13 (L0 urgent-fix round)

> Implements the L0 layer (8 items) of the 2026-12-13 external read-only audit, after verifying each
> finding, with a **fault-injection acceptance on real CI**.

### 1. The upstream-unreachable retry/skip was dead code under `bash -e` (A1)
- GitHub `run:` defaults to `bash -e {0}`; the old loop died on exit 8 before any warning.
- Fix: explicit `set +e`; `workflow_dispatch` input `simulate=upstream_down` accepted **on real CI**
  (a local stub runs plain bash and "passes" dead code — the 12-11 lesson).
- With `UPSTREAM_DOWN=1`, six downstream steps are skipped; adversarial F4 treats a missing
  (gitignored) `data/refresh_report.json` as SKIP.

### 2. Output escaping + name sanitization at the source (E1)
- Verified: third-party strings were concatenated raw into `innerHTML`; `escHtml` only covered the
  embedded README.
- Fix: new `esc()` (5 chars) and `escUrl()` (protocol allow-list) across 10 sinks (satellite table,
  batch table, launch table linkHtml, info panel, search suggestions, constellation filter option,
  Constellation line, export info rows).
- Source: `mkdata` sanitizes sats (name/wn/en), launches, manufacturers and the constellation `org`
  against an injection blacklist; on hit it keeps the pre-injection normal name (never drops data).
- End-to-end injection test: 64 fields sanitized → zero residue in satdata/html, sample name correctly
  restored to "五院"; direct-injection into the bundle → `esc()` fully escapes, `javascript:` refused.

### 3. Smoke can no longer fake green (E5)
- Top-level `uncaughtException/unhandledRejection` hooks + a single `summarize()` used by both the
  normal path and abnormal termination; the stale-artifact gate now sets a `STALE` flag included in the
  exit-code decision. CI summary step explicitly reports "aborted" when the summary line is missing.

### 4. Other five
- **January false-red** (B2): month-node count lower bound 1 (in January there is only 1/1).
- **Two always-true assertions** (B3): bare regexes got `.test(appSrc)` — and pass.
- **`guard_lint` main-entry** (B6): an `isMain` guard; previously importing it from smoke would
  `process.exit(1)` on violations before the meta-guard could report.
- **`</script` abort + escaping** (B4/D1): code containing it aborts the build; satdata `<` is escaped to
  `<`; all four injections use function-form replace (no `$&` expansion).
- **Local wiki task** (C3, `update_wiki.bat`): push is unconditional with its own 3-retry loop ("no new
  data this round" no longer skips the push — commits stranded by an earlier failed push used to linger);
  a machine-readable `RESULT=ok|push_fail|fetch_fail|give_up` line is logged.

### 5. Acceptance
- Local: mkdata/build/release + smoke **1034/0/WARN 0**; hygiene/privacy/format/audit/omm/pools green;
  e2e×5 green. E1 injection tested twice (see above); guard_lint selftest 14/14, scan 0 violations.

## [V2.0.0.710] — 2026-11-30

> The version jumps to **.710** as requested. No product behaviour changed since 2.0.0.632;
> this release is about **pipeline robustness**: a third upstream naming shape, one false-red assertion,
> and turning "never encode upstream state into an expectation" from a rule of thumb into a **machine check**.

### 1. Third naming shape: `GUOWANG-30 OBJECT A` (22 Nov)
- Upstream used "hyphen + batch number" for the nine batch-30 satellites while our rule only accepted the
  space form, so those nine kept raw English names in the Chinese UI (three red runs).
- All three separators are now accepted (space / hyphen / lowercase); lowercase input is up-cased so names
  never come out as "互联网30组a星" or `A30a`.

### 2. False-red on the export chart's phase date (22 Nov)
- The assertion expected `phases.b` (the batch median) while the renderer draws `phases.m`
  (earliest/latest when the spread exceeds five days) — the median may sit on no line at all.
- It now expects the leftmost mark actually drawn, and prints every drawn label on failure.

### 3. Sweeping out "snapshot-style" guards (29 Nov)
- `nObj >= 5`, added on 22 Nov, asserted that five-plus OBJECT-form names *must exist*; after upstream
  renamed them the run went red nine times in a row.
- Six siblings fixed in one pass: `nObj>=5` removed, `nBat>=150` → ratio, `GEO===3` → invariant,
  hard-coded `XGQ02A`/`G01` → derived from the display name, `satdata<800KB` → 1.2MB (warn at 900KB),
  `onLayer>300` → floor of 200.
- The naming guard is now a **full scan** of all 560 satellites in both constellations.

### 4. Machine enforcement: `guard_lint` + meta-guard (29–30 Nov)
- New `scripts/guard_lint.mjs`: R1 absolute threshold on a data counter (including the reversed
  `5 <= nObj` form), R2 hard-coded name as expectation, R3 hard size cap; `--selftest` now has **14**
  fixtures (including relational-reversed and stale-waiver negatives).
- Wired into CI as step 11 (**after commit and mirror**, so a red lint never freezes data), into
  `smoke.mjs` as a meta-guard, and available as a CLI.
- Waivers must be on the **same line** (`// guard-ok: reason`); a previous-line waiver was observed to
  survive a rewritten expression and silently let a regression through.

### 5. Gitee updates together with GitHub (since 18 Nov)
- CI mirrors every data commit to Gitee and verifies both SHAs with `ls-remote`; tags are aligned too.
- **Release pages sync automatically** via `sync-gitee-release.yml`; same-version republication uses
  `force_assets=true`.
- 30 Nov addition: the `published` event fires **before assets finish uploading** (v2.0.0.710's first
  automatic sync received only the auto source archives), so the workflow now waits until the asset count
  has been stable for 20 seconds before downloading.

### 6. Known gaps
- The 2026-10-22 … 11-06 history hole was backfilled from Space-Track; earlier data is outside the shards.
- GitHub's scheduler in this repository runs 5.5–7.5 hours late; that is platform behaviour, not a failure.

### 9. Samples are chosen by reproducibility (4 Dec 2026, tests only)
- The two reds on 3–4 Dec came from `H10③b published-layer-missing → recompute`, returning null.
  The sample picked was **26091** (four satellites flat at 508 km, **0.0 km** total rise): the published
  layer recorded a "climb start" from a 0.2 km/day wobble, while the packaged shards are **weekly samples**
  that cannot reproduce it.
- The fallback was not broken; the test was validating a code path with a noise sample. It now tries every
  candidate (delete → recompute → restore) and uses the first one that yields a non-null phase, reporting
  how many were tried and which were unreproducible.
- Product-side observation (not changed, pending your call): 2 of the 5 "raising" batches
  (26091 / 26260) show ≈0 km of real rise, i.e. the `thr = max(0.2 km/day, q3*0.25)` floor is too sensitive
  for parked batches and draws spurious phase lines.
### 10. Two-tier gates: product assertions go red, data-shape assertions only warn (4 Dec 2026)
- Context: of the 44 red runs since 7 Nov, **most were "upstream data changed", not "product broke"**
  (hard-coded names, `nObj>=5`, batch 26091 being a 0 km noise sample…), yet each one sent a red email
  while the data kept updating normally.
- Split: `assert()` = product/rendering/structure/implementation → **red**; `assertData()` = assertions that
  need a specific upstream sample → **WARN only**, never sets the exit code.
- Nine assertions moved: constellation count floors, §6 naming consistency, "≥30 climbable batches",
  H10③b sample existence / star-pick / star-not-in-chart / fallback recompute / H10④ autoview,
  H11 export phase date. Implementation behaviour stays hard (draws from the published layer, `setLineDash([5,4])`).
- CI: an `always()` step writes FAIL/WARN into the job summary and, when WARN > 0, opens a `data-warn` Issue
  (or comments on the open one) — signal preserved, late-night emails gone.
### 11. Net-rise gate for climb marker lines: 10 km (4 Dec 2026)
- Context: 2 of the 5 "climbing" batches had ≈0 km of real rise (26091; 26260 early on), yet drew marker lines.
- **Data basis** (full `data/history`, measured 4 Dec):
  - parked satellites never exceed **1.1 km** of net change; the 12.6 km outlier was a **single bad point**
    (801.9 → 814.5 → 801.9 the next day);
  - the slowest real climb, 26260, is **21.5 km** (≈1.8 km/day); the others are 42 / 80 / 126 km.
  - Hence **10 km**: 9× above the noise floor and half of the slowest real climb — plus it is the *same*
    10 km boundary the four-state judge already uses ("30-day net rise < 10 km ⇒ in orbit").
- The rule uses **last − start**, not **max − start**: the latter would treat a one-point spike as a climb.
- Effect: "climbing" batches in `phases.b` go **5 → 4** (26091 correctly suppressed); 26260 / 26253 / 26243 /
  26230 remain; the 51 completed batch phases are unaffected.
- Implemented identically in `app.js` and `scripts/climb.mjs` (covered by the cross-end consistency test).
### 12. The mirror no longer force-drops commits; Gitee gets a single writer (7 Dec 2026)
- Incident: the 7 Dec run failed on **step 10 (mirror)**. Gitee held two wiki commits GitHub did not have
  (`a424e7f` / `1259949`); the old script **force-pushed unconditionally** and dropped them. The following
  `ls-remote` check then hit Gitee's `Connection reset by peer`, and `set -e` turned that into a red run.
- Both halves fixed:
  1. **Never delete someone else's commits**: on non-fast-forward, list `SRC..gitee/main` first. Non-empty →
     **refuse to force and fail with instructions**; only a pure "behind" state may be force-pushed.
  2. **Read-back no longer fails the run**: a push that exits 0 did happen; `ls-remote` is only the final
     confirmation, so a read failure degrades to `::warning::` and the next run re-aligns.
- **The real cause was "two writers"**: the local `origin` had GitHub + Gitee push URLs, so a half-failed
  local wiki push could leave Gitee ahead. The Gitee push URL is now **removed locally** — Gitee is written
  only by CI (data/tags) and the release workflow, so "Gitee has commits GitHub lacks" cannot recur.
- Note: the two dropped commits held an older wiki snapshot (00:08 vs 12:23), so no real data was lost;
  they still exist as dangling objects in the local clone.
### 13. A stale wiki snapshot no longer blocks data updates (7 Dec 2026)
- The 6 Dec run failed at **step 7 (adversarial test)**: `D4 checkedAt diff=55h` — the local wiki task had
  not pushed `wiki.json` for two days (Cloudflare blocks datacenter IPs, so **CI cannot self-heal**).
  That red skipped steps 8–10 and cost one TLE refresh cycle.
- The check is now split: **wrong format** (not `YYYY-MM-DD HH:mm`) is still a hard failure (code/artifact
  issue); **staleness** becomes a `WARN` with the hour delta and no exit-code impact. Same principle:
  assertions about the outside world must never gate the pipeline.
- Same two-tier idea as 4 Dec: `assertData()` in smoke, `warn()` in the adversarial suite.
### 14. A total upstream outage no longer goes red; a "48h stale" gate does (11 Dec 2026)
- The 11 Dec run failed at step 6: CelesTrak was **completely unreachable** from GitHub runners
  (all `status 0`, host circuit-breaker tripped), so `refresh.mjs` exited 8 on purpose
  ("never report success with zero data"). The guard is right, but code cannot fix this class of failure.
- Two layers now:
  1. On **exit 8** the refresh is retried in-run three times (90s/180s backoff); if still unreachable it
     emits `::warning::` and **skips this round's refresh and packaging** (data stays at the previous
     version, run stays green). Other exit codes (4 missing satcat / 3 bad lines / 9 …) still fail as before.
  2. New `scripts/check_freshness.mjs` reads the **newest epoch** in both TLE files and fails only when it
     is **older than 48 hours** — the state that genuinely needs a human.
- Net effect: a transient outage is green + warning; two days of staleness is red. No more 3 a.m. emails
  for upstream jitter, and no silent staleness either.

## [V2.0.0.632] — 2026-11-12

> Two fixes: upstream switched the satellite-name separator from a hyphen to a space
> (Chinese names leaked English), and — more importantly — **a display-level assertion can no longer freeze the data**.

### 1. Accept the space separator
- Since 2026-11-10 CelesTrak names the newest eight satellites `HULIANWANG DIGUI 233` (space, not hyphen).
  Our rule only matched `DIGUI-233`, so the Chinese name was not derived and the table showed raw English
  (the H19 assertion caught it; CI went red six times).
- `HULIANWANG[\s-]+DIGUI[\s-]+NNN` now accepts both separators (case-insensitive too).

### 2. “Endpoint value drawn once” check corrected
- In the two-constellation view both series may end on the same number (271/271); if one label is clipped,
  a single stroke is correct. The check is now `1 ≤ hits ≤ expect`; duplicate drawing is still caught per series.

### 3. Pipeline: data is committed before smoke
- New order: **build → adversarial → repo hygiene → commit & push → smoke**.
  A smoke failure still turns the run red and sends mail, but the data has already been pushed.
- Smoke output is captured to `smoke.log` and uploaded as an artifact on failure.

### 4. Section 0 “Satwiki info update” shows the timestamp only
- Removed the “N article cards (as of …) / card update failed” suffix (requested 2026-11-12);
  the row again shows just `checkedAt` (date + time, UTC+8). Card status stays in the build log.

### 5. Layer assignment is now per batch (median)
- Root cause: each satellite used to pick its own nearest layer. A batch climbing across the midpoint
  between two shells got split — 26213 (batch 25) measured 7×1150 + 2×1100, turning the
  “one batch, one layer” assertion red from 15 Nov onwards.
- The layer is now chosen once per (constellation, batch) from the **median** altitude and applied to
  the whole batch; each satellite's `dist` still uses its own altitude.
- A source-level guard pins this implementation so it cannot silently regress to per-satellite nearest-layer.

### 6. Gitee now updates with the same commit as GitHub
- Previously CI pushed GitHub only; Gitee received just the local wiki task's pushes, so it fell two
  data batches behind — **silently** (the live site is served from GitHub Pages, which looked fine).
- CI now mirrors to Gitee right after pushing GitHub (secret `GITEE_TOKEN`) and verifies both SHAs with
  `ls-remote`, failing the run on mismatch. The mirror source is `origin/main`, not local HEAD, so a new
  commit on GitHub can never be rolled back on Gitee.
- On divergence it force-pushes (GitHub is authoritative) and prints any Gitee-only commits first.
- **Release pages sync too** (added 2026-11-18): publishing a GitHub Release triggers `sync-gitee-release.yml`,
  which creates/updates the same release on Gitee (title + body + assets), skips assets that already exist
  (idempotent) and fails the run if anything is missing.

### 7. Third naming-shape incident: `GUOWANG-30 OBJECT A` (same version, 2026-11-22)
- Upstream named the nine batch-30 satellites with a **hyphen plus batch number**: `GUOWANG-30 OBJECT A`
  (the other 232 still use `HULIANWANG DIGUI-NNN`). Our rule only accepted the space form, so those nine
  kept their raw English name in the Chinese UI and the H19 guard failed three runs in a row.
- All three SatNet shapes are now accepted (space / hyphen / lowercase):
  `GUOWANG[\s-]+N[\s-]+OBJECT[\s-]+X`.
- **The guard is now a full scan**: instead of sampling visible table rows it compares
  "display name == raw TLE name" for **all 560 satellites of both constellations**, reporting the COSPAR
  and name of any leak, so a future separator/word-order change cannot slip through unnoticed.
- Also fixed a **false red**: the export-chart phase-date assertion used `phases.b` (the median
  representative) as the expected value, while since R13 the renderer draws `phases.m` (earliest/latest
  when the spread exceeds 5 days). Batch 26120 starts on 06-28 / 07-28 / 08-06; the median 07-28 is not
  on any drawn line, so the check flapped. It now expects the leftmost mark that is actually rendered.


### 8. Sweeping out “snapshot-style” guards (2026-11-29, tests only — product unchanged)
- Trigger: upstream renamed the nine batch-30 satellites from `GUOWANG-30 OBJECT A` to
  `HULIANWANG DIGUI-NNN`, while the `nObj >= 5` rule added on 11-22 asserted that those five-plus
  OBJECT-form names *must exist* — i.e. it asserted the current upstream shape. Nine red runs followed
  (25 Nov 13:48Z → 29 Nov 12:53Z); data was committed and mirrored normally the whole time.
- All sibling instances removed in one pass:
  - `nObj >= 5` → deleted (presence-conditional check instead); the hyphen form is now covered by a
    **synthetic** case;
  - `nBat >= 150` (absolute) → **ratio** (≥ 50% named by batch);
  - `GEO === 3` → **unchanged across refresh and ≥ 1** (the real invariant);
  - hard-coded `XGQ02A` / `G01` → **derived from the display name**;
  - `satdata < 800KB` (already 659KB) → hard limit 1.2MB, warn at 900KB;
  - `onLayer > 300` → floor of 200.
- Added a **guard-authoring rule** at the top of `smoke.mjs`: any assertion touching upstream data must
  be “presence-conditional / expectation derived from data / invariant”, with parsing ability tested by
  synthetic cases.
- Enforced by a machine instead of by memory:
  - new `scripts/guard_lint.mjs` flags R1 "absolute threshold on a data counter", R2 "hard-coded name as
    expectation", R3 "hard size cap", with a `--selftest` (12 fixtures taken from the historical incidents
    and their variants, including **negative** cases);
  - wired into CI **after the commit and the Gitee mirror**, so a red lint run never freezes data;
  - `smoke.mjs` gained a meta-guard that lints itself first (must be 0 findings), so local runs catch it too;
  - waivers must sit on the **same line** (`// guard-ok: reason`) — a previous-line waiver was observed to
    survive a rewritten expression and silently let a regression through.

## [V2.0.0.631] — 2026-11-07

> This release fixes **the update pipeline itself**: the scheduled job had failed 30 times in a row
> since 23 Oct, leaving the data 15 days stale. The cause was not fetching — it was a handful of
> assertions that hard-coded *what upstream looked like at release time*. One upstream rename stopped
> the pipeline before the commit step.

### 1. Upstream rename (all SatNet satellites)
- Since 2026-10-24 CelesTrak names them `HULIANWANG DIGUI-214` instead of `GUOWANG 27 OBJECT A`
  (NNN is a catalogue sequence, no batch letter); 231 of 235 records were already renamed.
- Handling: since the batch is known, names follow the same scheme as every other batch —
  `互联网低轨27组A星` / short `A27A`, built from the ledger group number plus the COSPAR letter
  (`objForm()` gained a COSPAR branch). Only satellites without a ledger row fall back to the catalogue number.

### 2. Six guards rewritten as rule assertions
- The three §6 assertions (100973 must be `GUOWANG 27 OBJECT A` / `A27A` / `互联网低轨27组A星`) are merged
  into one form-based check covering **both** naming shapes, requiring ≥200 satellites.
- H18③ no longer hard-codes `A27A…A27J`; it now requires the labels to be the selected batch's own short names.
- O-1③ no longer requires `thin > 0` (a transient data state); it checks that the four counters are subsets of `moving`.
- A7 now verifies that `od` has a matching “entered the shell” history point, instead of requiring the
  satellite to still be on the shell today.

### 3. Data-chain gaps
- `autoFillLedger` now falls back to the **article table** (`wiki_tables.json`) when the launch-record guide page lags —
  that is why 2026-243 (低轨28组) had no ledger row at all.
- Satellites without history no longer get a hard-coded `wk = 400 km`; the altitude is derived from the TLE mean motion
  (2026-243 measured 400 → 1052 km).
- The Qianfan stats line “截至2026.11.3” now has an English form (`as of 2026-11-03`), and the generator was fixed.

### 4. Known gap
- The history store has a **16-day hole (2026-10-22 … 11-06)**: all 30 failed runs discarded their commits.
  Backfilling needs Space-Track credentials (`fetch_history.mjs --net`); without them the store resumes from today
  and the orbit-change curves will draw a straight segment across the gap (the judge treats it as insufficient data).

## [V2.0.0.630 · hotfix] — 2026-10-22 (re-released under the same version)

> Five defects reported from real use. All are regressions or decisions that were never actually implemented;
> no new features. Per the user's request the **same version number 2.0.0.630 is re-published**, overwriting the old build.

### 1. Info window sat below the canvas buttons (regression)
- In fullscreen, `.view-ctl` (zoom in / out / reset / fullscreen) had `z-index: 52` while the info window had **30**
  (48 while dragging) — the four buttons were painted on top of it.
- New ladder: canvas controls 35 (fullscreen 44) < zoom box 40 < **info window 45 / dragging 48** < top bar 50 <
  clock pill 70 < chapter pill 75. Back to the original rule: the info window floats above everything **except**
  the top bar, the time pill and the chapter pill.

### 2. Info window width was never actually reduced (R4 was only half done)
- The previous build hard-coded `376px` (estimated from "longest label + longest value"), so every row was
  label-left / value-right with a large empty gap; on phones `100vw − 20px` took over and it filled the screen.
- Now implemented as R4 specified: **fixed 13px font** (same on both ends, `clamp` removed) plus `siFitWidth()`
  measuring each row (width = max of label + gap + value), cached per chapter group (**01/02/03, 04, 05**).
- Measured: the same satellite's window went from 376px to **285px**; the hover window reuses the A window's width.

### 3. Orbit-change chart: a wide blank area on the left with phase lines drawn in it
- Two causes: **① the x-axis left edge used the launch date**, while opening the file locally (`file://` cannot
  fetch the `history/` shards) leaves only the built-in fallback (previously the last 60 days) → weeks of blank space;
  **② the dashed phase lines come from `phases` computed at build time over the full history**, so they landed in that blank area.
- Fix: ① the left edge **uses the first data point** (launch date only when within 3 days);
  ② the two places that stretched the left edge for phase lines are gone (`climbAutoView` / `clampClimbView`);
  ③ the fallback window went from **60 days / 2-day step to 180 days / 3-day step** (satdata 0.44 → 0.68 MB).
- Phase lines outside the viewport are dropped by `xOf()` — neither drawn nor allowed to widen the view.

### 4. A bold note that curve colours are not status colours
- Curve colours come from a golden-angle palette per batch, purely to tell lines apart; the legend below uses the
  four status colours — easy to misread when both appear together.
- Inserted between "…counted as in orbit once it is stable on its own orbit." and "Unofficial project…":
  **Note: the colours of the orbit-change curves in this image are used only to tell them apart — they do not
  indicate the in-orbit status of the satellites they belong to.** (bold)
- The single source `ST_NOTE` gained a third `bold` flag: `<b>` on the page, 700 weight in the exported image.

### 7. Orbit-change judge: stop splitting one batch into "in orbit" and "raising" (2026-10-23)
- All 9 satellites of 2026-221 sit at 1155.7 km, yet 4 were "in orbit" and 5 "raising · coasting".
- Cause: the 7-day rise took the last point at or before T-7d without checking its age
  (a 12-day gap made "7 days" really 16 days / 36 km); there was also no "already flat" shortcut.
- Fix: interpolate between bracketing points and reject spans > 10 days; treat "flat for the last two
  samples and within 10 km of the layer" as arrived; fall back to the 2-day rate when the rise is unknown;
  add a batch-consensus pass.
- Result: 9/9 in orbit for that batch; site-wide "raising" 72 -> 67.

### 6. Wording cleanup in the docs and the footer (2026-10-23)
- README (zh/en) and the in-page "README" modal were cleaned in one pass: Japanese corner brackets in Chinese
  prose are now Chinese double quotes; the English page no longer keeps Japanese brackets.
- The acknowledgement line and the "first stable release" wording now consistently say **2.0.0.630**
  (a stale 1.9.9.630 reference was left behind).
- The footer link "Bilibili" now reads "**Bilibili column**" (same colour and underline) and points at the new post.

### 5. The loading page's SKIP button did not skip immediately
- It only called `endLoadKey('d_skipped')`, which schedules `hideMask` after 420ms and `display:none` after another
  500ms transition — the ring kept spinning.
- Now: abort the in-flight requests → set the text → **hide the mask synchronously** (next frame `display:none`) → scroll to top.
  Data stays on the built-in snapshot (epoch and update time shown are the packaged ones — no false "live" claim).
- Added a `touchend` fallback for mobile browsers that swallow `click` on long press.

## [V2.0.0.630] — 2026-10-22

> The first **2.x** release. The major bump is not about new features — it is because the
> **interpretation itself changed**: "in-orbit status" went from a coarse two-or-three buckets
> (in orbit / raising / re-entered) to **four states** (in orbit · normal / in orbit · possibly
> anomalous / raising · burning|coasting / re-entered), and **the old and new results are not
> equivalent**. Per semantic versioning that warrants a major bump rather than another 1.9.x patch.

### 1. In-orbit status: from three states to four (the main theme)

- **"In orbit" was split apart**: the old scheme lumped satellites *holding their intended working
  orbit* together with those *parked long-term in the wrong place*, so an anomalous satellite looked
  normal. Now:
  | Tag | Meaning |
  |---|---|
  | In orbit · normal | Holding (or essentially holding) the intended working orbit |
  | In orbit · possibly anomalous | Parked long-term on a **non-intended** orbit while others from the same launch have arrived |
  | Raising · burning / coasting | Still climbing (measurable thrust / creeping near the layer) |
  | Re-entered | Left orbit, with a decay date |
- **The working "layers" are computed, not configured**: only stable satellites seed them
  (2-day rate ≤0.5 km/day, 30-day net rise <10 km), then clustering within an inclination band (0.5°)
  by altitude (break when the gap exceeds 30 km, at least 8 members, altitude σ ≤8 km); the layer
  altitude is the **modal 10-km bucket**. Measured: CSCN 4 layers (1150/50°×117, 1170/86.5°×61,
  1100/50°×11, 510/55°×9), Qianfan 1 layer (1070/89°×197).
- **"Possibly anomalous" requires all three conditions at once** (the strictest rule set):
  (1) drift ≤5 km across 60 days; (2) more than 100 km from every working layer of its constellation;
  (3) other satellites from the same launch have already arrived. **Fail any one and it is filed as
  "normal"** — the label implies a fault, so a false positive wrongly accuses a healthy satellite
  while a false negative only withholds a hint.
- Both the page and the exported images gained an **explanatory note below the chart**
  (Orbits Change / Satellite Table), restating that this is **a rough estimate inferred from public
  TLEs and does not represent the satellites' actual status**.
- The README gains a full section in both languages covering the mechanism, rule order, thresholds
  and **known limitations**.

### 2. Four real defects fixed this round (each made the page quietly show something wrong)

1. **`lsqRateDay` returned `null` when the denominator degenerated**: when the last few altitudes are
   exactly constant, the sum of squared deviations of the time axis is 0, and the old code treated
   that as "cannot compute" and dropped the rate. The correct meaning is **constant altitude ⇒ rate
   is 0** (a definite conclusion). Victim: `26153L` (last five semi-major axes all exactly 12250,
   i.e. constant 847 km for 46 days) — all 17 siblings had a rate, only it did not. After the fix all
   75 raising satellites carry a rate.
2. **Re-entered satellites were given fabricated orbital data**: the old code excluded them from the
   rule inputs, so they fell into the "insufficient data" fallback and received fake
   `raising + 510 km` values — and 510 km happens to be one CSCN layer altitude, so a relaxed rule
   would have mixed them into that layer's membership. Victim: `25067A`. Re-entered objects are now
   handled before the fallback: `orb=-1` plus a decay date, excluded from the two-way statistics.
3. **`la` / `abn` were missing from the field whitelists** (third time for this same trap): losing
   `la` made layer assignment fall back to comparing actual altitude for **exact equality**, silently
   shrinking layer membership; losing `abn` meant the info panel could never show the off-layer distance.
4. **`en` (wiki English name) was missing from `build()`'s whitelist** (fourth time, caught this round):
   in English mode a satellite with a wiki entry displayed `WHJSW-01` where the authoritative name is
   `Hulianwang Jishu Shiyan 1`. All 30 `en` values were in the data and the unpack table carried the
   field too — only the satellite-object assembly failed to copy it, meaning the decision "use the
   wiki as the source of English names" **had never actually taken effect**.

### 3. Data pipeline: one silent data loss and one CI blocker

- **`launchCounts` losing a whole batch (silently)**: `mkdata.mjs`'s comment promised "fall back to
  the TLE count when satcat has no row", but **that fallback was never implemented** — whenever
  `satcat.csv` is stale and missing a batch, that batch's "satellites launched" figure vanishes
  entirely while the artefact still looks fine (all satellites present, just one ledger row missing).
  Victim: `26230` (LEO Group 27 — 9 satellites fully present in the TLE, ledger row entirely absent).
  The fallback is implemented now and **must leave a trace** (`_fallbackTle: 1` plus a log line)
  rather than silently guessing.
- **CI outage (blocking the entire TLE update)**: five "release body archived" assertions in
  `smoke.mjs` read `junk/release_body_*.md` directly, but `junk/` is `.gitignore`d and **never enters
  the repo** — so a fresh CI checkout can never have that file → all five fail → smoke exits 1 →
  the workflow stops at the smoke step → **the later "commit and push only if changed" step never
  runs**, and that round's TLE was never pushed. Now it validates strictly only when the file exists
  and otherwise prints an explicit `SKIP` with the reason. A `SKIP` counter is reported separately as
  well: **"skipped" must stay visibly distinct from "passed"**, otherwise a summary reading
  `PASS: 1012 / FAIL: 0` implies everything was verified when it was not — another silent failure.

### 4. The guard itself was fixed: criteria must not be hand-written

The three-field-whitelist guard used a **hard-coded list**
`['st','orb','wk','la','od','rr','abn']` as its own criterion — so the list itself went stale: `en`
was not in it, which is why the fourth occurrence of the trap **passed the guard**. It now derives the
full business-field set **from `satdata.json`** (11 fields measured) and checks all three places, so
the list is no longer hand-maintained and can no longer go green merely because it is out of date.

### 5. Other

- Added `npm run refresh:force` / `npm run all:force` (force re-download of `satcat.csv`, then the
  full rebuild).
- The explanatory note is **not shown in fullscreen** (per the user's explicit instruction: fullscreen
  is a fixed-height "canvas only" layout, and inserting the note would squeeze the canvas).
- Verification: all 1017 `smoke` assertions pass; all 66 adversarial tests pass; all three offline
  e2e suites pass; plus a new 8-stage end-to-end audit script (new satellite → recognition →
  extraction → ledger → tagging → packing → whitelists → rendering).
- Measured four-state distribution: in orbit · normal 422 / possibly anomalous 17 / raising 75 /
  re-entered 1; missing `launchCounts` batches: **0**.

### 6. Fixing the satcat data path at the root: committing a slim subset (Plan A)

**The problem**: the full `data/satcat.csv` is 6.4 MB / 70k rows and is excluded by `.gitignore` for its
size, yet it backs four things (per-launch payload counts, re-entry markers, search pools, pending-batch
summaries). That created a deadlock: **a network-restricted environment cannot fetch it, and the CI can
fetch it but cannot get it back into the repo** — one end is a network problem, the other a size problem.

**The fix**: the CI now exports a subset of just this project's batches to `data/satcat_slim.csv` and
commits it.

| | Full | Subset |
|---|---|---|
| Size | 6.4 MB | **~110 KB** |
| Rows | 70953 | **1275** |
| Committed | no | **yes** |
| Header / column order | — | **identical to the full file** |

- **No downstream changes**: because the format is identical, `pendingSummary` / `REENTRY` /
  `goneCountsOf` / `searchPools` need no edits at all — only the "which file to read" choice changed,
  centralised in the new `scripts/satcat_src.mjs`.
- **Whole batches are kept**: the subset deliberately keeps rideshare payloads and R/Bs
  (measured: PAY 495 / R-B 44 / DEB 707), because the "N = how many payloads that launch carried"
  needs them; keeping only our own constellation's rows would under-count `M/N`.
- **Freshness comes from meta, never mtime**: `git checkout` rewrites mtime to the checkout time, so
  using mtime would treat a three-month-old subset as brand new ⇒ a new `satcat_slim.meta.json`
  records `exported`.
- **Three export gates**: must come from the full file + the full file must be genuinely fresh (≤2 days)
  + the header must validate. When restricted networking leaves the full file days old, the export is
  **refused** — stamping stale data with today's date would be worse than not exporting.
- **Shrinking is a failure**: if the subset loses a batch compared with last time, the run exits with
  code 9 (a batch silently dropping out is exactly the defect this mechanism exists to prevent).
- **Measured equivalence**: building from the subset only and building from the full file only produce a
  **byte-identical `satdata.json`** (apart from the `generated` timestamp).

⚠️ **A limitation you must know**: the subset is filtered by existing batch prefixes, so it **can never
discover a new launch batch**. New batches still require one `refresh.mjs` run in an environment that can
reach CelesTrak — which the CI does daily.

### 7. Other cleanups and corrections

- **R16 short-name leakage (2 places)**: the export bar's satellite line and the first column of the
  orbit-change export mistakenly used the canvas short name `nameOf()`, so the same satellite appeared as
  "WHJSW-03" (the Chinese name 卫星互联网技术试验卫星03) in the table but `S03` in the exported image; and within one orbit-change
  image column 1 read `CX26` while column 3 carried the full batch name. Both now use `fullNameOf()`,
  matching the table character for character. (User's 10381st message: short names are **for the
  orbit-change right-hand labels only**; 10805th: canvas dot labels stay abbreviated.)
- **Removed the dead function `cnName()`**: zero call sites, and its comment claimed it was "the same
  localisation helper the table uses" (the table actually uses `fullNameOf()`) — that false comment had
  already sent one investigation down the wrong path.
- **R-2 evaluated and declined**: merging the two duplicated `.st-rate` colour rule groups with `:is()`
  looked tidy, but measurement showed specificity moving from `(0,4,0)` to `(1,6,0)`, which would let the
  rate colour override the whole-row status colour ⇒ **the visuals would change**, so the duplication stays,
  with the reason recorded inline.

### 8. Follow-up polish (same version, no version bump)

**Batch names no longer invent sequence numbers**: the hand-maintained ledger named 12 CSCN test
batches "试验星01组…试验星12"; batch 26158 is actually "卫星互联网技术试验卫星（CX-26卫星）" but was
hard-coded as "试验星12". Batch names now come **from the wiki table** (the ledger is only a
fallback), and compression applies only to "低轨/极轨/高轨 + number + 组|星" — test satellites keep
the wiki wording verbatim.

**Wiki table scraping now records sections**: the scraper only ever looked at `<table>` and never at
headings, so "does this row belong to the test-satellite table or the constellation table?" was
**never captured**, leaving downstream code to guess by name (and guessing wrong caused the incident
above). It now walks headings and tables in document order, stores `sec` per row, and derives
`secs` / `bySec` from row-level detail. Measured: CSCN 12 test / 30 operational; Qianfan 4 test /
16 constellation. 2026-211 can now tell "test = EUHT technology test satellite" from
"constellation = Qianfan Polar Group 26 (8 satellites)".

**Multi-payload batches join with `+`**: `极轨26组+EUHT技术试验卫星` (2026-211) plus the KL-α/β A+B
pairs — 3 batches. English mode translates each `+` segment separately (otherwise the whole string
leaks Chinese); multi-payload batches are no longer misread as "single-satellite launch −"; rideshare
payloads are filtered by section (26128 carries only "千帆DTC 01星", not China Mobile).

**The two network-progress metrics are now genuinely different**: "launches" and "in orbit" used to be
mathematically identical (`orbit` used `sats.length` including re-entered objects, `launch` used
`count` which also included them), so the curves overlapped batch for batch. Now
`launch` = cumulative launches (never decreases on re-entry) and `orbit` = cumulative − re-entered +
pending cataloguing. Measured: CSCN 253/252, Qianfan 262/262.

**New build-time self-check** (`satdata.selfCheck`): every build now computes two quantifiable
suspicions — "raising but >60 km from its own parked altitude" and "enough data yet raising with
≈0 rate" — and records them in `warnings[]` for smoke to assert on. The two "insufficient data"
conservative fallbacks (too few history points / span under 60 days) are counted separately and
**excluded from the contradiction counts**, otherwise the check would report its own design as a bug.
Its first run flagged 7 objects (5 from batch 26153, plus 26155C and 26128A): they climbed, then
stopped, but drifted more than 5 km over 90 days, so they fail the existing `parked` rule and stay
labelled "raising". That is a rule-boundary question, recorded for a decision rather than changed
unilaterally.

Verification: smoke 1030/0, visual 132/0 (incl. the 52-case matrix), adversarial 66/0, other gates green.

### 9. Inflection markers switch to "1 or 2 lines" + network-progress wording

**The orbit-change chart's vertical dashed lines are now drawn per inflection point** instead of a fixed
pair. For each point (start of raising, end of raising) the batch's earliest and latest times are taken:
a span of **≤5 days** yields 1 line (at the median), **>5 days** yields 2 lines, with no cap on the count.
Measured across 51 batches, **34 starts and 28 ends** span more than 5 days (up to 253), so this is the
normal case, not an edge case.

A screenshot caught a problem immediately: batch 23212 (start spanning 67 days, end spanning 112) packs
four lines into a few dozen pixels, and the four dates collapsed into an unreadable black smudge
("24/01/24/04/01/06"). Date labels now use **greedy placement: if it does not fit, the line is still drawn
but the date is skipped** — the line is the marker; losing a date is better than overlapping text.

**Network-progress wording and layout**: "发射量（累计）" → "发射量", "在轨数量" → "在轨量",
"新增卫星" → "星座变化" (the block expresses both additions and re-entries, so calling it "new satellites"
was misleading); each addition is prefixed with "＋" to match the user's `+低轨26组×8 +EUHT试验星`.
Also fixed a bug the user called out: the `.net-add` row used `flex-start`, so its content hugged the label
instead of right-aligning with the three rows above it. The body now fills the remaining width and
right-aligns, with the label vertically centred (measured: right-edge gap 0px, label-centre offset 0px).

**The "include test satellites" toggle is on hold**: items Q24/Q25 in the plan are both marked
"must be decided" and they conflict — whether 2026-211 contributes +8 (the constellation table says
"8 satellites") or +0 (the user's words: "after removing, there is no Polar Group 26"), and whether test
classification is per-satellite by COSPAR suffix or per-launch. Either choice changes whether 1 or 9
satellites are deducted. This project already had to redo "试验星12" because a sequence was invented by
guesswork, so the decision is left to the user rather than assumed.

### 10. A "include test satellites" toggle for network progress

Implemented per Q14/Q24/Q25: it **only affects the points on this chart** (the launch-history table and
the satellite table are untouched).

- On by default; profiles saved before this change also read as "on" (otherwise existing users would see
  their chart silently shrink after upgrading)
- When off: batches that consist entirely of test satellites (the 12 CSCN test batches, Qianfan KL/DTC)
  do not participate; **mixed batches lose only their test satellites** — 2026-211 counts **+8**
  (the constellation table says "8 satellites"), not zero
- The time axis then starts at the **first constellation satellite launch** (measured: CSCN moves from
  23/10/26 to 24/02/29)
- Measured CSCN total **251 → 224** (27 deducted; the failed batch `25F05` was never counted, hence not 28)
- Classification uses **only the wiki section tables** (Q21) and is **per-satellite by COSPAR suffix** (Q25-a)

Also fixed a defect hiding in the cache: `NET` was only invalidated by `mode`, so toggling the switch
left the chart unchanged — the button went grey but the curve did not move. Adding `incTest` to the
cache key made it work ("a cache key missing a field = silently showing stale data").

### 11. Orbit-change detection: position first, and test satellites are no longer assumed to be awaiting a burn

Two decisions drove this change:

> "Properly distinguish satellites **holding on a long temporary orbit while waiting for the next burn**
> from those **actually settled on their new working orbit**."
> "Many satellites — test satellites in particular — simply do not sit on the orbit a constellation
> satellite normally uses (Qianfan DTC-01 for instance); they must not all be filed as awaiting a burn."

**① Rule order is now "position first" (A).** Previously any 2-day rate above 0.5 km/day was tagged
"burning", which produced two measured misreads:

- **26091D** was already sitting on the 510 km working layer and had not climbed for 7 days; its 2-day
  rate of 0.73 marginally exceeded the threshold, so it was reported as "raising · burning" while
  A/B/C from the same launch were "in orbit".
- **26155A/D/G/L** were parked on the 1070 km target layer (2-day rate ≈0, 7-day rise ≈0) but show a
  90-day drift of 188–219 km (that stretch was the climb) — a long-window rate would have wrongly
  reported them as still raising.

Now: **already on a working layer (±30 km) with a 7-day rise <3 km ⇒ in orbit**, and this rule comes
before the rate test. Satellites genuinely climbing show a 7-day rise ≥3 km and fall through.

**② "Long-term static" gained a second criterion (D).** It used to require "≤5 km drift over 60 days".
Atmospheric drag at 410 km made Qianfan DTC-01 drift 7.1 km over 123 days (30-day trend only
0.11 km/day), so it was tagged "raising". A 30-day trend below 0.5 km/day now also counts — a
height-independent criterion, so low and high orbits are judged by the same yardstick.

**③ The self-check uses a better yardstick too.** `satdata.selfCheck` judged "raising but rate ≈0"
with the 2-day rate, which reads 0 during the plateau of a stepped climb (the last two points are
level). Switching to the 30-day rate stopped the five 26153 satellites from being false-flagged and
brought the check back to **0**. The "0 means healthy" alarm is meaningful again.

**④ A dead branch was removed.** The rule chain contained **two `else if` branches with identical
conditions**, the second unreachable (duplicated during an earlier edit). It is gone, and a
**branch-hit log line** now serves as evidence:

```
branch hits: onLayer 411 | hot 33 | parked 28 | off 27 | creep 4 | on 28 | thin 8
```

Every branch has a non-zero count ⇒ no unreachable code.

**Result**: the four states moved from **421 / 17 / 76 / 1** (normal / possibly anomalous / raising /
re-entered) to **425 / 17 / 72 / 1**. Four satellites moved from "raising" back to "in orbit":
26091D, 26128A (DTC-01), 26155B and 26155P. The 17 genuinely climbing satellites of batch 26153 plus
26155C all stay "raising".

### 12. The in-orbit status note, redone — plus a SKIP label fix

**Loading screen**: the skip button now reads `跳过 / SKIP` (capitalised) — requested earlier, never landed.

**The status note** was rebuilt against five requirements, with the page and the exported images now
sharing **one source of truth**:

1. Opens with "在轨状态判读说明" (In-orbit status guide)
2. Every Japanese-style bracket `「…」` replaced with Chinese double quotes `"…"`; English uses plain
   `"…"` (the English text had been carrying Chinese quotes `“”` — also fixed)
3. Status names are **coloured with the four-state palette**: in orbit · normal (green), possibly
   anomalous (purple), raising (amber), re-entered (red) — the same CSS variables used by the info
   panel and the table
4. The closing "inferred from open TLE…" sentence is gone; "Unofficial project · simulated from open
   TLE data — does not reflect actual conditions." is appended to the previous sentence (same
   paragraph, no line break, with a full stop). The section footer in the page got it too, so the two
   on-page copies and the three exported copies are **identical**
5. The **exported** launch-history and satellite-table images now carry the same note

**Root cause worth recording**: `statNoteChapter()` was only ever called from `exportView()`, while table
exports go through `exportTable()` — which never called it. So the original R18 requirement
("the satellite table's exported image also needs the note") had **never actually worked**.

**Implementation**: a new `ST_NOTE` array is the single source (segments, each with an optional colour
class). In the page, `stNoteHtml()` builds `<span class="st-xxx">` (i18n injection uses `innerHTML`, so
colour survives); in exports, `stNoteRuns()` wraps by token (CJK per character, Latin per word) and
`stNoteColor()` picks each segment's colour. One dataset, two consumers — no drift possible.

**README**: the four-state definition table now colours its labels with inline `<span style="color:…">`
(five rows in each language).

**Also**: the separate disclaimer draw inside `drawStatNote` is gone (merged into the same paragraph),
and the height budget was tightened accordingly.

## [V1.9.9.630] — 2026-10-21

> A **root-cause release for the data-fetch pipeline**. No visual change. The goal is to make fetching
> **complete, repeatable, traceable and interference-resistant**: the whole chain (the five-stage TLE
> path plus the four wiki fetchers) was audited end to end and **16 defects** were fixed — **11 of them
> silent failures**, where the script still exits 0, still writes its file, the page still renders, and
> the only symptom is quietly missing data, a date that slipped back a day, or a status message that
> lies. Those cannot be found by reading logs.
> **Baseline**: V1.9.9 is now the single baseline version; this release builds on it.

### 1. Structural fix: `scripts/cdp.mjs` (the most important item)

- **Root cause**: the four fetchers each implemented their own "find browser / start CDP / detect the
  challenge page", with detection strengths that differed. So the same class of bug kept recurring:
  `fetch_wiki.mjs` was fixed in V1.9.3 to catch the English challenge page, while
  `fetch_launch_results.mjs` still only recognised the Chinese "请稍候" — fix one file, miss three.
- **Fix**: a shared module. The challenge criterion (`CHALLENGE_RE`) now exists in **exactly one place**,
  and `waitContent()` enforces **both** a title check **and** a content probe (a title check alone
  passes on a blank or half-rendered page).
- Also fixed there: the `require('ws')` dependency (`ws` is a devDependency, `node_modules` is not
  committed → any open-source clone would crash), a hardcoded `msedge.exe` path, and a relative
  `profileDir` being resolved differently by Node vs Edge (which silently burned 30 s and then reported
  "no stderr output", an error message that gives no hint it is about paths).
- **`findBrowser()` now searches the Playwright/Puppeteer browser caches** (defect 11, found while
  closing out this release): `update-wiki.yml` prepares a browser with
  `npx playwright install chromium`, which lands in
  `~/.cache/ms-playwright/chromium-*/chrome-linux/chrome` — **not** in any standard install path and
  **not** on `PATH`. Since `ubuntu-latest` ships neither Edge nor Chrome, CI necessarily hit
  `findBrowser()` → null → "找不到 Edge/Chrome — install one", i.e. **it reported the browser as
  missing when one was installed**. It now walks the cache layout (`PLAYWRIGHT_BROWSERS_PATH` /
  `PUPPETEER_CACHE_DIR` / the three platform defaults) covering all six real layouts
  (`chrome-win`, `chrome-win64`, `chrome-linux`, `chrome-linux64`, `chrome-mac`, `chrome-mac-arm64`),
  each verified to resolve. In addition, `update-wiki.yml` asks Playwright's own API for the
  **authoritative path** and injects it as `CISTRACK_EDGE`, leaving cache probing as the fallback —
  two layers of safety. The error message now lists *where it looked* instead of implying nothing
  is installed.

### 2. Lost-data fixes (3)

- **Failed launches were silently dropped**: `normCospar` only accepted numeric sequence numbers, but
  the wiki writes `2025-F05` for a failed/cancelled launch (it has no international designator) → it
  normalised to an empty string → the caller's `continue` **dropped the row silently**. Measured: the
  wiki table had the row but `wiki_tables.json` had only 41 keys with no F-number at all. After the fix
  gw goes **41 → 42**, and `2025-F05` matches the ledger's `25F05` at `2025-08-15T09:17` field by field.
- **The same miss in a second place**: the row parser in `fetch_launch_results.mjs` also only accepted
  numeric designators, so that launch died at the parsing layer and not even the unmatched-ledger
  message could say why.
- **And a third**: `mkdata.mjs` used `/^\d{5}$/`, which rejects the 5-character key containing F, so
  `row` was always null and the code always took the "failed launch is exempt" branch.

### 3. Date handling (2)

- `fetch_wiki.mjs` computed the per-constellation `asOf` in **UTC**: at 00:00 Beijing time UTC is still
  the previous day, so `gw.asOf` lagged a day (the page's "wiki updated" date moved backwards — this
  really happened in commit `382957d`).
- `mkdata.mjs` copied `gw.asOf` straight into the top-level `asOf`, amplifying that into a whole-page
  regression. It now takes the **later** of gw/qf. The launch-results `asOf`/`checkedAt` were moved to
  Beijing time too, matching `wiki.json`.

### 4. Partial success no longer writes a crippled file

- The old code rebuilt and wrote the whole file: if gw succeeded and qf failed, the written `wiki.json`
  had no qf, and the downstream check `w && w.gw && w.qf` **discarded the entire file**, falling back to
  the built-in static values — throwing away the half that had actually been fetched. It now starts
  from the old file and overwrites per constellation, saying loudly which one was reused.

### 5. Interference resistance: host circuit breaker + global time budget

- **Measured incident**: `celestrak.org` is entirely unreachable from this machine.
  `timeout 600 node refresh.mjs` was **killed from outside** at 600 s (EXIT=124), the log stopped at S2,
  and it never even reached the write step. The arithmetic: ~41 s per satellite (2×20 s timeout plus
  backoff), with S3 up to 60, S4 up to 40 and S5 up to 400 — S3+S4 alone is 4100 s. Three consequences:
  time burned for nothing; **the one working backup source (S4) starved behind S3**; and no report at
  all, so troubleshooting is blind.
- Fix: a **host-level circuit breaker** (3 consecutive network-layer failures on one host → short-circuit
  for the rest of the process; only `status===0` counts, since HTTP 4xx/5xx means the host is alive but
  refusing) plus a **global time budget** (20 min default, tunable via `CISTRACK_BUDGET_MIN`, checked in
  all three per-satellite loops). Result: **killed at 124 → done gracefully in 52 s**.
- **Same treatment for the launch-record fetcher** (defect 12): `fetch_launch_results.mjs` walks year by
  year, up to 3 attempts per year with a 90 s timeout each → **27 minutes worst case** across 6 years,
  while its CI job is capped at `timeout-minutes: 15`. It was therefore guaranteed to be **silently
  killed** — no log, no exit code, nothing written, indistinguishable from "this round never ran",
  which is the hardest class of failure to diagnose. Measured: one real full run took **over 17 minutes**.
  It now has a global budget (11 min default, tunable via `CISTRACK_LAUNCH_BUDGET_MIN`, checked before
  each year and before each retry). Years skipped for budget reasons are **not disguised** as a fetch
  failure or as "that year had no launches": the log wording differs per case, the output gains an
  `_incompleteYears` field to record it explicitly, and any year that was fetched is still written.
- **Also fixed "writes its file but never exits"**: the script spawns msedge throughout, and although
  `cleanup()` runs `taskkill /T /F`, on Windows a grandchild (crashpad and friends) can briefly keep the
  stdout pipe open → the event loop believes a handle is still live, so **the file is fully written and
  the log fully printed while the process lingers** (measured with `timeout`: the log said
  "updated (5 s)" yet the whole command ran 4 minutes until killed, EXIT=124). In CI this shows up as a
  step that mysteriously burns its entire timeout and gets killed *after the work was already done*.
  It now calls `process.exit()` explicitly once every write has completed (`writeFileSync` is
  synchronous, so exiting there loses nothing).

### 6. The last silent failure: zero data, reported as success

- After the breaker, the run still exited **0** — not one satellite updated, yet the task reported
  success. Cause: network-layer failures always carry `status 0`, while `NET_ISSUES` only records
  `r.status !== 0`, so **status 0 never entered any ledger**. The log showed only
  `S1 GROUP 失败 0`, where that 0 is a **status code** that reads like "failed 0 times".
- Fix: new `NET_DOWN_N` / `NET_OK_N` counters with a deliberately narrow predicate —
  only `NET_DOWN_N>0 && NET_OK_N===0` fails the run (a single occasional timeout does not, so we do not
  repeat the V1.9.5 false-positive episode) → **exit 8**, printing the tripped hosts, the consequence,
  and three troubleshooting steps.

### 7. Traceability: drop and failure forensics

- The wiki-table fetcher now keeps a `_dropped` ledger (key / COSPAR / name / reason) recording exactly
  what was dropped and why.
- The card fetcher keeps `_fails` per entry, and revid **batch API failures are no longer counted as
  `failed`** — the old wording made 37/37 successful fetches report "1 entry failed the challenge" on
  the page indefinitely.

### 8. Coverage audit result (real probe against the live wiki tables)

- Only 14 of 42 SatNet batches and 4 of 19 Qianfan batches carry per-satellite links. The conclusion is
  that **upstream simply has no `<a>` there, not that we lost them**: gw table #1 (12 rows) has 11 with
  links, gw table #2 (30 rows) has 3 (the GEO 01/02/03 satellites), qf table #2 (6 rows) has all 6, and
  qf table #3 (16 rows) has none.
- **Cross-check: linked entries with a missing card = 0** (37 cards cover all 29 linked entries,
  including range expansion). Everything upstream links to, we fetch: 100% coverage.

### 9. Regression guards (16 new smoke assertions)

Every defect above has a matching assertion, all run against **comment-stripped source** (lesson: quoting
the old form inside a new comment makes an "is removed" assertion match its own comment → false FAIL),
plus two **data-layer** assertions (an F-number batch really exists in `wiki_tables.json`, and linked
entries really have cards).

### 10. Adversarial tests: `scripts/e2e_adversarial.mjs` (new, wired into CI)

The guards in §9 verify that **the code is written correctly**; the `e2e_*_offline` suites verify that
**healthy data flows through**. But neither is where this project's silent failures came from — almost all
of them were **bad input being treated as normal data**. So a third kind of test: **feed it bad data** and
check whether the pipeline *rejects it properly* or *quietly writes a broken artifact*.

- **Fully offline**; all fixtures are built in a temp copy and cleaned up afterwards (no residue).
- 62 assertions in six parts: A. TLE text layer / B. OMM JSON layer / C. wiki table layer /
  D. launch-record layer / E. consumer-side bad-data injection into mkdata / F. real-artifact cross-check.
- One hard rule about how fixtures are built: **never hand-assemble fixed-width strings**. Use the
  product's own `tleFromOmm()` and then **break a known column range**. Rationale: my first attempt
  hand-assembled TLE and got it wrong twice in a row (71 cols / 64 cols / missing separators) — every
  failure it reported was a false red, **worse than not testing at all**.

**This round of adversarial testing found 3 real defects** (smoke and normal runs had missed all three):

| # | Defect | Why it is dangerous | Fix |
|---|---|---|---|
| 14 | **`tleHealth` only checked `isFinite`, not physical range** | Inclination `999°`, mean motion `0`, eccentricity `1.5` are all "valid numbers but physically impossible". They pass every existing gate yet break SGP4 (mean motion 0 = infinite period = divide by zero). Same class of silent contamination as a literal `NaN` in the TLE, only harder to spot because the field is a number and the log looks fine | Extracted `l2InRange()` as the **single source of truth**; `tleHealth` (inspection) and `tleFromOmm` (generation) now **share the same ranges** → anything generated passes inspection, anything failing inspection cannot be generated. Verified on all 515 real TLE lines: **zero false positives** |
| 15 | **`tleFromOmm` produced a 70-column L1 when the epoch was NaN** | `String(NaN).padStart(2,'0')` → `"NaN"` (3 chars; `padStart` **pads but never truncates**), `(NaN).toFixed(8)` → `"NaN"` → produced<br>`1 12345U 24001A   NaN000000000NaN  .00000000  00000+0  00000+0 0    03` = **70 columns**.<br>TLE is **fixed-width** and everything downstream slices by column → one extra column shifts **every following field**. `tleHealth` only inspects L2, so **nobody checked L1**. Same class as the `cosparField` 70-column bug fixed in V1.9.1, different trigger | ① The epoch joins the `req` gate (non-finite → throw and be accounted for); ② added a **fixed-width shape gate** (each line must be exactly 69 columns and contain no literal `NaN`), covering the whole class of "some column grows a 70th" |
| 16 | **`tleEpochMs` parsed a bad epoch into a plausible-looking timestamp** | `parseInt('9X',10)` → `9` (silently eats the X) → year 2009; `parseFloat` swallows the rest → returns a perfectly plausible millisecond value. The "N days stale" gate then reads 6000+ days and still gets a finite number, and the date you see while debugging looks entirely legitimate | The epoch column must **strictly match** `YYDDD.DDDDDDDD`, otherwise return `0` (the downstream `em <= 0` predicate catches it). Better to return 0 than to invent a date. Verified: all 515 real TLE lines match strictly, **zero false positives** |

Also fixed a logging-accuracy issue: S5 backfill lumped **"upstream has no such satellite"** (`[]` / `[{}]`,
HTTP 200, a normal retirement) together with **real failures** (5xx / parse errors) in one `ommErr` counter
and printed both as "failed" — impossible to tell during triage whether to retry or ignore. Now split into
`ommErr` / `ommMissing` and printed separately.

**`en` duplicates — this note was WRONG on first publication, and is corrected here.** Three batches in
`data/wiki_tables.json` had duplicates in their `en` field (`qf 2019-077` / `qf 2021-070` / `qf 2026-211`,
12 items / 2 unique each). The old accumulation logic only rejected "exactly equal" and could not stop
`"A / B"` being appended again. I first wrote here that "the fix only affects the next fetch, so just re-run
the script" — **re-running it (`--force`) left all three batches at 12 items**, proving that claim false.

Real cause: `fetch_wiki_tables.mjs` merges **on top of the existing file**, and `out.gw = old.gw` is a
**direct reference**. The dedupe only applied to items added in the current run, while the already-dirty
value was carried in as the starting point — so it could never heal. Fixed by making the merge
**idempotent** (dedupe `old.en` itself first, then append). Verified: `12 items → "KL-Alpha A / KL-Alpha B"`;
the C3 assertion is now a **hard** check instead of the permanently-true `ck(..., true)` it used to be.
(The observation that nothing in `mkdata.mjs` reads this field still holds — English names come from
`CARD_EN` in `wiki_cards.json` — so this was data noise, not a page defect.)

### 11. UI and copy (second batch of this version)

With the data pipeline cured, this batch covers the requested interaction and copy changes on the main page.
**No data-layer or rendering-engine changes** — everything below is the footer, top bar, loading screen and
two in-page modals.

**1. Rewritten README acknowledgements (both languages + the in-page About modal)**

- The findrassvet paragraph in "Project origin & acknowledgements" is **condensed to two sentences** (the
  original spent so long on the algorithm comparison that it overshadowed the sources that actually make
  this page possible); it is followed by **nine data sources ranked by importance**, starting with 卫星百科
  (Satellite Wiki) → CelesTrak → Space-Track → findrassvet → satellite-js → Spacetrack Report #3 →
  Natural Earth → Kayhan Space sgp4gl → Audiowide, and closes by thanking the users who filed feedback on
  Bilibili / GitHub Issues / Gitee Issues before the 1.9.9.630 release.
- The English version is **rewritten in English** rather than translated sentence by sentence. The in-page
  About modal (`README_ZH` / `README_EN`) is updated too — its source list previously had **no heading and
  was glued onto the end of the previous section**; it now has its own `## 🔗 数据来源与引用合规` heading.

**2. Loading screen**

- The "Skip / 跳过" pill gets an **amber (`#f59f00`) border**. The real cause was not "the colour was too
  faint": the old rule read `border:1px solid var(--row-sec)` and `--row-sec` **was never defined** — when a
  custom property fails to resolve, the **entire border declaration is dropped at computed-value time**,
  `border-style` falls back to `none`, and the pill simply has no border. A literal colour no longer depends
  on any variable; the hover colour is pinned too.
- The trailing ellipses are removed from the first two lines (Chinese and English "fetching the latest
  orbital elements") — the "Loading / Reloading" line below already animates dots, and dots on all three
  lines looked cluttered.

**3. Top-bar CISTrack logo: from "jump to GitHub" to a repository chooser pill**

- Clicking pops the same kind of pill as the "已选择" toast: "Repository home: Github / Gitee", with
  **Github in Qianfan blue and Gitee in Xingwang red**, both underlined.
- Colour scheme: **white background with black text in dark mode, black background with white text in light
  mode** (identical to `.inv`). Link colours are split by background — `#4dabf7` / `#ff6b6b` on **white**
  only reach 2.2:1 / 2.9:1 contrast, so the white-background case uses `#1971c2` / `#e03131`.
- Modifier clicks (Ctrl/Cmd/Shift/Alt, middle button) **still open a new tab** and are not intercepted;
  outside click / Esc / scroll dismisses it, it auto-hides after 12s, and `resize` repositions it. Bilingual.

**4. Footer: fluid type scale, three lines become four, three-zone responsive layout**

- **Type size**: `--fs-foot: clamp(13px, 10.94px + 0.2381vw, 14.6px)` — 13.0px at a 390px viewport, 14.4px
  at 1440px, 14.6px at 1920px. **Line height is not increased** (still `line-height:1.5`) and **padding is
  not increased** (still `padding:26px 40px` on desktop), so the text gets bigger without the block getting
  taller; on mobile it stays at 13px, exactly as before.
- **MIT**: the surrounding spaces are removed (`本项目为MIT开源项目`), it is tinted green and underlined, and
  clicking it opens an **in-page MIT licence modal** that **reuses the exact same**
  `.modal-mask / .modal / .modal-x` structure as the About modal.
- **New feedback line**: "Suggestions and feedback are welcome on Bilibili, GitHub Issue and Gitee Issue",
  with the three links tinted Bilibili pink `#fb7299` / Qianfan blue / Xiaochengzi orange `#ff8c1a`, all
  underlined.
- **Layout**: three zones on desktop (three lines left + centred About button + signature right), switching
  to a stacked layout at `≤1100px` (four left-aligned lines → centred About button → centred signature).
  **The signature's right offset is computed, not hard-coded**: `syncFootPillGap()` sets the footer's
  `padding-right` to "the floating chapter pill's left inset + the gap between the top bar's language and
  theme buttons" — that gap is the criterion given in the request, and it changes with window width.

**5. Modal × position: solved as an equation instead of a fixed pixel value**

- The criterion is "the distance from the × bottom edge to the modal top edge equals the distance from the
  × top edge to the top of the screen". With modal top `m` and × height `H`, `m = t + H + t` →
  **`t = (m − H) / 2`**.
- It must be solved rather than pinned to `top:14px`: the modal is `88vh` and vertically centred, so **the
  shorter the viewport, the higher the modal's top edge** — a fixed value pushes the 40px × into the modal on
  short mobile screens, which is exactly the reported "a sliver of the button overlaps the window" bug.
  Recomputed on `resize`.

**6. `e2e_adversarial.mjs` part E: the artifact directory is now redirectable (a cure, not a workaround)**

- Symptom: E2 / E3 / E4 failed every run with `[safe-delete][SAFE_DELETE_BULK_CONFIRM_REQUIRED]`
  (`count:62, threshold:50, scope:"turn"`). That is this machine's **bulk-delete guard** firing, not a
  product defect.
- Root cause: `mkdata.mjs` starts each run by `rmSync(build/history)`, wiping **62 shards**, and the guard
  counts **cumulative deletions per turn across processes** (a single process deleting 5 × 62 = 310 files in
  a row is allowed, so it is not "too many files"). Part E runs mkdata **four times in the same turn** →
  cumulative 248 → the threshold trips from E2 onwards.
- Fix: `mkdata.mjs` accepts a `CISTRACK_BUILD_DIR` environment variable to redirect its artifact directory,
  and each part-E case now gets its **own, non-existent** directory → `rmSync` has nothing to delete →
  **zero deletions and zero counting**, and the cases no longer overwrite each other's artifacts. With the
  variable unset, behaviour is byte-for-byte identical to before (still `<ROOT>/build`), so the production
  build path is untouched.
- Result: **PASS 62 / FAIL 0** (was PASS 59 / FAIL 3), and the temp copy now cleans up properly.
- Why it was worth fixing: a gate that stays red teaches everyone to ignore it — more dangerous than the bug.

**7. An idempotency defect in `release.mjs` badge sync (a real incident caught while closing this release)**

- **Symptom**: the version badge at the top of both READMEs was written as
  `version-1.9.9.630.630.630.630.…` (**18 segments**). shields.io renders that URL verbatim, so **that long
  string is what was live**.
- **Cause**: `BADGE_RE` in `release.mjs` only recognised **three** segments (`X.Y.Z`), while this project has
  used **four** (`X.Y.Z.NNN`) since V1.9.9.630. So each release run:
  · matched only `1.9.9` out of `1.9.9.630`, leaving the trailing `.630` in place;
  · `1.9.9 !== 1.9.9.630` → replaced with `1.9.9.630`, trailing `.630` still there → `1.9.9.630.630`;
  · one more segment per run. Repeated build/release cycles this round stacked it to 18.
- **Why smoke missed it (the key lesson)**: that assertion was "badge version == app.js VERSION", but its own
  version regex made the fourth segment **optional** → given `1.9.9.630.630.630…` it matched `1.9.9.630` and
  stopped, ignoring the trailing garbage → the capture equalled the correct value → **false green**.
  ⇒ **Idempotency defects only show up when you run something twice**; "values are equal" assertions are
  structurally blind to "the value has extra stuff after it".
- **Fix** (three places):
  ① `release.mjs` regex accepts an **optional fourth segment and must match it whole** (no trailing leftovers);
  ② the smoke assertion gained a negative lookahead `(?!\.[0-9])` — the version must not be followed by
     `.<digit>`, so trailing garbage shows up immediately (verified: injecting `1.9.9.630.630.630` makes the
     capture `1.9.9.63` → red);
  ③ smoke also gained a **shape guard**: the badge version must have **≤ 4 segments** (verified: the dirty
     value is 6 segments → red).
- **A misstep worth recording**: my first version of ③ was "≤ 4 segments **and no two adjacent segments may be
  equal**", hoping to catch stacking directly — **that was wrong**: `1.9.9.630` legitimately has `9` next to
  `9` (minor and patch happen to match), so that predicate goes red on **every normal version**. The only
  reliable signature of the dirty value is "more than 4 segments"; the rest was dropped.
- **Verified**: three consecutive `release.mjs` runs leave the badge at `1.9.9.630` and all three report
  "already current" (idempotent); injecting a dirty value turns both guards red; after restoring,
  smoke is **PASS 998 / FAIL 0**.

### 12. Post-release cleanup: 4 real defects caught by CI (added 2026-10-21)

> Every defect in this section surfaced **only after CI went red** — locally `smoke`, `visual` and `e2e`
> were all green, yet GitHub Actions failed outright on a clean `ubuntu-latest` checkout. The shared
> lesson: **"only ever run locally" means "never run"**. Locally the `.gitignore`d files under `data/`
> masked an entire class of defects.

**① `audit_refs` reported "referenced but missing" (`missing_gw.json` / `missing_qf.json`)**

- Cause: I listed two "pending pool" files (produced by `refresh.mjs`, normally just `{}`, **already in
  `.gitignore`**) in the copy manifest of `e2e_adversarial.mjs`. `audit_refs.mjs` treats every name in that
  manifest as a **required** reference → present locally (2 bytes of `{}`) so all green, but a clean CI
  checkout went red **on the very first step**.
- Not a new trap: `coast.txt` in `audit_refs.mjs`'s own comments is **the first instance of the same
  mistake**. Repeating it means adding a name to that manifest **lacks a companion action** (registering it
  in the `OPTIONAL` table).
- Fix: registered both in `OPTIONAL`, and put a warning comment directly above the manifest so the next
  person editing it sees it first.

**② `wiki_launches.json` was a stale artifact → two D4 assertions correctly went red**

- Symptoms on a clean checkout: `✗ D4 _incompleteYears is an array → undefined`,
  `✗ D4 failed batch (F number) is matchable → F=(none)`.
- **My first verdict was wrong**: I assumed a missing file and added an `existsSync` pre-guard — but the
  file was there. The truth: **the committed artifact came from the old pipeline** (top-level keys were
  only `_readme/asOf/checkedAt/launches`); the new `_incompleteYears` field and the F-number parsing
  **had never been produced by any real fetch**.
- ⇒ **The assertions were right; red honestly meant "artifact is stale."** The cure was to run a real
  fetch with the new pipeline — **not to relax the assertion**. Afterwards: `_incompleteYears: []` (an
  array), `2025-F05` matched with `res: fail`, `_stale: 0`, `launches` 60 → **61**. CI does not run
  `fetch_launch_results` (Cloudflare blocks datacenter IPs), so it can only validate the committed copy —
  hence a **pipeline fingerprint** assertion, so "stale artifact" and "field went missing" are
  distinguishable straight from the failure message.

**③ `en` dedupe only applied to newly added items → dirty values could never heal (idempotency defect)**

- Symptom: three qianfan batches (`qf 2019-077` / `2021-070` / `2026-211`) had **12 items / 2 unique** in
  `en` — exactly 6 repetitions, the classic "accumulated on every merge" signature.
- Two wrong verdicts along the way: the first version of this check was `ck(..., true)` + a note → **a
  permanently true assertion, i.e. no guard at all**; the second version assumed "old data on disk, a
  re-fetch will clean it" → `--force` left it at 12 items, disproving that.
- Real cause: `fetch_wiki_tables.mjs` merges **on top of the existing file**, and `out.gw = old.gw` is a
  **direct reference**. Dedupe applied only to the current run's additions, while the dirty value was
  carried in as the starting point.
- Fix: make the merge **idempotent** — dedupe `old.en` itself, then append. N runs give the same result,
  and the dirty value is cleaned in place on the first re-fetch (no manual file surgery, no human
  fallback). Verified `12 items → "KL-Alpha A / KL-Alpha B"`; C3 tightened into a hard assertion.

**④ `cdp.mjs` read a stale `DevToolsActivePort` when reusing a profile → guaranteed 30 s failure**

- Symptom: `fetch_wiki_tables.mjs --force` reported `Error: 拿不到页面调试目标（端口 53308）`, while
  `fetch_launch_results.mjs` succeeded first try.
- **I misattributed this too** (assumed "Edge is holding the profile lock" and went looking at 22
  `msedge.exe` processes) — in fact all 22 were the **user's own daily Edge** (from
  `AppData\...\Edge\User Data`), unrelated to the tests.
- Real cause: `DevToolsActivePort` is the port file written by the **previous** browser run (normally
  deleted on clean exit, but left behind after `taskkill /F` or a crash). Both
  `edge-profile-fetch-wiki-tables` and `visual.mjs`'s profile are **deliberately reused** (to keep the
  `cf_clearance` cookie and skip a first-time challenge that can exceed 136 s) → the next run reads the
  **dead port** → polls a port nobody listens on → waits out `bootMs` (30 s) and then errors, with a
  message that **cannot point at the cause**. Evidence: the leftover file said `65215`; `netstat` showed
  **zero listeners** on it.
- Fix: `openBrowser()` now `rmSync(portFile, {force:true})` **before** `spawn` (idempotent). The same
  command then passed in **8 s** (was a 30 s timeout).
- Side effect worth knowing: the recurring `visual.mjs` symptom "viewport override not applied, must kill
  all Edge first" that I had attributed to an Edge limitation was **this same defect**. Now pinned by
  guard D6.

### 13. Verification (V1.9.9.630 final)

| Gate | Result |
|---|---|
| `smoke.mjs` | **PASS 998 / FAIL 0** (36 new guards in this version) |
| `visual.mjs` (real Edge, 13 widths × 2 languages × 2 themes = 52-cell matrix) | **PASS 132 / FAIL 0** |
| `e2e_adversarial.mjs` | **PASS 65 / FAIL 0** (six layers; also 65/0 under a simulated clean checkout) |
| `e2e_omm_offline.mjs` / `e2e_include_offline.mjs` / `e2e_fake_sat.mjs` | all pass |
| `audit_refs.mjs` / `audit_assertions.mjs` / `repo_hygiene.mjs` / `privacy_check.mjs` | all pass (0 hygiene violations / 0 privacy hits) |
| `omm_check.mjs` / `search_pools.mjs` | all pass (12/12) |

### 14. Post-release follow-up: **silent data regression** from a stale `satcat.csv` (17th defect)

While doing a full "is the data actually up to date" audit, I diffed the **published** artifact
against a **locally rebuilt** one field by field — and the local build was missing a whole batch,
while **every gate (smoke / adversarial / build) was green**.

- Symptom: the published `CISTrack.html` has **41** entries in `gw.launchCounts`; rebuilding with the
  then-current data produced **40** — the `26230` batch (低轨27组, 9 satellites, launched 2026-10-10)
  vanished from the "satellites launched" figure. The page still rendered, charts still drew,
  and **nothing anywhere reported an error or warning**.
- Root cause chain (three links, all required):
  1. `data/satcat.csv` was frozen at **2026-10-16 22:42**, covering only up to `2026-228`,
     while batches 229/230 had already launched;
  2. `refresh.mjs` only re-downloads when **`age > 7` days** — the file was 4.5 days old, so it was
     judged "fresh" and **skipped**, and this stale copy was never replaced;
  3. `mkdata.mjs`'s `pendingSummary()` derives per-batch counts only from satcat; on a miss it simply
     `return`s (the batch is silently absent) — **no error, no trace on the panel**.
     More insidious: `build.mjs` **does not invoke mkdata**; it only reads `build/satdata.json`.
     "Run build without mkdata" therefore back-ports published data, and build had **no regression
     check for `satdata`** at all (`history/` and `wiki.json` both had one; this was the gap).
- Fixes (four, all on the root-cause side):
  1. `mkdata.mjs`: new `auditCountsCoverage()` — names every **non-failed** batch present in
     `launches` but missing from `launchCounts`, and records it in the artifact's `_countMissing`.
     ⚠️ The first version failed to exclude failed launches, so it flagged `25F05`
     (朱雀二号E Y3, which never reached orbit) as "missing" — a **false red**. False alarms get real
     alarms ignored, so failures are now excluded precisely via `res === 'fail'`.
  2. Same place: a **refuse-to-write** gate (`exitCode = 8`), with `CISTRACK_ALLOW_COUNT_MISS=1`
     as the explicit escape hatch — a silent regression must not pass on "just log a warning".
  3. `refresh.mjs`: satcat freshness threshold **7 days → 1 day**. 6.7 MB a day is an acceptable cost;
     missing one launch is not (the page then shows a wrong number, silently).
  4. `build.mjs`: new **satdata no-regression guard** — compares the newly built SATDATA against the
     one embedded in the published `CISTrack.html`, using two monotonic quantities ("batch count",
     "satellite count"), and `exit(3)`s with a diff. ⚠️ File mtime cannot be used: mkdata rewrites
     satdata at any time, so a new mtime does not mean new data.
- Verification (all via **fault injection**, not merely "it runs"):
  - normal state: mkdata flags only `26230`, never `25F05`; `smoke` **1006/0**;
  - delete `auditCountsCoverage` → 3 corresponding guards turn red;
  - delete only the `process.exitCode = 8` line → the "refuse to write" guard alone turns red
    (proving it is anchored to the same branch rather than two isolated greps — the first version
    was exactly that and still passed under injection, i.e. a guard in name only);
  - set the satcat threshold back to `age > 7` → the threshold guard turns red and prints `7 天`;
  - feed 40 batches to build while the artifact holds 41 → `exit 3`, output `gw 批次数 41→40`.
- Outcome: **the locally rebuilt artifact was not committed and has been reverted to the published
  version.** Reason: this build environment could not reach the upstream satellite catalogue,
  so the stale satcat could not be replaced; shipping regressed data is worse than not shipping.
  Once reachable: `node refresh.mjs --force-cat` → `node mkdata.mjs` → `node build.mjs`.
- Side fix: `scripts/fetch_wiki_cards.mjs` gained `--list` (prints the **full** title list).
  `--dry` used to print the first 8 and then `…`, which made me briefly conclude "the new entry is not
  in the list" (it was item 32) — **display truncation mistaken for missing data**.

### 15. Data-freshness audit (reproducible)

| Data | Verdict |
|---|---|
| `data/ct_hulianwang.tle` | **253 satellites**, newest epoch 2026-10-20 13:00 UTC; no missing line 2, no 6-digit ID misalignment, no duplicate NORADs |
| `data/ct_qianfan.tle` | **262 satellites**, newest epoch 2026-10-20 13:06 UTC; all checks clean as well |
| TLE fetch lag | **median 7.3 h / p75 8.8 h** behind upstream at fetch time (from 32 historical commits); this run 8.8 h → **normal** |
| 13 "old-epoch" satellites | 12 are `INCLUDE`-whitelisted test satellites whose epochs were **unchanged across 14 commits** while control satellites kept refreshing ⇒ **upstream stopped updating them, not a missed fetch**; `00799` is a 6-digit placeholder (sidecar → `100799`), epoch 10-17 is normal |
| `data/wiki_tables.json` | `_fetched 2026-10-20T21:35Z` (10.5 h, within the 1-day TTL); 61 rows / 18 with single-satellite links / 29 links |
| `data/wiki_cards.json` | 37 cards, `cardsAsOf 2026-10-21 07:41`, **failed 0**, `error ""` |
| `wiki_launches.json` | 61 entries, including `2025-F05 res=fail` |
| `wiki.json` / `build/wiki.json` | now synced to `cards 07:41` (both were stuck at 00:04 and carried an alert that no longer applied) |

### 16. Added after release (evening of 2026-10-21): release notes archived + R7 added to the roadmap

Two additions made **after** the release. Neither changes product behaviour; both are about making the
"what happens next" layer traceable.

**① The release notes were never archived (now fixed)**

- **The problem**: the "🗺️ Roadmap" chapter of V1.9.9.630 is the **single authoritative statement** of
  what comes next, and it lived **only in the GitHub Release body**. The repo's `junk/release_body_199.md`
  is the archive of an older three-part version; this four-part version was never written to disk.
  The next release using different notes would make that chapter **vanish silently**, with nothing in the
  repo raising an error. That is the same class of problem this version has been fixing all along —
  a silent regression, just at the documentation layer.
- **What was done**: exported the body to `junk/release_body_1.9.9.630.md` (`junk/` is already
  `.gitignore`d and explicitly allowed by `repo_hygiene` — same place as the existing precedent, no new
  root-level file). Added 5 smoke guards: the archive exists (≥12000 **characters**, not bytes — 12k
  Chinese characters ≈ 25k bytes, so a byte threshold would mask truncation), R1–R7 all present, R7 is a
  substantive entry (contains the "current state / what to do / boundaries" sections), R7 does not
  overturn a settled convention, and R7 sits before "How to Upgrade".
- **Why not in the repo root**: the root allowlist only admits "things users use" plus "the rebuild
  chain"; process documents like `PROCESS.md` are on `repo_hygiene`'s blocklist. An archive is a process
  document, so `junk/` is the only place that does not break the existing convention.

**② Roadmap gains R7 — a better fuzzy search (explicitly requested)**

- **Why it is written as "current state / what to do / boundaries" rather than "shipping soon"**: fuzzy
  search is not solved by adding a few more aliases. Its four weak spots each carry a cost (see R7 in the
  release notes): no typo tolerance, no skipped-character matching, no fallback on empty results, and
  pinyin only as a whole string. In particular **tolerance must live on the vocabulary side**
  (pre-generated index); computing edit distance at runtime over every record would mean an
  O(records × word length) full scan on every keystroke — it would stutter on phones. That is a direct
  performance-versus-recall trade-off, and it has to be stated before any code is written.
- **Boundary (written into the notes to avoid over-promising)**: constellation names (SatNet / Qianfan)
  **still do not participate in keyword matching** — search already happens inside each constellation's
  own page, and fuzzy matching will not bring that settled convention back. A guard locks this in.

**③ One thing cleared up along the way: the manufacturer alias table was never missing (the user challenged this, and my previous statement was wrong)**

- Last round I closed with "input still needed from you: the CISTrack manufacturer alias table (the
  `data/makers.json`, 59 entries → 14 organisations thread)" — **that was wrong**. What the audit found:
  - The path `data/makers.json` **no longer exists**; since V1.9.5 (H9) it is `data/manufacturers.json`,
    and it is no longer a hand-written table but a **single-source derivation** from
    `data/wiki_tables.json` by `mkmanufacturers.mjs`.
  - The runtime alias table lives in `MANUFACTURER_ALIAS` in `app.js`: **15 groups**; plus
    `MANUFACTURER_RAW`: **18** raw-name mappings.
  - Checked against the real derived index: the data yields **15 distinct organisations**, and the
    number not covered by the alias table is **0** (zero gaps).
- I turned this into a **machine-checkable guard** rather than another verbal assurance: a new smoke
  assertion extracts organisation names from `data/manufacturers.json` and requires each one to map
  through `MANUFACTURER_RAW` into some canonical group in `MANUFACTURER_ALIAS`. Injection test (removing
  the "氦星光联" alias group) → reports `1 uncovered: 氦星光联`; restored → `0 uncovered`.
- **Conclusion**: you do not need to supply an alias table. What genuinely remains is **new
  organisations**: when a brand-new organisation appears in the data, this guard goes red immediately and
  names it, and one group gets added at that point.

**④ Gate results this round**

| Gate | Result |
|---|---|
| `smoke.mjs` | **PASS 1012 / FAIL 0** (+6 guards; 2 verified by injection to fail accurately) |
| `scripts/e2e_adversarial.mjs` | **PASS 57 / FAIL 1** — the only red is "E1 input precondition: `satcat.csv` covers every non-failed launch", **reported honestly**: the local satcat stops at 10-16, `26230` is absent, so E1/E2 are SKIP by design (not a product defect) |
| `audit_refs` / `audit_assertions` / `repo_hygiene` / `privacy_check` | all EXIT=0 |
| Local `mkdata` gate (probed via a separate `CISTRACK_BUILD_DIR`) | **refuses to write, by design**: `拒绝写出：有 1 个非失利批次在 satcat.csv 里查不到：gw: 26230` |
| Live artifact vs local `CISTrack.html` | **byte-identical**: sha256 `e0c1dba2…fb29b4`, 1,750,458 bytes (rebuilt by CI run 39523263585) |

---

## [V1.9.9] — 2026-10-19

> A closing round for the **loading experience and chapter conventions**: the loading screen becomes
> bilingual with a Skip button, network progress starts from the first visible curve, orbit-change text
> uses consistent punctuation, the auto-filled badge leaves the launch table — plus a dead-code sweep and
> two new gates for places that used to fail silently.

### Loading screen (N1 / N2 / N3)

- **Bilingual**: line 1 in Chinese (`正在获取最新轨道要素…`), line 2 its standard English translation
  (its own line, smaller and dimmer), line 3 fixed to `加载中/Reloading` plus **six dots** bouncing in
  sequence (1.5 s cycle, +0.15 s per dot; static under `prefers-reduced-motion`).
  Why bilingual: **the language is only chosen after entering the page**, so the loading stage cannot know it.
- **Scroll lock**: three layers — `touch-action:none` + `overscroll-behavior:contain` on `#loadMask`;
  `html.loading` keeps the `overflow` lock; and a `touchmove` interceptor (`passive:false`) while loading.
  The interceptor is **always removed** when the mask hides, and the page is reset to the top
  (without the reset it measurably stopped at 557 px — the offset picked up during loading).
- **New "跳过 / Skip" pill**: tapping it **aborts the current network update** (`AbortController` threaded
  through `fetchText` and the per-satellite backfill), enters the page immediately and keeps the bundled /
  cached elements. The caption becomes "Update skipped — using the current elements" and the red
  "Network unavailable" toast is **suppressed** — a deliberate skip is not a network failure.

### Network progress chart (N4)

- When only the CSCN curve is shown, the x-axis starts at **the first CSCN launch in 2023** (~3.3 years);
  with both curves or Qianfan alone it still uses the global earliest (the 2019-11-17 KL test satellite).

### Orbit change (N5)

- One separator everywhere: a **half-width comma** — `变轨中·点火（~2026-10-17, 1149km, +3.63km/天）`;
  the rate is no longer wrapped in its own parentheses.

### Launch table (N6)

- The "auto-filled" badge is gone (including in exported images).
- Batch names are **always** rendered as clickable `span[data-lk]`: clicking selects the batch. Auto rows
  used to render an `<a>` without `data-lk`, so "click the batch name" behaved differently in the same table.
- The batch article is not lost: `wikiOf()` still feeds the satellite table's name cell and the info panel.

### New satellites are picked up automatically

- **Before**: inclusion relied on a hard-coded `INCLUDE` roster (14 test/GEO/KL/DTC satellites whose
  catalog names carry no constellation keyword). A newly launched test satellite with its own wiki
  article would **never** enter the dataset until someone added its NORAD by hand.
- **Now**: `refresh.mjs` adds **card-based inclusion** — if a NORAD appears in `data/wiki_cards.json`
  (i.e. the wiki table links it and we fetched its card), it is treated as a member of that constellation
  and pulled into the TLE pipeline (both filter points plus the backfill ordering).
  "The satellite has its own article" is now the criterion — **no code change needed**.
- Details: the card's COSPAR decides the constellation (range-expanded titles have no row of their own);
  6-digit ids go through `data/omm_norad.json` first; a blacklist `CARD_EXCLUDE` keeps known rideshare
  objects out (2024-226A = 62185) per the 2026-10-18 decision.
- Self-check: `node refresh.mjs --card-include` prints the list (gw 30 / qf 6), and `smoke.mjs` runs it.

### Data & build

- Single-satellite **wiki card** fetching: reuses the warmed profile, 180 s window with randomised backoff;
  on failure it **writes nothing** and exits 1 instead of saving an empty file.
- When `api.php` is unreachable the card fetcher **no longer gives up**: it falls back to per-page content
  hashing (first run: all 37 cards fetched).
- Card English names now take priority in `mkdata` (rule-based derivation is only the fallback).
- `wiki_tables.json` TTL: 3 days → **1 day** (wiki-sourced dates can lag at most one day).
- New `mkdata` gate: **refuses to write when the 6-digit NORAD map is incomplete** (exit code 7). The old
  behaviour fell back to `parseInt` silently, so 100203 could be displayed as `203` with no warning.

### Added later (2026-10-20, no re-release): one info-panel width + three table mismatches

- **Info panel width is now fixed at 452px** (`--si-w`, shared by chapters 01/02/03/05). It used to be
  `width:max-content`, so the window **changed width per satellite** (347 px in orbit / 445 px while
  manoeuvring) and any row wider than the current widest one was **clipped** by `.si-body`'s
  `overflow:hidden` — exactly the truncation seen in the screenshot.
  Measured: the longest row (burn + rate) needs 396 px, plus block padding/border = 426 px → 452 px leaves 26 px.
- **Never clipped**: labels are `flex:0 0 auto` (no more "变轨情/况" wrapping on phones), values are
  `min-width:0` + `white-space:normal` + `overflow-wrap:anywhere`; narrow screens clamp with
  `max-width:min(452px, 100vw-32px)` (the parent can be wider than the viewport, where `100%` resolved
  to ~700 px and pushed the window off-screen).
- **"In orbit" date**: the panel showed `在轨（~—, 1150km）` while the table showed
  `在轨（~2026-08-26, 1150km）` — `satStatusRow` was not passing `od` (work-orbit date). Fixed.
- **"Batch/group" mismatch**: for single-satellite launches the table showed `−` but the panel showed the
  batch name. The rule now lives in `isLoneLaunch()` + `batchCellHtml()`, shared by the table and both panels.
- **Perigee×Apogee precision**: 2 decimals in the panel vs 1 in the table (1148.79 vs 1148.8) → now 1.
- **Chapter 05 "Element epoch"** was missing the `UTC` prefix → unified with 01/02/03.

### Added later (2026-10-20, no re-release): **simplified** orbit-change node, panel narrowed 452px → 376px

The previous round widened the panel to 452px so it could hold the full `date + altitude + rate` parenthesis.
With that parenthesis gone, 452px is pure waste — **on a phone the panel width is exactly the screen area it covers**.
So this round trims the content and the width together.

- **Abbreviation rules (chapters 01/02/03 info panels only)**:
  | State | Before | After |
  |---|---|---|
  | In orbit | `在轨（~2023-11-24, 1100km）` | `在轨` |
  | Raising · coasting | `变轨中·间歇（~2026-10-18, 1111km）` | `变轨中·间歇` |
  | Raising · burning | `变轨中·点火（~2026-10-17, 499km, +1.57km/天）` | `变轨中·点火(+1.57km/天)` |
  | Re-entered | `已再入（~2025-10-16, 197 天）` | `已再入` |
- **The parentheses are half-width ASCII `(` `)`**, as requested. They are deliberately separate i18n keys from
  the existing full-width `）` (`st_close`) used by the status row — this is the only parenthesis in the short form.
- **Colours unchanged**: `st-orbit` / `st-raising` / `st-gone` and `.st-rate.pos/neg` are untouched; colour follows
  the state, never the amount of text.
- **The chapter-06 satellite table is unaffected**: `orbitStatusHtml(r, brief)` gained a second parameter — the info
  panel passes `true` (short form) while the table still calls `orbitStatusHtml(r)` (full text). The e2e assertion
  `在轨（~2026-10-01, 1150km）` guards exactly this.
- **How 376px was derived** (measured in a real browser via CDP, 1440px, `--fs-info=13px`):
  - After the trim, **the longest row is no longer Chinese** — the longest Chinese row is
    "近地点×远地点 35777.8 km×35795.7 km" = **269.5px**; the longest English one is
    "Orbit change = Raising · burning(+X.XXkm/day)" = **337.7px**.
  - Adding `.si-block` horizontal padding 14+14 and two 1px borders = **+30px** → English needs **367.7px**.
  - A width sweep confirms it: **24 wrapped rows at 367px, zero from 368px upward**, matching 367.7.
  - One more digit of headroom for "the rate never exceeds XX.XX" (+7.6px measured) → **376px**.
  - Final check: **253 satellites × 2277 rows in each language, zero wraps and zero overflow**.
- Four new smoke assertions guard against regressions such as the short form leaking into the table or the
  parentheses turning full-width.

### Added later (2026-10-20, no re-release): a release-pipeline status probe

- New `scripts/check_gh_status.mjs` (`npm run ghstatus`): asks githubstatus.com about the three services
  this project actually depends on — **Pages / Actions / API Requests** — so one command separates
  "the platform is down" from "we broke something".
- **Single-shot, read-only, hard timeouts** (8 s for status, 10 s for the page), **no polling or retry loop** —
  which is exactly the mistake I made during the incident (repeated build checks plus repeated full
  1.7 MB downloads of the live HTML).
- Exit codes work as a gate: `0` OK | `7` degraded | `8` outage | `2` platform OK but the site is stale |
  `9` status API unreachable.
- `--verify` only compares the live version when the platform is healthy (skipped while degraded, so a
  platform delay is never mistaken for a stale build).

### Cleanup & gates

- Removed **16 unreferenced i18n keys** and the dead `.tag-auto` style.
- The `smoke.mjs` summary now prints **PASS / FAIL counts**: it used to print only `错误数: 0`, which stayed
  0 even when assertions failed (the exit code was 1, but the line people read said "0") — a classic false green.

## [V1.9.8] — 2026-10-18

> The naming system is rebuilt in this version, plus a few long-standing data/display fixes.

### Naming

- **Two name sets**: canvas labels (map/globe dots, chapter-03 cluster labels, chapter-04 right-hand
  labels) use **short names**; info panels, the satellite table and search use **full official names**.
- **Short-name rules** (shared by zh/en): LEO constellation/service satellites `A`+serial (`A124`) |
  GEO `G`+2 digits (`G01`) | test satellites `S`+serial (`S03`/`S04C`/`S08A`) | unnumbered test
  satellites `S(NORAD)` (`S(62186)`) | Chuangxin `CX`+number (`CX19`) | Qianfan α/β `KLAA`/`KLAB`/`KLBA`/`KLBB` |
  `DTC01` | `EUHT` | inclined test satellites `XGQ02A`; the newest two batches (group name only, no
  per-satellite serial) use `A`+group+letter (`A27A`).
- **Full names**: Chinese from the Satellite Wiki article; ranges written as `…0001星-0004星` or
  `…08组A星~D星` are **expanded automatically at build time** — all 31 CSCN test satellites now have a
  unique name. English is unified to `WHJSW-<serial>` (e.g. `WHJSW-03`, `WHJSW-08B`).
- **Mixed-payload split**: 2026-211 = Qianfan Polar Group 26 (8 sats) + EUHT test satellite
  (1 sat, NORAD 100711).
- **Search** accepts short names (`A124`/`S03`/`KLAA`/`EUHT`), COSPAR ids and orbit types
  (searching `GEO` lists the geostationary satellites).

### Table

- New **COSPAR column** right after NORAD (normal font, bold only).
- The name column now shows the **full official name**, and the **colour swatch before the name is gone**
  (including in the exported image).
- **The exported image now matches the on-page table cell by cell**: each cell is split into
  runs and every run is drawn with its **real computed style** (colour / weight / underline /
  opacity / `.tag` chip border), so themed links, the purple satcat NORAD links, the three
  mission-result colours, the 62% faded re-entered rows and the bold COSPAR column all land in
  the PNG; multi-page stacking and the top CISTrack row are unchanged (measured: 195 ms).
- **The exported image now matches the on-page table cell by cell**: each cell is split into
  runs and every run is drawn with its **real computed style** (colour / weight / underline /
  opacity / `.tag` chip border), so themed links, the purple satcat NORAD links, the three
  mission-result colours, the 62% faded re-entered rows and the bold COSPAR column all land in
  the PNG; multi-page stacking and the top CISTrack row are unchanged (measured: 195 ms).

### Info panel

- Field order unified: name → NORAD → **catalog name** → batch/group → perigee×apogee → inclination →
  period → **orbit change** (new in chapters 01/02, three-state colouring) → launch date → element epoch →
  sub-satellite point → altitude now.
- Epoch is rendered as `UTC2026-10-17 19:26` (the `UTC` prefix sits **before** the time; the table keeps
  its own UTC column header).
- "Sub-satellite point" renamed to "**Sub-satellite point location**".

### Charts and titles

- Constellation-progress chart is now a **truthful step curve**: one step per real launch event, so the
  7-day markers always sit on the line (fixes 7 of 15 markers floating off the curve, up to 9 satellites off).
- The right-hand labels of the orbit-change chart are **tappable on touch devices** too (mouse-only before).
- Hero title: desktop returns to the V1.9.4 **two-line, left-aligned** layout; phones get one centred line,
  28–40px (zh) and 24–40px (en) — fixes the 41px overflow of `SpaceSail/Qianfan` at 320px.

### Robustness and time zones

- **Post-refresh health check with automatic rollback**: if satellite count, working-altitude coverage,
  GEO count or `orb` coverage collapses, the page falls back to the bundled data and says so in the header
  (a third line of defence for the "degrades as soon as it goes online" class of bug).
- "First launch" date now uses Beijing time (it used to take the UTC date but label it GMT+8).
- "Wiki updated" now shows Beijing time (it used to be UTC, off by 8 hours on the page).

## [V1.9.7] — 2026-10-18

### 🔧 V1.9.7 fixes (2026-10-18, second round) — the online-only regression, fixed at the root

> The first V1.9.7 build had a severe regression that **only appeared when the page could reach the network**.
> This round removes it at the root and lands the 11 requested items. **The version number is unchanged**
> (still V1.9.7); it ships by **overwriting the same-named release assets**.

#### 1. ★★ The regression: `applyFresh()` used to replace the whole satellite array

**Symptom** (online only, never offline): the three GEO satellites vanished, the header "orbit distribution"
row read `—`, section 03 showed no layer ellipses at all, and every row in section 06 read
`In orbit (~—, undefinedkm)`.

**Cause**: the runtime refresh did `RAW[key].sats = liveList` — a wholesale replacement. The live feed carries
only `{name, id, c, l1, l2}`, so every field `mkdata` had written (`orb/wk/od/rr/wu/wn/st/dt`) was lost.
On top of that, the live queries (`GROUP=` / `NAME=` prefix) **cannot reach 14 satellites** that are pulled in
by an explicit whitelist at build time — including all three GEO satellites.

**Fix**:
- **Merged refresh**: live data only updates `l1/l2` (and the catalog name when it changes); every derived
  field is preserved; satellites missing from the live feed are kept; genuinely new ones are appended
  (no tri-state → conservatively "raising").
- **Gates**: if the live list is below 90% of the packaged count, or matches fewer than 50% of the packaged
  NORADs, the whole fetch is **discarded** and the packaged data is used.
- **Exact backfill**: `mkdata` now publishes an `extra` NORAD list (those 14 satellites); the page fetches them
  with `CATNR=` (batched, then one-by-one if a mirror ignores the multi-value form) — GEO can no longer vanish.
- **Decoupling**: layer detection now uses geometry only (`smaB + inc`) instead of requiring `orb`, so losing one
  field no longer blanks three modules at once.
- The user's selection survives a refresh (restored by NORAD), the "new satellites" baseline is re-synced,
  and the TLE cache key moves `v3 → v4`.

**Test hardening (the actual cure)**: six new `P0-E` assertions strip the packaged data into the feed shape,
**deliberately drop GEO**, and call `applyFresh` for real — asserting the total count, the tri-state fields,
an unchanged `#mDist`, the layer count, the three GEO satellites, and that a truncated payload is rejected.
**This is the first time the project ever executed that code path** (previously only its source order was asserted,
which is why the regression survived several releases).

#### 2. One short display name everywhere; the TLE name stays underneath

New `shortNameOf(s, en)`:

| Case | Chinese | English |
|---|---|---|
| Wiki name `…02组A星` / `…04组01星` | `A星` / `01星` | `02A` / `0401` |
| Wiki name `…DTC_01星` | `01星` | `DTC01` |
| Wiki name `…α阶段A卫星` | `αA星` | `αA` |
| Wiki name `…高轨卫星01星` | `01星` | `G01` |
| Wiki name `…一号/二号` | `一号` | `No.1` |
| Catalog `GUOWANG 27 OBJECT G` / `QIANFAN 16 OBJECT A` | `G星` / `A星` | `27G` / `16A` |
| Catalog `HULIANWANG DIGUI-123` / `QIANFAN-123` | `123` | `123` |
| Catalog `CHUANGXIN 20A` / `KL-ALPHA A` / `DTC TEST OBJECT A` | `A星` | `20A` / `KL-A` / `DTC-A` |
| No identifier at all (10 × `HULIANWANG JISHU SHIYAN`) | NORAD | NORAD |

`nameOf()` now returns the short name, so every display surface switches at once (table, info panels, map/globe
labels, the climb chart, exported images). `s.name` — the TLE name — is untouched and still visible in the info
panel's "catalog name" row, searchable, and present in logs.

#### 3. Section 04: short labels, click-to-select, and the note line removed

- Chart labels use the short names; the right margin shrinks from **128 → 72 px** (76 → 56 on narrow screens),
  giving the width back to the curves.
- **Clicking a label selects exactly that satellite**: each label's screen rectangle is recorded while drawing,
  and a click goes through the same `toggleSel()` path as clicking a data point (Ctrl to add), pinning the info
  panel to that satellite's latest node and syncing every other chapter.
- The line under the chart (batch / curve count / date span / Y axis / threshold) is **gone** — DOM,
  `renderClimbNote()` and the fullscreen CSS rule were all removed.

#### 4. Title, GEO and instantaneous altitude

- **Hero title**: `星网星座在轨态势` / `千帆星座在轨态势` moves from a forced two-line break to **one centred line**,
  breaking into two lines of four characters only below 350 px. At 1440 px the h1 shares the row with the stats
  table and only has 759 px, so the Chinese title gets its own 88 px cap — otherwise it wrapped after "态".
- **GEO exaggeration**: 1.75 → **2.05 Earth radii** (the gap to the LEO main shell at 1.433 widens from 22% to 43%);
  the base-radius horizontal factor drops 0.30 → 0.232 so the GEO ring no longer runs off a 390 px screen.
- **Instantaneous altitude**: two decimals (was one — the ~0.013 km/s change was invisible), still ticking.

#### 5. In-app documentation: tables render now

`md2html()` never supported tables — lines starting with `|` became paragraphs, which looked like code blocks.
A minimal GFM subset (header + alignment row + body, cells still through `mdInline`) plus a scrollable
`.tbl-wrap` style are in. The "where the data comes from" table in both languages now describes the merged refresh.

#### 6. Other hardening

- `mkdata` gains a **GEO gate** (zero GEO ⇒ refuse to write, exit code 6) — whitelisted satellites are the most
  fragile link in the chain.
- `smoke` grows from 884 to **899 assertions** (15 new: six for P0-E, five for short names, three for label clicks).



> The core of this release: **orbit status is now derived from the TLEs themselves** instead of being inferred per launch batch.
> A satellite's "working altitude" is no longer read off "the highest few in its batch"; it comes from a **working-orbit layer measured across the whole constellation**,
> so every altitude and status shown on the page can be traced back to public element sets.
> The header table was rebuilt, "raising" was split into *burning / coasting*, section 03 gained dashed layer ellipses,
> and the full definition of "the three kinds of altitude" was written down.

### 1. Working-orbit detection, fixed at the root (§6)

The old rule took each batch's **highest historical cluster** as its working altitude — a few members reaching higher lifted the whole batch's baseline.
Two measured failures: Qianfan batch 69863 had a batch altitude of 1,090 km while every satellite sat at 1,071 km (19 km off);
Qianfan 69800/69807/69811 were at 926–942 km and had risen 33–44 km in 30 days (still climbing) yet were called "in orbit" because they were within 10 km of the batch's 950 km.

The new rule (everything computed from TLE history, no design values):

- **Seeds**: only stable satellites — not thrusting (2-day LSQ rate ≤ 0.5 km/day), 30-day net rise < 10 km, enough history points;
- **Layers**: cluster altitudes inside an inclination band (0.5°) with a 30 km gap, requiring **≥ 8 members and an altitude σ ≤ 8 km**,
  with the altitude taken as the **modal 10 km bin**. The σ test rejects "a column of climbing satellites" (31 Qianfan satellites spread over 800–974 km, σ = 57.7);
- **Assignment**: each satellite joins the nearest layer in its band; `wk` (the altitude shown on the page) becomes that layer's altitude;
- **Status**: `|2-day rate| > 0.5` → burning ／ more than 30 km off-layer → coasting ／ on-layer but risen ≥ 3 km in 7 days → coasting (slow-climb fallback) ／ otherwise in orbit.

Measured (2026-10-17 data): CSCN `1150/50°×117`, `1170/86.5°×61`, `1100/50°×11`, `510/55°×9`; Qianfan `1070/89°×188`.
394 in orbit / 121 raising (previously 412/103).

### 2. Header table (§3–§5)

- The **numbers and units** of "satellites launched / in orbit" now use the constellation colour (CSCN red / Qianfan blue); the wiki breakdown in brackets stays dim;
- the "launch groups" row is gone;
- "mean orbit altitude" + "inclinations" merged into **"orbit distribution"**, formatted `1150km, 50° / 1170km, 86.5°`,
  **at most two per line**, more wrapping; the four-character labels are **one line when wide, 2+2 at ≤620px** (same mechanism for launched / in orbit / distribution).

### 3. Section 03: dashed ellipses and GEO (§6 / §8)

- Cluster ellipses are now generated **from the working-orbit layers** (the same data as the header row): a layer contains only arrived satellites;
  when two layers would overlap, the smaller one shrinks and is dropped if invisible (no more "merging", which faked a centre and produced labels like 1,146);
- the label prints the layer's rounded altitude and inclination;
- **GEO is no longer labelled satellite by satellite** — one dashed ellipse plus a small theme-coloured `GEO` (a duplicated drawing block was removed too).

### 4. Info panels (§7 / §8)

- Section 03's panel gains an **"orbit change" row** between *period* and *launch date*, sharing the exact text and colours of the section-06 table
  (in orbit green / raising amber / re-entered red, with the rate fragment coloured separately);
- sections 01/02 now **tick the sub-satellite point and instantaneous altitude live** (updated every second, text only, no panel rebuild).

### 5. Documentation

- New "**three kinds of altitude**" section: semi-major-axis altitude (`a_Brouwer − 6378.135`), instantaneous geodetic height above the WGS-84 ellipsoid, and geocentric radius —
  with formulas, constants and where each is used, plus the explanation that a circular orbit reads 21.4 km lower over the equator than over the poles, on top of ±1.4 km of eccentricity;
- new "**orbit status: why 0.5 km/day**" section: σ = 0.166 km per point, 0.11 km/day after a 2-day fit, so 0.5 ≈ 4.5σ; why differencing is avoided (with the measured 26108 counter-example), the cumulative fallback and the known limits;
- section 04 states the threshold in its lead paragraph and under the chart;
- the README's positioning was rewritten in both languages ("pure front-end + optional data pipeline", no longer "single-file, zero-backend"), with findrassvet methodology credits (CC BY 4.0) and a plain disclosure of the third-party CORS proxies.

### 6. Engineering and data

- Three data-pipeline gates: a minimum satellite count in `mkdata`, field coverage (`wk`/`orb` ≥ 98%), and `build`'s `wiki.json` `asOf` + field validation;
- new `scripts/e2e_fake_sat.mjs`: one fake satellite walks the whole chain (embedded data → diff unpacking → SGP4 → tri-state → table → search);
- a standalone single-file download can now update the wiki counters too (three-level `wiki.json` cascade);
- the "newly catalogued satellites" notice now appears **at most once per 7 days**;
- terminology: `license`, `Coverage area`;
- the theme switch respects `prefers-reduced-motion`; the visual-regression script now does a **light per-run profile reset**.

### Known limits (stated plainly)

- A layer needs at least 8 stable members: two or three satellites parked somewhere on their own (e.g. Qianfan 21070's pair at ~940 km) never form a layer and stay "raising · coasting";
- the 31 Qianfan satellites spread over 800–974 km do **not** form a shell (σ = 57.7) and are likewise "raising · coasting" — they really are not on the 1,070 km layer;
- slow drag-induced decay only trips the off-layer test and is never reported as "under thrust"; for such batches the section-04 curve is more informative than the status column;
- the three CSCN GEO service satellites are excluded from LEO layering and keep their own drift thresholds.

---

## [V1.9.6] — 2026-10-17

> Implements your rulings on the eight English-review decision points: **only two strings actually
> change**, the other six stay as they are. Also includes the CI auto-refreshed orbital elements and a
> readiness-polling rewrite of the visual regression script (local dev tool, not committed).

### ① Chapter 04 English name: `Orbits Change Status` → `Orbit Change Status` (your choice B)

The Q32 wording stacked three nouns in a row, which reads awkwardly; only one redundant plural is dropped.

**All four places updated** (missing one would give the same chapter two English names): the section
title `h_climb`, the per-chapter defaults label `t_defclimb`, the in-app "About / Help" prose, and the
corner-pill jump title `sec-climb`. The four mentions in `README.en.md` were updated too.

> ⚠️ **The export footer's short label stays `Orbits Change` (without Status)** — that is a **separate
> string** finalised by Q32 for the narrow footer, and the two must not be "helpfully" unified.
> A new smoke guard asserts both that all four places changed **and** that the short label was not
> touched.

### ② Page title English phrasing changed to `Live Status of …` (your choice C)

| | |
|---|---|
| before | `China LEO Internet Constellations Live` |
| after | `Live Status of China's LEO Internet Constellations` |

The old phrasing stacked three nouns, and the trailing `Constellations Live` did not read as the
"live status" sense of 「在轨态势」.

### ③ The other six decision points: **all kept as-is** (confirmed one by one)

| # | Decision point | Your ruling | Result |
|---|---|---|---|
| 1 | Four coexisting English names for Qianfan | keep | unchanged (`Qianfan` / `SpaceSail` / `SpaceSail/Qianfan` / `SS`) |
| 2 | `ns_qtr` / `ns_qtr2` two Chinese wordings, one English | keep | unchanged |
| 3 | The "boundary glow" | **A — do nothing** | unchanged. The `box-shadow: inset` was proven by pixel-level review to **never render** (a VT snapshot is replaced content, so the inset shadow is covered entirely); noted in place, no extra glow layer added |
| 4 | `licence` spelling in `foot_use` | keep | unchanged (British spelling) |
| 5 | `Coverage` for 可见区域 | keep | unchanged |
| 6 | `res_fail` = `Failure`, lowercase `climb_n_*` | keep | unchanged |

### ④ Built-in orbital elements refreshed (CI auto-refresh)

Remote `0baa588` (`data: TLE auto refresh, 2026-10-16 22:44 UTC`) refreshed both TLE feeds; this
release rebuilds the bundled data from it:

- the satellite set is **unchanged**: CSCN **251** / Qianfan **262** (0 added, 0 removed);
- **440 of 513** satellites moved to a newer element epoch (e.g. `26289.33777` → `26289.56186`,
  about +5.4 hours), with mean motion and drag terms updated accordingly;
- `wiki.json` counts synced to the CI version (`asOf 2026-10-17`).

### ⑤ Tooling: the visual regression script now polls for readiness (local, not committed)

`visual.mjs` used fixed `sleep()` calls (59 of them) to wait for the page, which produced a
**version-independent false red**: running the same command **twice in a row always fails 8–9 assertions
on the second run** (a single run is 132/0). The four critical waits (load mask hidden + target element
sized + canvas non-empty) now poll instead of sleeping for a fixed duration.

### ⑥ ★ Local deployment with scheduled updates (new requirement)

The project used to be "use it online / download the single file". Both are now fully supported,
and the local copy can update itself:

- New `deploy/` directory (plain `.bat` / `.sh`, zero dependencies, Node 18+):
  - `update.bat` / `update.sh` — one-click "fetch latest elements → rebuild bundled data → repackage the single file → sync the versioned snapshot";
  - `schedule-install.bat` / `.sh` — register a **daily 06:00** automatic update (Windows Task Scheduler / crontab);
  - `schedule-remove.bat` / `.sh` — remove that scheduled task; logs go to `deploy/update.log`.
- **New Release asset `CISTrack_v1.9.6_local-deploy.zip`**: the complete, unzip-and-go local deployment package (including `deploy/`).
- READMEs (zh/en): "Quick start" is now split into **① Online / ② Local**, plus a dedicated
  **「🖥️ Local deployment (with scheduled updates)」** chapter and 7 Q&A entries (works without Node?,
  what if an update fails, does it overwrite the old file, servers/NAS/Docker, the flashing bat window, …).
- `repo_hygiene` allowlist now includes `deploy/`; `.gitignore` excludes `deploy/*.log`.
- All Windows bat files are written as **CRLF + pure ASCII** (avoids GBK garbling and the "window flashes and vanishes" problem).

### ⑦ Fixed the missing big GIF at the top of the README (raw CDN 502)

**Symptom**: the CISTrack wordmark animation above the badge row in the GitHub README turned into a broken image.
**Root cause** (measured): the README used the relative path `assets/cistrack-logo.gif`, which GitHub rewrites to
`github.com/.../raw/main/...` → 302 → `raw.githubusercontent.com`, and that CDN **keeps returning 502**
for this file (3/3 attempts).
**Fix**: point it at the project's own Pages URL (same content as the repo, identical md5, stable 200),
and add a smoke guard that pins it **both ways** (must be absolute; must not fall back to relative).

### ⑧ ★ Theme switch default restored to classic (fixes the "disc covering" regression)

**Your report**: since 1.9.5/1.9.6 the light/dark switch is no longer a "circular boundary line sweeping"
but "an area simply covering".
**Root cause**: in V1.9.5 I had switched the default to the experimental **hole mode** (cut a hole in the old
snapshot to reveal the live page, so the globe could keep spinning during the wipe). Frame-by-frame
measurement (`_diag4.mjs`) showed its look is not a boundary-line sweep.
**Fix**: **default restored to `classic`** — the original V1.6.0–V1.9.4 effect (the new snapshot clipped to a
growing circle over the old one → **a circular boundary line sweeps non-linearly, inside the line the page
has already switched, outside it is still the old theme**).
- `hole` remains an **opt-in experiment** (`?vt=hole` / `CISTrack.vtMode('hole')`) but is no longer the default;
- a new smoke guard stops the default from being flipped back to hole;
- also fixed a real bug in hole mode's mask: the "show" end used to be **opaque white** — CSS mask descends
  from SVG and is **luminance-based** (white = show, black = hide), which is part of why it looked wrong.

### ⑨ build.mjs wiki.json guard now also rejects an `asOf` regression

`build.mjs` copies `build/wiki.json` back over the repository-root `wiki.json`; the old guard compared
**counts only, not the date**, so a file with the same counts but an older date was silently written back
(it actually clobbered CI's newer stats once). An `asOf` criterion is now in place (taking the newer of
gw/qf; ISO date strings compare lexicographically), with both directions verified:
older `asOf` → refuses to overwrite and the file's md5 is unchanged; normal → copies.

### ⑩ Loading screen, third line "Loading": same font size as the first line + three bouncing dots (new requirement)

**Your words**: "on the loading page (the one with the translucent background and the red/blue spinner), make the
third line '加载中' the same font size as the first line, and make the three trailing dots bounce in a loop."

- **Font size**: the third line used to be `10.5px` (visibly smaller than the first line's 14px). Both lines now share
  one variable `--lm-fs:14px`, so a future edit cannot make them drift apart. Measured: first line 14px, third line 14px ✓.
- **Ellipsis**: replaced the static "…" with **three separate periods that bounce individually** (0.15s apart, forming a
  wave; 1.05s per cycle; `translateY 0 → -0.32em` with opacity 0.35 ↔ 1). Measured at t=0/160/320ms: each dot has a
  **different** offset and opacity — confirming a staggered wave rather than all three moving together.
- **Two implementation details** (both documented in the code):
  1. `data-i18n` moved to an **inner span**: `applyStaticLang` only rewrites its `textContent`, and the three animated
     dots live outside that span, so a language switch cannot wipe them;
  2. `line-height:1` is required: an `inline-block` aligns its **box bottom** to the baseline, and the box height equals
     the line height → the periods would be pushed below the baseline.
- **Respects reduced motion**: under `prefers-reduced-motion: reduce` the three dots are static.
- Two new smoke guards (both lines must share the size variable / all three dots must have their own animation with
  staggered delays, plus the reduced-motion fallback).

### ⑪ Theme switch **default is now hole** (final ruling: "non-linear wipe + globe keeps spinning" together)

> Follows ⑧: there I restored the default to classic per "I want the original effect". Measurement then proved that
> **under classic's mechanism the globe can never be seen spinning**, so per your final requirement the default is now hole.
> **The hole mechanism itself is untouched** — only this one default value changed.

**Why classic cannot do it** (pixel-level evidence): after manually removing the `vt-running` pause mid-transition,
`G.yaw` advanced 0.018 rad but the **maximum pixel difference between the two frames was 0** — during a View Transition
the page is **two static bitmaps**; the content inside the circle is a photo that never updates.

**Why hole can**: inside the hole is the **live page** (new theme); measured Δyaw during the wipe reaches **99–101%** of
nominal; the boundary is the same hard edge (3px transition vs classic's 2px); easing, duration (520ms) and start/end
radius are **shared with classic** — no visual parameter was changed.

**Fallback**: `?vt=classic` or `CISTrack.vtMode('classic')` (not persisted; refresh returns to the default).

### ⑫ ★ Removed hole / feather entirely — the theme switch is **back to V1.9.4 and earlier**

> Your words: "use the switch effect from the old 1.9.4-and-earlier versions, and delete the hole-style code that doesn't meet the requirement."

**Deleted (not a line left)**:
- `app.js`: the `THEME_VT` three-way switch, `vtApplyMode()`, `CISTrack.vtMode()`, `CISTrack.vtFeather()`,
  the `?vt=` / `?vtfeather=` parsing, and the hole branch inside `loop()`
- `template.html`: `html.vt-hole::view-transition-new(root){display:none}`, the mask on
  `html.vt-hole::view-transition-old(root)`, `@keyframes vtHole`, `@property --vt-hole-r`, `--vt-feather`
- `smoke.mjs`: six hole-specific guards → replaced by **one** "classic only" guard (pins both directions:
  no `THEME_VT|vtMode|vtFeather|vt-hole|vtHole` in source or artifact, and the classic trio must be present)

**Restored to V1.9.4 semantics**:
- Mechanism: `::view-transition-new(root)` + `clip-path: circle(0% → 150%)` — the new snapshot clipped to a growing circle over the old one
- Duration: **560ms** (was 700ms in the current build; V1.9.4 used 560ms)
- During the wipe: `if (html.classList.contains('vt-running')) return;` (fully paused, same as V1.9.4)

**Also fixed in the same pass**: Y-axis ticks are **pure numbers** now (no `km` suffix); the GEO equivalent-height
math (`t + CHART_GEO_SHIFT`) is untouched. GEO satellites and the "orbit status" column are covered in ⑬.

**Cost (stated plainly)**: the globe does **not** spin during the 560ms wipe — that is exactly V1.9.4's behaviour and the effect you chose.

### ⑫ ★ Removed hole / feather entirely — the theme switch is **back to V1.9.4 and earlier**

> Your words: "use the switch effect from the old 1.9.4-and-earlier versions, and delete the hole-style code that doesn't meet the requirement."

**Deleted (not a line left)**:
- `app.js`: the `THEME_VT` three-way switch, `vtApplyMode()`, `CISTrack.vtMode()`, `CISTrack.vtFeather()`,
  the `?vt=` / `?vtfeather=` parsing, and the hole branch inside `loop()`
- `template.html`: `html.vt-hole::view-transition-new(root){display:none}`, the mask on
  `html.vt-hole::view-transition-old(root)`, `@keyframes vtHole`, `@property --vt-hole-r`, `--vt-feather`
- `smoke.mjs`: six hole-specific guards → replaced by **one** "classic only" guard (pins both directions:
  no `THEME_VT|vtMode|vtFeather|vt-hole|vtHole` in source or artifact, and the classic trio must be present)

**Restored to V1.9.4 semantics**:
- Mechanism: `::view-transition-new(root)` + `clip-path: circle(0% → 150%)` — the new snapshot clipped to a growing circle over the old one
- Duration: **560ms** (was 700ms in the current build; V1.9.4 used 560ms)
- During the wipe: `if (html.classList.contains('vt-running')) return;` (fully paused, same as V1.9.4)

**Also fixed in the same pass**: Y-axis ticks are **pure numbers** now (no `km` suffix); the GEO equivalent-height
math (`t + CHART_GEO_SHIFT`) is untouched. GEO satellites and the "orbit status" column are covered in ⑬.

**Cost (stated plainly)**: the globe does **not** spin during the 560ms wipe — that is exactly V1.9.4's behaviour and the effect you chose.

### ⑬ Methodology credit: orbit / altitude / subpoint now follow findrassvet (V1.9.7)

Per your request, the orbit computation, altitude and sub-satellite point follow findrassvet's published methodology,
and the credit is now in the docs:

- **Semi-major axis via Kozai→Brouwer** (already the default here) — their measurement: plain `a=(μ/n²)^⅓` is +3.03/+3.04 km high at 82.3°/97.4°.
- **Rate from a 2-day least-squares window** (not adjacent differencing) — their measurement: adjacent differencing gives 0.75 km/day of noise
  (passive flight looks like thrusting); the 2-day window gives 0.11 km/day, with the "thrusting" threshold at 0.8 km/day ≈ 5σ.
- **Info panel shows instantaneous altitude**, which naturally wobbles ±a·e (≈ ±1.4 km at e≈2e-4) — physical, not jitter.
- READMEs (zh/en) gained a "Methodology credits" section citing **"findrassvet.ru, V. Bulybenko"** under **CC BY 4.0**.

### ⑬ Methodology credit: orbit / altitude / subpoint now follow findrassvet (V1.9.7)

Per your request, the orbit computation, altitude and sub-satellite point follow findrassvet's published methodology,
and the credit is now in the docs:

- **Semi-major axis via Kozai→Brouwer** (already the default here) — their measurement: plain `a=(μ/n²)^⅓` is +3.03/+3.04 km high at 82.3°/97.4°.
- **Rate from a 2-day least-squares window** (not adjacent differencing) — their measurement: adjacent differencing gives 0.75 km/day of noise
  (passive flight looks like thrusting); the 2-day window gives 0.11 km/day, with the "thrusting" threshold at 0.8 km/day ≈ 5σ.
- **Info panel shows instantaneous altitude**, which naturally wobbles ±a·e (≈ ±1.4 km at e≈2e-4) — physical, not jitter.
- READMEs (zh/en) gained a "Methodology credits" section citing **"findrassvet.ru, V. Bulybenko"** under **CC BY 4.0**.

## [V1.9.5] — 2026-10-17

> Highlights: the **globe keeps spinning during a theme switch** ("hole wipe", revertible in one step),
> **hover hit-testing consolidated** (once per frame, one gate for all four chapters),
> **runtime data fetching migrated to OMM/JSON** (H42 wrap-up), themed circles + name labels for the
> three GEO satellites in chapter 03, hardened drag bounds plus a pre-draw safety clamp, two-way
> linkage for the Orbits-Change chapter, README adjustments (zh + en), and a full English review.
>
> Gates added / hardened in this release: smoke **880 PASS / 0 FAIL**, the full-viewport visual matrix
> **132 PASS / 0 FAIL**, privacy and repository-hygiene scans with 0 hits, both offline e2e suites green.

### ⓪ Post-delivery gap found while verifying the release (2026-10-17)

- **The H12 terminology unification had missed the in-app "About / Help" prose**: the three UI spots
  (legend / y-axis selector / export footer) had long used 「**变轨速度**」 / `Maneuver rate`, but the
  help text still carried **one leftover in each language** (Chinese 「升轨速度」, English `climb rate`).
  A stale term that survives *only inside the help prose* is invisible to both UI screenshots and the
  i18n key-table check, because it is not an i18n key but embedded Markdown. Fixed, plus a new smoke
  guard that tests against the **comment-stripped source** so it cannot come back.
  ⚠️ The guard must strip comments: H12's own history note necessarily keeps the old wording
  ("「升轨速度」→「变轨速度」"), so testing the raw source would produce a **false red**. This bit us
  twice during this verification; it is recorded in the development doc.


- **Static fallback text in the template had drifted behind the i18n table** (a full scan before release
  caught 9 spots). The static text is the pre-JS fallback while the i18n table is the runtime copy, and
  the two are edited separately, so they drift silently. All are now in sync, with a new smoke guard.
  Measured drift: `climb_rate` still carried the old term 「升轨速度」; `shot_multi` / `shot_all` still
  read 「导出多页 / 导出全页」 (V1.9.3 ⑫ changed the table but not the template); `l_group` read 「批次」
  while the table says 「批次/组」; `t_manufacturer` was even in English (`Manufacturer`);
  `kv_first` read 「首批发射」 vs 「首发发射」; and the three lead paragraphs (`lead_map` / `lead_chart` /
  `lead_table`) had fallen behind wholesale ("此刻" → "实时", missing the sentence about the default
  NORAD-descending sort).
  ⚠️ Every part of the normalisation matters: strip inner tags (the table contains `<b>实时</b>` / `<br>`),
  strip the **zero-width break opportunity U+200B** (five keys such as `kv_launchok` carry it on purpose),
  and collapse whitespace. When capturing the static text, inline tag names **must** be followed by a word
  boundary — otherwise `</b` matches the first two characters of `</button>`.
- **One `<p class="sec-lead" data-i18n="lead_climb">` was never closed** (found by a whole-template `<p>`
  pairing check). Browsers auto-close it on hitting the following `<div>`, so it never showed. `</p>`
  added — the DOM is unchanged, so there is zero visual impact.


- **Static fallback text in the template had drifted behind the i18n table** (a full scan before release
  caught 9 spots). The static text is the pre-JS fallback while the i18n table is the runtime copy, and
  the two are edited separately, so they drift silently. All are now in sync, with a new smoke guard.
  Measured drift: `climb_rate` still carried the old term 「升轨速度」; `shot_multi` / `shot_all` still
  read 「导出多页 / 导出全页」 (V1.9.3 ⑫ changed the table but not the template); `l_group` read 「批次」
  while the table says 「批次/组」; `t_manufacturer` was even in English (`Manufacturer`);
  `kv_first` read 「首批发射」 vs 「首发发射」; and the three lead paragraphs (`lead_map` / `lead_chart` /
  `lead_table`) had fallen behind wholesale ("此刻" → "实时", missing the sentence about the default
  NORAD-descending sort).
  ⚠️ Every part of the normalisation matters: strip inner tags (the table contains `<b>实时</b>` / `<br>`),
  strip the **zero-width break opportunity U+200B** (five keys such as `kv_launchok` carry it on purpose),
  and collapse whitespace. When capturing the static text, inline tag names **must** be followed by a word
  boundary — otherwise `</b` matches the first two characters of `</button>`.
- **One `<p class="sec-lead" data-i18n="lead_climb">` was never closed** (found by a whole-template `<p>`
  pairing check). Browsers auto-close it on hitting the following `<div>`, so it never showed. `</p>`
  added — the DOM is unchanged, so there is zero visual impact.

### Attribution (H31)

- **SGP4 now has a numerical regression against the official verification cases.** Every previous gate
  checked only structure / order of magnitude / coordinate validity — **never whether the numbers were right** —
  so a regression in `satellite-js` (e.g. after an upgrade) would shift every satellite position undetected.
  Added `data/cssi/` (two **verbatim** official files: `SGP4-VER.TLE` inputs + `tcppver.out` expected values)
  and `data/cssi-testcases.json` (deterministically derived by `scripts/mk_cssi_vectors.mjs`:
  33 scenarios / 667 cases); `smoke` compares them against the very implementation the page runs,
  with the reference implementation's own tolerance (`2e-7`).
  - Cases: [CSSI / Spacetrack Report #3 official verification cases](https://celestrak.org/NORAD/documentation/).
  - Obtained via [python-sgp4](https://github.com/brandon-rhodes/python-sgp4) (MIT, ships the verbatim official
    files in its sdist). The tolerance convention comes from its tests too.
  - Test-only data, never shipped to the page; the sha256 of both source files is recorded in the derived file's `meta`.

### ① ★ The globe keeps spinning during a theme switch ("hole wipe") — requested, and **revertible in one step**

**What you reported**: "no more jumping, but the globe stops spinning while switching — can a smooth
switch keep the globe turning?"

**Root cause (not a browser mechanism — we paused it ourselves)**: `loop()` contains a V1.8.0
frame-drop measure, `if (document.documentElement.classList.contains('vt-running')) return;` — the
main loop bails out for the whole 700 ms wipe, so `G.yaw` never advances and the globe is never
redrawn. Measured in a real browser against the real build: in classic mode the globe advances
**0 rad/s** during the wipe (nominal 0.028).

**Approach** — the same look, implemented twice, pick one:

| Mode | Mechanism | During the wipe |
|---|---|---|
| `classic` (since V1.6.0) | new snapshot clipped to the growing circle, laid over the old one | inside the circle is a **static snapshot** → the globe freezes |
| **`hole` (new default)** | the new snapshot is not painted at all; instead the **old snapshot gets a growing hole** | inside the hole is the **live page** → the globe keeps spinning |

- The hole is cut with a `mask` radial gradient (`clip-path` can only clip a shape, not cut a hole);
  the hole radius `--vt-hole-r` must be registered via `@property` as `<length>` to be
  **interpolable** — an unregistered custom property only steps discretely, turning the animation
  into a two-step jump. Browsers without `@property` (older Firefox / Safari) **fall back to classic**.
- Duration, easing curve, origin and end radius are **untouched**; the boundary looks identical (see ②).
- During the wipe the cost is minimised: it **reuses the previous second's propagation**, only
  advancing the spin and redrawing the visible canvas — **no SGP4 run** (half a second of orbital
  motion is imperceptible; same stance as V1.8.0).

**Measured** (Edge headless, real build, 1920×1080, globe visible, spin on):

| Mode | Spin during wipe | Mean angular rate | Attainment | Frame p50 / max | Frames >50 ms |
|---|---|---|---|---|---|
| **hole** | 0.01868 rad | **0.0283 rad/s** | **101%** (nominal 0.028) | 16.7 / 31.2 ms | **0** |
| classic | 0 | 0 rad/s | 0% (behaviour identical to V1.9.4) | 16.7 / 19.9 ms | 0 |

**Rollback** (you asked for the option to be kept; three ways, **none of them persists anything**):
① URL suffix `?vt=classic`; ② console `CISTrack.vtMode('classic')`; ③ change the `THEME_VT` default
and rebuild. Both code paths **remain** (it is not "delete the old, write the new"); refreshing
returns to the factory state (dark + hole).

### ② ★ Also established: the V1.9.5 "boundary glow" **never actually rendered** (unchanged, for you to decide)

Pixel-level review (row scans plus a per-band statistic on the viewport border) shows that
`box-shadow: inset 0 0 38px 6px var(--vt-glow)` on `::view-transition-new(root)` is a **no-op**:
a VT snapshot is **replaced content**, and by paint order an inset shadow is drawn above the
background but **below the content**, so the snapshot covers it completely.

| Observation point | Border-band blueness (positive = themed glow) |
|---|---|
| Before the switch | −2.52 |
| During a classic wipe (+150 / +350 ms) | −2.50 / −2.10 (**same as before → no glow**) |
| Same shadow on an ordinary in-page element (control) | **+4.06 / +3.07** (glow appears immediately) |

**So hole mode deliberately adds no extra glow layer**: in both modes the boundary is just that 1 px
hard edge, aligned pixel for pixel. **Whether to make the boundary glow actually visible is your
call** (it would change the current presentation, so per our discipline it was left alone).

### ③ ★ Hover hit-testing consolidated (§14.3-D; approved, and you required it to be **revertible**)

**What changed is the gate, not the hit-test semantics**: the default moves from the V1.4.3
**32 ms time throttle** to **once per animation frame**.

- 32 ms ≈ 31 Hz is **out of step** with the display refresh (60/120 Hz): some frames admit twice,
  some admit nothing → while the pointer sweeps at a steady speed the hit result "shakes" (the
  floating panel flickers between two neighbours). One admission per frame locks it to the refresh.
- **All four chapters share one gate**: 03 Inclination Distribution / 01 Map / 02 Globe /
  **04 Network Progress** — 04 used to be the only one with **no throttling at all** (a full
  `drawNet()` per pointer event).
- Dragging/panning **bypasses** the gate (it must be immediate), so only hovering changes feel.
- The frame counter only schedules a `requestAnimationFrame` **when a hover event actually occurs** —
  **no new permanent loop** (still idle when idle).

**Behavioural measurement** (injected counter, 705 ms of synthetic pointer movement every 8 ms):

| Mode | Sent | Admitted | Observed rate | Expected |
|---|---|---|---|---|
| `frame` (new default) | 88 | 43 | **61 /s** | ≈ 60 Hz refresh |
| `classic` (rollback) | 88 | 21 | **30 /s** | ≈ 1000/32 |

**Rollback**: URL `?hover=classic` or console `CISTrack.hoverMode('classic')` (also **non-persistent**).

### ④ ★ Runtime data fetching migrated to OMM/JSON (H42 wrap-up)

The build side (`refresh.mjs`) had already moved to `GP_FORMAT=json`; only the **visitor's browser**
still fetched `FORMAT=tle` (CelesTrak's legacy text format, officially being retired). Now fixed:

- All six source URLs use `FORMAT=json`; the page carries a **compact OMM → two-line TLE converter**
  (column-for-column identical to `tleFromOmm` in the build-side `scripts/omm.mjs`), so nothing
  downstream changes — satellite.js / batch attribution / table / charts / history all still consume
  `{name,id,c,l1,l2}`.
- The catalogue number comes straight from the OMM `NORAD_CAT_ID` (**already the real 6-digit id**),
  so even V1.9.3's "placeholder → real id" restoration (`ommMap`) is no longer needed on this path —
  one less silent failure mode.
- **None of the semantics you asked to keep were touched**: the page still **tries** to update online
  on open; any failure (offline / timeout / HTTP error / bad field) **silently falls back to the
  built-in snapshot**; and one extra safety net was added — the format returned by a URL (JSON or
  TLE) is **auto-detected**, so a mirror or proxy that ignores the parameter still parses.
- Cache key `cistrack.tle.v2` → **v3** (v2 entries carry the old convention; keeping them would let
  someone who opens the page right after the migration read stale data).

**A real bug was caught by our own cross-check assertions**: the first version **omitted
`NORAD_CAT_ID`** when building the normalised object, so the page wrote `00NaN` into the catalogue
column of every line → **in online mode the entire batch failed `twoline2satrec`** and silently fell
back to the built-in snapshot — a textbook "only breaks when online" hole. Fixed, and now guarded
permanently by smoke.

**Nine new smoke assertions**, the hardest of which **extracts those ten fetch/convert functions from
app.js and actually runs them**, comparing the output **byte for byte** with the build-side
`scripts/omm.mjs` (currently identical: `1 00203U 24240A   26289.19093506  .00001234  00000+0  12345-3 0  9994`).

### ⑤ Chapter 03: the three GEO satellites are drawn as **themed circles** with name labels (your request)

- They changed from "small dots like everything else" to **themed-stroke circles** (8 px radius) with
  the satellite name beside them.
- Labels are laid out **deterministically in a vertical stack**: the three are within ~1 km of the
  same altitude, so the previous random avoidance stacked their labels on top of each other; now they
  shift down by 13 px only on collision — predictable and identical every time.

### ⑥ Chapter 03 pan no longer drags the view out of its domain + a **pre-draw safety clamp** (this recurred several times; hardened this round)

- The `chartDrag` pan branch had **no clamping** (the other two paths — Shift box zoom and wheel
  zoom — both go through `clampChartView`), making it the only way to drag the view out of its
  domain (0–180° / 0–2200). Measured after dragging right: `x0 = −35.85`; after dragging down:
  `y1 = 4212.9`. It now goes through the **same** clamp as the other two.
- More fundamentally, a new `guardView(name, v, clampFn)` adds a "clamp once before drawing" step at
  the **three draw entry points** (`drawChart` / `drawNet` / `drawClimb`), warning on any out-of-range
  value (once per view name). So even if a future write path forgets to clamp, **the picture can no
  longer go out of range**.

### ⑦ Two-way linkage between the Orbits-Change chapter and the other chapters

- Forward: selecting a batch here syncs to the global selection set;
- Backward: selecting a satellite/batch elsewhere makes this chapter follow;
- A `climbSync` re-entry guard prevents the two sides from triggering each other in a loop.

### ⑧ README (zh + en) adjusted in sync (your request)

- The four badges (version / CSCN / Qianfan / MIT) now sit **on one evenly centred line, directly
  below the big CISTrack logo and directly above the language switch**;
- "Quick start" moved to just after "Project origin and credits";
- Removed the internal self-archive sections ("files not committed / rebuild chain / link rules") —
  they are not project documentation.

### ⑨ English review: 4 wording fixes + 4 items for your decision

All **255 UI strings** were reviewed one by one, plus a **structural alignment check** of the
documentation pairs (headings / version numbers / code fences / table rows / external links).
Overall the English passes; **4 fixes were applied directly** (`brandNote` missing its head noun,
`d_shot_disc` a word-for-word translation, `d_pend_sum` capitalisation, `notice_new_m` phrasing).
**Items you had already finalised were left untouched**; four before/after comparisons and four
bilingual multiple-choice questions are attached for your ruling. The full list is in the local doc
`维护文档/V1.9.5_英文核查_修正清单与待裁决项（2026-10-17）.md` (Chinese).

---

## [V1.9.4] — 2026-10-14

> A focused round after re-review: **new batches now enter the launch ledger automatically**
> (batch/group name, manufacturer, days in orbit for newly catalogued satellites), a full
> `maker` → `manufacturer` rename, and **publish-side redaction** (a new hard gate plus cleanup of
> existing text). Every change ships with a regression guard; `smoke` went from **752 → 756 PASS**.

### ① ★ New wiki batches enter the ledger automatically ("new satellites had no batch/group, manufacturer, or days in orbit")

**Root cause** (two layers):

1. The fetch script only kept rows whose COSPAR was **already in the ledger** → a new batch was
   dropped outright during the window where the catalog has satellites but the ledger has no
   metadata yet; and it stored only result/count, discarding date / rocket / site / payload / entry link.
2. The ledger is a hand-written constant, so a new batch stayed missing → the page showed
   "no ledger entry" → no batch name, no launch date → **days in orbit could not be computed**.

**Fix**:

- Fetch side: keep **ledger ∪ catalog** (`catalogPrefixes()`: COSPARs of satellites already on record);
  extract rows per `<td>` (each cell `{t, u}`, with `u` = wiki entry link);
  new `parseRow()` locates date/rocket/site/payload/result **by content**, not by column index
  (so it survives different column orders across year pages);
  `wiki_launches.json` gains `date / rocket / site / payload / u`.
- Build side: new `autoFillLedger()` fills missing batches from two sources:
  · **A wiki row** (measured for 26230: `2026-10-09` / `CZ-12Y10` / `HCSLS, LCC-2` / success / entry link);
  · **B TLE-name fallback**: when the wiki has no row yet, parse `GUOWANG 27 OBJECT B` → "低轨27组".
    Only whitelisted name shapes are accepted; anything else is **left unfilled** (an honest
    "no ledger entry" beats a guessed value).
- New `normBatchName()`: losslessly compresses the wiki payload into the hand-written style
  (`卫星互联网低轨27组 (9)` → `低轨27组`), otherwise `batchName()` cannot match and the English
  UI leaks Chinese (caught immediately by the i18n audit).

**Page side**: auto-filled rows show an "**自动补录** / auto" tag (honest distinction between
wiki-filled and human-reviewed); `_dayOnly` drops the fake `00:00`; an unknown target inclination
renders `-`; and a real bug was fixed — an empty date produced `dateMs = NaN`, which made the
descending sort undefined so the row vanished at random (26230 dropped off page 1 in testing);
it now falls back to the current time and sorts first deterministically.

**Measured** (real browser, the 26230 row):
Chinese `低轨27组 自动补录 | 长征十二号Y10 2026-230 | 2026-10-09 | 海商 LCC-2 | - | 7 颗 | 成功`;
English `LEO Group 27 auto | CZ-12Y10 2026-230 | 2026-10-09 | HCSLS, LCC-2 | - | 7 sats | Success`.

### ② Full `maker` → `manufacturer` rename

The English column label has long been `Manufacturer`, but identifiers, file names and CSS classes
still used the legacy `maker`. Now aligned throughout:

- Files: `mkmaker.mjs` → `mkmanufacturers.mjs`, `data/makers.json` → `data/manufacturers.json`;
- Identifiers: `MAKERS` / `makerOf` / `makerMap` / `makerCell` / `makerShortList` / `MAKER_ALIAS` /
  `MAKER_RAW` / `makerAliasSet` / `EN_MAKER` / `t_maker` → their `manufacturer*` counterparts;
- CSS: `td.maker` / `.maker-link` / `.maker-line` → `.manufacturer*`; data field `makers` → `manufacturers`.

**Visible copy (Chinese 「制造商」/ English "Manufacturer") was already correct and is unchanged**;
manufacturer data and links render exactly as before.

### ③ ★ Publish-side redaction (hard gate + cleanup)

Public files and release notes had drifted into **maintainer-local operational narrative** that is
irrelevant to anyone using the project. The fix is a **machine-enforceable gate**, not "remembering
next time":

- New `scripts/privacy_check.mjs`: scans every text file that lands in the repository and fails on a hit.
  Its rule is "**narrative that is only about the maintainer's own machine and is irrelevant to
  anyone using the project**". The concrete keyword list and exemptions live in that script's
  comments (they are not repeated here, so this document never reproduces them);
  it deliberately **does not** block generic words like "network unreachable", nor script file names
  that appear as historical facts.
- Wired twice: smoke executes it directly (so a local one-line change is caught immediately, with
  tolerance for a non-zero exit code), and the CI "offline self-check" step runs it too
  (in case someone pushes without running it locally).
- Cleaned ~60 existing spots: both workflows, `refresh.mjs`, `smoke.mjs`, `CHANGELOG.md/en.md`
  (V1.9.3 section), `README.md/en.md`, the V1.9.3 review checklist, the V1.9.0-1.9.2 merged checklist,
  and `scripts/e2e_include_offline.mjs`.
  **Kept**: script file names that are historical facts; and "user's original wording" style
  **product requirement** quotes (those are requirement provenance, not environment privacy).

### ④ Side investigation: can the wiki be fetched from the cloud?

Still no: MediaWiki `api.php` is blocked by Cloudflare exactly like the pages (measured 403 / challenge
page); a bot account is an **in-wiki editing** permission and does not solve cloud-side reading.
Wiki-side data continues to be maintained by a local task, as documented in the README and release notes.

### Tests

- smoke **756 PASS / 0 FAIL** (includes the redaction-scan assertion, auto-fill guards, and a
  batch-name translatability assertion)
- i18n **0 failures**
- visual **132 PASS / 0 FAIL**
- `scripts/privacy_check.mjs` **0 hits**

---

## [V1.9.3] — 2026-10-13

> A focused round of fixes after the user's re-review. Six UI/data changes plus root-cause fixes for
> two **silent failures** (the real cause of the two CI red lights, and the data pipeline's
> "succeeded but the data is old"). Every change ships with a regression guard;
> `smoke` went from **700 → 713 PASS**.

### ① Top-bar section tabs are now **right-aligned** (they used to hug CISTrack on the left)

The user: "the top-bar tabs are flush and follow CISTrack; the old version had the tabs' right edge at
the **standard spacing** from the CSCN/Qianfan switch buttons (i.e. the same consistent pixel distance
as the other buttons on the right), and the tab text on the same line as the button text."

| Item | Before | After |
|---|---|---|
| Position | first tab's left edge against CISTrack's right edge | **the whole row is flush right**: last tab's right edge → constellation segment's left edge |
| Criterion | `first tab left − CISTrack right < G` | **`tabs' right edge → constellation segment's left edge < G`** |
| Spacing | 22 px (hard-coded, **inconsistent** with the 12 px between buttons) | **12 px** (= the shared `G`) |
| Vertical | text baseline 1 px low | `line-height:32px` pinned → **same height** as the three buttons |

Measured (Edge headless, 1440 px): `gapTabsToSeg = gapSegToLang = gapLangToTheme = 12`,
and `tabCy === segCy === 30.5`.

### ② Intro paragraph's right edge now aligns with the rest of the column

The user: "the intro text box's right side is not aligned with the unified right edge of everything else
(the table above it and the search button below it)."

Root cause: `.hero-note` had `max-width:62ch` (a **character-count** limit, unrelated to the column's
pixel width) → on wide screens it was visibly shorter than `.hero-kv` / `.hero-search` in the same column.
Changed to `max-width:none` (fills the column). `.sec-lead`'s `82ch` was removed for the same reason.
Measured: `noteRight = kvRight = searchRight = 1386` (perfectly aligned).

### ③ Inclination distribution: the axis break is now a **fold mapping** (the two regions truly become one chart)

The user: "the upper bound of the LEO region should align directly with the lower edge of the GEO region…
the height in between is treated as non-existent, the two regions merged completely into one, instead of
the current state where they are drawn together but are still independent (zooming and panning causes the
page to jump between two regions of different nature; dragging up switches to the GEO chart rather than
genuinely drawing both in one chart)."

**The flaw in the old (V1.9.2) implementation**: the upper and lower bands each got height proportional to
their visible span → while zooming or panning the **relative heights of the two bands changed**, and
dragging across the seam produced a non-linear jump.

**New implementation**: a **fold mapping** `f(y)` (continuous, strictly monotonic):

```
f(y) = y                          , y ≤ 2000
f(y) = 2000 + (y − 35700)          , y ≥ 35700
(2000 < y < 35700 is collapsed to zero width; no data lives in that range)
```

Replacing the y axis with a linear axis over `f(y)` yields an **ordinary, continuous** chart — zooming and
panning are plain linear transforms on the folded axis, **a rigid body that cannot jump**.
The user's example holds automatically: `2000` and `35700` land on the **same pixel row** (measured: both
52.4), and `35800` sits 100 folded units above it.

Also changed:

- `brkYMap().Y()` **no longer returns null** (defined everywhere) — the curve is drawn straight across the break;
- `brkTicks()` now derives ticks from the **visible range** (LEO band dense as before, GEO band at `nTop`);
- `clampChartView()`'s vertical clamping now happens in **folded space** (the old version subtracted real
  altitudes, so the 33700-unit break consumed the whole span → the clamp was always misaligned — the other
  half of the "jumping" symptom);
- the break marker label now reads `2000~35700` (the folded interval).

### ④ Orbits-change chart: the y axis hugs the data range ("shrink the margins, magnify the differences")

The user: "shrink the top and bottom of the page to enlarge the view and show the differences between the
satellites of the selected satellite/batch/group."

**The old behavior** (measured on 26221, LEO-26 group): the y axis always started at **180**, while all
nine satellites sat between 1112 and 1137 km → the data occupied only **93%~96%** of the axis, and the
25 km spread was compressed into **2 pixels** — impossible to tell which satellite was higher.

**New behavior**: the lower bound moves up to just below the **data's lower edge**
(`mn − span×6% − 2`, never past the 180 floor), and the upper bound sits just above the **data maximum**
(floor: the visual height of `CLIMB_MIN_TOP`). The x axis got the same treatment: its right edge is now the
**data's last point** (extended to today only when the data is within 3 days of today) — the old version
always extended to today, wasting a large blank area for older batches.

### ⑤ Launch history: "Target inclination" / "Satellites" (column names + failure rows + `M/N`)

The user: "in the launch history, failed launches must show '-' for the design inclination (rename this to
'Target inclination') and the orbital elements (rename to 'Satellites'), and note that when not all launched
satellites belong to CSCN/Qianfan, write it as 'M/N' — e.g. if 3 satellites were launched and only 2 are
CSCN/Qianfan network or test satellites, write '2/3'."

| Case | Target inclination | Satellites |
|---|---|---|
| Normal, whole launch is this constellation | `50.0°` | `9` |
| Normal, carried other satellites | `50.0°` | **`1/2`** (M = this constellation, N = whole launch) |
| **Failure** | **`-`** | **`-`** |

The data layer (`pendingSummary` in `mkdata.mjs`) gained `tot` = the **total payload count** of that launch
(satcat's PAY count, **including** rideshares) — the page cannot derive this, so it must come from the data
layer. A real case exists: batch `24226` has `n=1 / tot=2` → renders `1/2`.
The section intro gained one explanatory sentence (one each in Chinese and English).

### ⑥ Very small magnitudes now use **standard scientific notation** (`1.23×10⁻⁵` instead of bare `1.23e-5`)

The user: "the BSTAR coefficients in the satellite table should use standard scientific notation
(10↑n…) to improve readability" (and asked to check the rest of the project for the same class of values,
**excluding things like 36500 km which "is not large"**).

New `fmtSci(v, n)`: splits `toExponential` into mantissa + **Unicode superscript** exponent (`⁻⁵`),
joined by `×10`. Applied to the **eccentricity** and **BSTAR** columns.

> **Why Unicode superscripts rather than `<sup>`**: the table is **exported as an image** (canvas redraw),
> and `<sup>` cannot be drawn on canvas → the export would lose the formatting. Superscript characters are
> plain text and render on both paths.
> Magnitude exemption: when `0.001 ≤ |v| < 100000` the plain-number path is used (the user explicitly said
> "36500 km is not large").

### ⑦ ★ The real cause of the two CI red lights: satellites with no history left the tri-state fields `undefined`

> Not on the requirements list — uncovered while investigating data-pipeline reliability.

**Symptom** (CI log): `A7: tri-state fields complete` reported "512 satellites: 400 in orbit / 105 raising" —
400+105 = 505 ≠ 512, **7 missing**; and `A7: working altitude is a 10 km step` also failed.

**Root cause**: `ORBIT_ST`'s rows are built **only from the history store**. A satellite with no history
points yet (just launched / just catalogued / history pool not yet covering it) is absent from rows → the old
code `continue`d → **`orb` / `wk` / `od` were all `undefined`** → both assertions failed.

**Why it can never be reproduced locally**: the local history store is complete (57 shards / 64495 records
covering 488 satellites), whereas CI **runs refresh first every time** — the newly catalogued satellites had
no history points at that moment. Another instance of "a test that has only ever run locally counts as never run".

**★ The CI log contained a red herring**: the `wk` output contained `950`, which looked like a "non-10-step"
suspect — but 950 is legitimate (`950 % 10 === 0`); the actual failure was that **satellites missing the field
never enter that Set at all**, which is invisible in the log. Both assertions' diagnostics were changed to
"**list the offending satellites**" instead of "the first 8 step values".

**Fix** (`mkdata.mjs`): a satellite with no history points → classified as **raising** (`orb=1`; conservative
rather than falsely claiming "in orbit"); `wk` is taken from **other members of the same batch** (same batch,
same altitude), falling back to 400; `od` left empty. **And always snapped to a 10 km step.**
**Reproduction**: temporarily removing one history shard to simulate CI → 8 satellites missing fields before
the fix, **0 missing / 0 off-step** after.

### ⑧ ★ Silent failures in the data pipeline: `refresh.mjs` had no timeout, and "success with stale data"

> The user: "my computer does run the task at 12:00/0:00, but I still get failure emails from GitHub, and the
> update time shown on the page is not the latest — there must be a serious problem with the data-update flow."

**Two real problems** (both in `refresh.mjs`):

1. **No timeout on network requests**: a bare `fetch()` hung for **over 12 minutes** (measured at stage S2),
   and S1~S5 each make several attempts across multiple name queries → in the worst case the task is killed
   while `git.lock` is still held (blocking `update_wiki.bat`).
   → Added a hard **20 s** timeout (`AbortSignal.timeout`); the whole run drops from "tens of minutes" to "tens of seconds".
2. **Silent success when no new data arrives**: when S1~S5 all fail, each step merely prints "0 new" and the
   process **exits 0** → downstream still runs mkdata/build/**push** → the task log says `updated and pushed`
   while the repository snapshot grows **older every day**, and the "TLE updated" line on the page stays at an
   old epoch — directly contradicting "the task succeeded".
   → Added a **data-freshness gate**: if the newest epoch is **more than 3 days** old → non-zero exit code **5**
   (distinct from code 4 for missing satcat), so the task/CI fails visibly.
   > The criterion uses the "newest epoch" rather than "did we fetch anything this round": upstream may
   > legitimately not update a given satellite for days, so "did we fetch anything" would produce false
   > positives; whereas "the newest epoch is old" can only mean a broken link or upstream stopped — both
   > worth reporting.
   > ⚠️ The two e2e scripts use stub data (fake epochs) → they must be exempted
   > (`CISTRACK_SKIP_STALE_CHECK`), because `exitCode` is **process-wide** and would pollute the test process.

**Measured** (2026-10-13, local): `ct_hulianwang.tle` newest epoch 10-09 18:21 (**3.41 days** behind),
`ct_qianfan.tle` 10-09 07:49 (**3.85 days** behind) → the gate fires correctly.
**CI data is healthy** (same-day CI log: `qf S5 OMM → filled 202, 0 failures`) → no false trigger.

### ⑨ A **concurrent-overwrite** hazard in the release chain (actually hit during this session)

The local scheduled task (`update_tle.bat`, 12:00/00:00) runs `build_release.mjs`, which copies
`refresh.mjs` / `app.js` / `smoke.mjs` etc. **SRC → REPO**. Editing REPO sources **while the task is
running** means the edits get overwritten by SRC's older copies — this session actually lost changes to
`refresh.mjs`, `template.html` and `smoke.mjs`.

**Workaround**: run `node sync_src.mjs` (a one-way REPO → SRC alignment) right after editing to level both
sides; `sync_src.mjs` prints "aligned N / overwritten M / created K" — check that `overwritten` is 0.

### ⑩ ★ The gate became the fault: the freshness check used the wrong epoch unit (caught by a real CI run)

After fixing ⑦ and ⑧ I manually triggered CI to verify — and a run whose **data was perfectly healthy**
(`gw 251 sats / qf S5 filled 19, 0 failures`) was judged "stale data" by the gate I had just added,
failing with `exitCode 5`:

```
❌ Data-freshness gate: newest TLE epoch is 20739.2 days behind
```

**Root cause**: the `epoch` field in `parseTLE` is the **raw TLE value** (`YYDDD.DDDDDDDD`, e.g.
`26282.76` = day 282.76 of 2026) — **not milliseconds**. The gate computed
`(Date.now() − 262.76) / 86400000` → **20739 days**.
(The name `epoch` sounds like milliseconds — before using someone else's variable you must verify its
**unit and type**.)

**Why local "verification" missed it** (this part matters more than the bug itself):
I had written a **second, separate parser** inside the verification script (correctly splitting YY/DDD),
which printed "3.41 days behind ✓" — **I verified the implementation in my head, not the one in the code**.

**Fix**:
- `tleEpochMs()` moved into `scripts/omm.mjs` (a pure-function module that **tests can import directly**),
  and `parseTLE` now stores an `epochMs` field;
- `omm.mjs --selftest` gained epoch checks: 5 parse assertions (including the 57/56 century boundary)
  + a **506-line real-TLE sample** (all must fall inside a five-year window);
- `smoke` gained 4 guards that **import the real function and assert on it** (no more source-regex matching).

CI re-verification (run 38349678820): `freshness: newest epoch 0.22 days behind (limit 3) ✓`,
`epoch self-test = 5 checks, 0 failures`, `real-TLE sample = 513 lines, 0 outside the window`.

### ⑪ ★ 6-digit catalogue-number compatibility audit (requested by the user; found three real gaps)

> The user: "because you have had several major incidents caused by the 5-digit numbering system, you must
> now do a compatibility audit to prevent it from happening again."

Background: CelesTrak has assigned **6-digit** numbers (100000+) to newly catalogued objects since
**2026-07-11**, while the classic TLE format's catalogue-number field holds only **5 columns** → such objects
appear in `.tle` text as "the last 5 digits of the real number" (`100203` → `00203`). The build side has
always restored them via the `omm_norad.json` map, but the page's **"fetch fresh TLE at runtime"** path was
missing two pieces — meaning **online visitors saw fewer satellites than offline ones (including every GEO
satellite)**, a gap that only appears when online.

**Method**: instrumented the **real artifact** with a probe, fed the real `.tle` text into `parseTleText`
and simulated `applyFresh`.

| # | Gap | Evidence | Fix |
|---|---|---|---|
| ① | **36 6-digit satellites had mismatched ids** (incl. all GEO) | Before: after `applyFresh` gw went **244→235** and ids changed `100203`→`203`, no longer matching the built-in data | `ommMap` injected into `satdata` (works offline too) + `parseTleText` now uses `tleRealId()` (pad to 5 before lookup); cache key `v1→v2` |
| ② | **Name filter dropped 14 satellites** (`NAME_OK` too narrow) | Real `.tle`: passed the filter **235/244** (gw), **257/262** (qf) | `NAME_OK` now recognises the name forms from the build side's `INCLUDE` allowlist → measured **244/244, 262/262**, exactly matching satdata |
| ③ | **S4 backup source compared placeholder vs real number** (never equal) | `parseInt('00203')` = 203 ≠ `o.norad` = 100203 | Restore through `OMM_IDS` first (the same convention as the history archiving block) |

The names dropped by ② (all of them included by name on the build side via the allowlist):

```
CX-20A/B/C (CSCN inclined-orbit test sats, group 02), CX-19, CX-26, OBJECT B
HULIANWAN GAOGUI-01/02/03   ← note the single G! These three are every GEO satellite
KL-ALPHA A/B, KL-BETA A/B (early Qianfan test satellites)
DTC TEST OBJECT A (2026-128A = Qianfan DTC-01)
```

**After the fix**: `applyFresh` leaves `gw 244 → 244` and 6-digit satellites `36 → 36` (unchanged).

**9 new guards** (smoke 713 → **722**), two of which measure **real data**:
the number of satellites passing `NAME_OK` on the real `.tle` **must equal** satdata's count;
and every NORAD named in the `INCLUDE` allowlist must really be in satdata.

**An honest note on ③** (so "normal" is not misread as "broken"): S4 has always printed "filled 0" in CI,
which looks broken, but that is by design — 6-digit objects are explicitly handed to S5, and the remaining
"missing" ones are mostly absent upstream. Measured: `S3 missing 208→filled 60; S4 missing 148→filled 0;
S5 missing 193→filled 193, 0 failures` (the main path covers everything). This is now documented in a code
comment so it will not be mistaken for a regression again.

### ⑫ ★ Two real bugs in table export (user re-review)

> The user's words: "① when printing the last two tables the chosen page range is not honoured (e.g. on
> page 3, choosing 'this page' actually prints pages 1–3); check and fix every print mode thoroughly;
> ② the printed table does not follow the label/centring rules, nor the font and form of the in-page
> table — the final printout should look close to the table as seen on the page."

**① The page range is ignored — three independent defects stacked**

| # | Defect | Code | What the user saw |
|---|---|---|---|
| a | **"Export this page" was really "accumulate from page 1 to the current page"** | `var from = 0, to = curPage;` | on page 3, "this page" gave **pages 1–3** |
| b | **"Export N pages" was really "pages 1–N"** | `var from = 0, to = min(mode, total) - 1;` | disconnected from "this page" |
| c | **Two different pagination schemes** | the screen used `SAT_PAGE + pageBounds()` (dynamic, from measured row heights); export used a fixed `PAGE_SIZE = 10` hard cut | screen page 3 ≠ export page 3 |

**Fix**:
- single page → `from = to = current page`; multiple pages → `from = current page, to = current page + N - 1` (**counted from the current page**);
- added `satPageBounds()` / `launchPageBounds()` (**reusing the screen's `pageBounds` verbatim**) → export "page N" is **row-for-row identical** to the screen;
- `shotTotalPages()` now returns `SAT_PAGES / LAUNCH_PAGES` (the real screen page count) instead of its own calculation;
- `shotMulti`'s legal upper bound became `total pages − current page + 1`;
- wording clarified in step: `Export this page` / **`Export next N pages`** / `Export all pages`.

**Verified** (Edge headless, injected into the real build):
`page 3 + export this page` → page text **`page 3`** (before the fix: `pages 1–3`);
`page 3 + export next 3 pages` → **`pages 3–5`**.

**★ This also uncovered a "silent data loss"**: `pageCount()` used `ceil(total cells / per)` (ideal
packing) while `pageBounds()` uses **greedy packing** (move to the next page when the row does not fit,
no backtracking) — the two diverge exactly when "the remaining space cannot fit the next row".
Measured: the satellite table has **251 rows**; the old `pageCount` gave 26 pages, but greedy packing
left **row 251 (idx 250) unable to fit on any page** → **it could never be seen on screen, and "export
all pages" missed it too**. `pageCount` now uses **the same greedy loop as `pageBounds`** (with a
fallback for "a single row exceeds `per`"); measured `missing: 0`, pages 26 → **27** (the extra page is
exactly the row that previously had nowhere to go).

**② The table form did not match the page — three places**

| # | Defect | Code |
|---|---|---|
| a | long text was **truncated by character count** (`cell.slice(0,39)+'…'`) instead of wrapped → looked like it overflowed the paper | old draw block |
| b | everything was **left-aligned** (`textAlign='left'`), while the page is `text-align:center` (first column left) | old draw block |
| c | column widths came from **text measurement + a 300 px hard cap**, unrelated to the page; row height fixed at `26*dpr` | old width/height block |

**Fix**:
- added **`wrapCell(ctx, text, maxW)`**: wraps by **available pixel width** (break on spaces first, hard-break over-long words, at most 4 lines, `…` only in extreme cases) — **almost every character is kept** instead of dropping by character count;
- **alignment now follows the page**: `th/td` centred, **first column left-aligned** (matching `tbody td:first-child{text-align:left}`); done via `ctx.textAlign` rather than manual offsets — manual offsets accumulate baseline/kerning errors until it "looks unaligned";
- **column widths prefer the page's real widths** (`getBoundingClientRect()` on `thead th`) → the exported proportions match the page;
- **row height is computed from the actual number of wrapped lines** (header included, and ready **before** the canvas height is computed, otherwise a wrapped header gets clipped).

**Verified** (Edge headless):
`wrapCell("在轨（~2024-03-14，GEO）")` wraps correctly into multiple lines;
exported `fillText` alignment tally = `center: 332 / left: 26` (first column + top bar, matching the page rules).

### ⑬ Chapter 3D orbits: visibility of GEO (user re-review; option "B" chosen)

> The user's words: "just use light points with different exaggeration factors for the different orbital
> shells — e.g. GEO satellites only need to read as clearly higher than LEO ones. Also make sure the
> coverage zones for different elevation angles match the actual situation of satellites at those
> altitudes, rather than being based on the exaggerated light-point positions."

**Investigation** (Edge headless, injected into the real build; canvas 1444×680, pitch=22°, `baseR=250.9`):

- the **three GEO satellite points are inside the canvas** (211–532 px from the centre) → this was not a
  "cannot be drawn" problem;
- but **pixel banding statistics** show the problem is **perceptibility**:

| Distance band (Earth radii) | Share of bright pixels |
|---|---|
| 1.00–1.25 (inner LEO) | 76.6% |
| **1.25–1.50 (main LEO shell)** | **74.5%** |
| 1.50–1.75 | 4.3% |
| 1.75–2.00 | 0.7% |
| **2.00–2.25 (where GEO used to be)** | **0.5%** ← a factor of **150** worse |

- and the **main LEO shell's orbit rings already ran off the canvas** (y = −11 … 687 on a 680 px canvas; 9 of 57 sampled points outside).

**Fix (option B)**: `HI_REF_Y` **2.2 → 1.75**
- GEO moves from "hugging the canvas edge" to "**1.22× the main LEO shell**" (still visibly higher), and the whole ring fits inside the canvas (using only 61% of the half-width horizontally);
- **⚠️ it must stay > `HI_KNEE_Y` (1.6103)** — otherwise the high-altitude segment gets a negative slope and GEO falls **inside** the LEO ceiling (worse than before). The 1.45 the user first suggested lands exactly on this constraint; it was explained with data and 1.75 was chosen instead;
- **`globeBaseR()` is untouched** — the Earth's size and the LEO visuals stay as they were (per the user's instruction not to shrink the Earth for GEO's sake).

**Coverage zones** (the user's specific reminder): verified that `covLambda(h, elDeg)` **has always used the
true altitude `h`** (from SGP4's `eciToGeodetic().height`), **independent of the exaggerated display
radius** — matching the user's requirement. A guard was added so it cannot be broken later.

### ⑭ ★ The Orbits-Change y axis left too much empty space at the top (user re-review, round 2)

> The user's words (with screenshot 1): "the default view of the Orbits Change chapter is still not
> right; there is too much space at the top — shrink the top margin so the lines representing the
> satellites' orbit raising sit in the middle of the image", together with reference screenshot 2
> (orbital-raising lines filling the whole chart, clearly layered).

**Root cause**: the previous round (V1.9.3 first pass) only fixed the **bottom** edge (a constant 180 →
hugging the data's lower bound) and missed the **top** edge:

```js
var hi = Math.max(mn + CLIMB_MIN_TOP - CLIMB_FLOOR, mx + span * 0.06 + 2);
```

`CLIMB_MIN_TOP(400) − CLIMB_FLOOR(180) = 220` is an **absolute height measured from the bottom edge**.
Once the bottom edge started hugging the data, this became "**axis height is always 220 km**".

**Measured** (test satellite group 11, 26120, full real history):

| Scheme | Axis height | Data share | Top margin |
|---|---|---|---|
| old | 226 km | **27%** | **158 km (70% of the axis)** |
| new | 75 km | **76%** | 9.4 km (symmetric with the 8.6 km bottom) |

Data spanning `451.6 … 508.6` (57 km) stretched onto a 226 km axis → all lines squeezed to the bottom,
which is exactly what the user's screenshot 1 showed.

**Fix: hug the data on both edges, with symmetric padding** (otherwise the data is pushed to one end —
the same problem seen from the other side):

```js
var span = Math.max(1, mx - mn);
var pad = Math.max(3, span * 0.09);          // symmetric padding
var lo = mn - pad, hi = mx + pad;
var minH = span * 1.3;                       // floor for the axis height = 1.3 × the span
if (hi - lo < minH) { var g1 = (minH - (hi - lo)) / 2; lo -= g1; hi += g1; }
if (hi - lo < 24) { var c0 = (hi + lo) / 2; lo = c0 - 12; hi = c0 + 12; }   // near-single-point fallback
if (lo < CLIMB_FLOOR) { hi += (CLIMB_FLOOR - lo); lo = CLIMB_FLOOR; }       // bottom still never below 180
```

**Real-browser pixel measurement** (Edge headless, canvas 1490×480, `getImageData` row statistics):
- content centre y = **244**, canvas centre = 240 → **centred** ✓
- top blank 16 px = **3%** (just the title row), bottom 8 px = 2%
- all ten bands from top to bottom contain content (before the fix the top was one solid empty area)

**Why the "absolute floor" is gone**: the `CLIMB_MIN_TOP − CLIMB_FLOOR = 220` rule was meant to stop the
axis collapsing to a line when the data span is tiny, but combined with "bottom hugs the data" it
necessarily created a top margin. It is now a **relative** floor (1.3 × the span), which preserves the
original intent without the side effect.

### Tests

smoke **700 → 722 PASS / 0 FAIL** (+22 V1.9.3 guards: end-of-curve value drawn once, audit prefix-skip,
top-bar right alignment and vertical centering, intro right edge, break folding (coincidence/continuity/
monotonicity/inverse), climb y-axis hugging, `fmtSci` output and both column wirings, launch-history column
names / failure rows / `M/N`, the A7 fallback, refresh hard timeout, the freshness gate and its e2e
exemption, **4 epoch-unit guards**, **5 6-digit compatibility guards**);
i18n **0 failures** (key union 228); visual **132 PASS / 0 FAIL**.

Also fixed 3 assertions that had **expired with the data** (all "look like a regression but are not"):
① the 6-digit batch shard list was hard-coded as `['26176','26187',…]`, and this round's refresh compaction
merged `26221` into another shard → now asserts "at least half of the batches containing 6-digit satellites
have shards";
② the section-04 y axis was hard-coded as `y0 === 180` → now asserts "the lower bound hugs the data's lower
edge (gap < 20% of the span)";
③ the `rr` (raising rate) missing-count threshold of 15 was too tight — fallback satellites (no history)
cannot have a slope by construction → now asserts "satellites with history must have rr, and those without
must belong to recent batches".

---

## [V1.9.2] — 2026-10-11

> Completes the **two unmet items** found while auditing the V1.9.1 task list against the build
> (see `V1.9.1_任务清单逐条核对表.md`). That audit verified each item independently through
> source-symbol checks + release-artifact checks + full data-layer statistics + all three test gates;
> 83 of 88 verdict rows passed, and the misses are exactly the two below.

### A7 "In-orbit status" column completed to three states (was only two)

The original implementation had only "In orbit / Re-entered", while the task list specifies
**three** states: In orbit / **Raising** / Re-entered.

**Data layer (new `ORBIT_ST` in `mkdata.mjs`)**:

| State | Criterion | Display |
|---|---|---|
| In orbit | 30-day **net drift** ≤ 1 km (LEO) / 3 km (GEO), **and** within ±30 km of the batch working altitude | `在轨（~2024-12-20，1100km）`; GEO shows `GEO` |
| Raising | still drifting, **or** clearly short of the batch working altitude | `变轨中（~2026-10-08，1043km (+3.16km/天)）` |

**The criterion was calibrated against real data, and went through three versions**
(all recorded in code comments so nobody "optimizes" them back):

1. **Least-squares slope** (same as the climb chapter's `climbRates`) → **failed**: batch 26108's
   altitude oscillates between 1071.4 ↔ 1086.5 (4~5 round trips in 14 days while the net change is
   only 0.04 km), so the slope was skewed to −1.3 km/day → all 18 satellites of that batch that had
   **already arrived** were classified as "Raising".
2. **Net drift** (median of the last third minus median of the first third) → immune to the
   sawtooth; 26108 fully corrected.
3. **Batch working altitude switched to the "highest cluster"**: in batch 24185 (Polar-02 group),
   only 4 of 18 satellites reached 1071 km — the other 14 sit at 800~974 km for the long run
   (e.g. 61552 has stayed at 846.9 since its 2024-11 launch). Taking the batch median would give
   880 km, which in turn misclassified those 4 **arrived** satellites as Raising. Clustering by
   descending altitude (break when the adjacent gap > 30 km) and taking the median of the top
   cluster gives **1070 km** ✓ (consistent with sibling batches).

Other conventions: working altitude rounded to **10 km** (Q26a), same altitude within a batch,
GEO written as `GEO` rather than a number (Q46, criterion = semi-major axis ≥ 42000 km, equivalent
to a period of ≈1436 min); "date entered the working orbit" is computed **only for the in-orbit
state** (a raising satellite passes through the working band on its way up — that is a pass-through,
not an arrival).

**Page layer**: new yellow `.st-raising` state; the climb-rate fragment is **colored on its own**
(green for positive / yellow for negative / gray for zero, and does not inherit the cell's yellow);
5 new i18n keys in each language.

**Hit a pitfall it had already fallen into once**: both `unpackSat()` and `build()` **rebuild
objects from a whitelist** (copying only the fields they list), so the new `orb/wk/od/rr` were
silently dropped again and the page degraded to `在轨（~—，undefinedkm）`. This time both places
now share one `EXTRA` field table, and a **regression guard** was added
(criterion: any field present in satdata must be carried through both places).

### Bilingual CHANGELOG (Q37 / Q38 / Q45)

New `CHANGELOG.en.md` (full translation, 1604 lines / 172 KB), same pattern as `README.en.md`,
with a language switch at the top. `CHANGELOG.en.md` was also wired into `sync_src.mjs` and
`build_release.mjs` (otherwise the source-alignment round trip would drop it).

### ★ "Orbits Change" chart rebuilt + seamless axis break + reclustered circles

**(1) Orbits Change chart (section 04) rebuilt** (user request: "follow График 01 on findrassvet.ru"):

| Item | Before | After |
|---|---|---|
| X axis | auto-fit to the data range | **left end = that batch's launch date, right end ≥ today** (launch → today) |
| Y axis | axis break (GEO floated in the upper segment) | **180 ~ data max × 1.04**, locked vertically (only the X axis zooms) |
| Colors | one color per batch | **an independent color per satellite** |
| Labels | NORAD numbers | **satellite names** (Chinese names in the Chinese UI, English names in the English UI), with **overlap-avoiding layout**; the right margin **widens dynamically** based on how many labels need to fit |

**(2) Axis break is now "seamless"**: the old implementation pinned the GEO segment to a fixed 70%
and floated it above the chart, so the two segments zoomed and panned independently. The new
`brkYMap(v, PT, ph)` allocates the upper and lower segments **in proportion to the visible range**,
so both share one transform — they **zoom and pan together, seamlessly**, treating the chart as
"the top of GEO directly connected to the bottom of the GEO display area, with the intermediate
altitude range not existing" (user's words). Section 04 uses the `nobrk` path (it frames by
180 ~ data max and does not need a break).

**(3) Clustering circles re-divided**: the user reported the circles were "**too thin and
overlapping each other**". The merge criterion moved from **screen space** (the old `rxRaw`,
now deleted) to a **data-space distinguishability threshold** (`CL_MERGE_Y = 80` km /
`CL_MERGE_X = 0.8°` — merge what cannot be told apart); line width **1.2 → 1.7**; labels got an
overlap-avoiding layout.

### ★ Network progress: time-range switch (All / This year / Last 3 months)

Three ranges added **to the right of the constellation row, on the same line** (a separate,
isomorphic `.ctl` aligned via `.controls{align-items:flex-end}`):

| Range | X-axis span | Cumulative baseline | Nodes |
|---|---|---|---|
| **All** | data start ~ today | 0 (full total) | **January 1 of every year** (sitting on the year's guide line) + today at the end |
| **This year** | **Jan 1 00:00 local of the current year** ~ today | the full total at the window start; the curve accumulates from 0 | **the 1st of every month** + today |
| **Last 3 months** | **the day three months before today** ~ today | same as above | **every 7 days from the initial date** + today |

Three design principles (so nothing existing breaks):

1. **`weeks` untouched** (the weekly sampling table is the base data);
2. **`delta` / `netShowInfoAt` untouched** — nodes carry only a **week index**
   (`netSpanNodes()` returns `{ms, wi, kind}`), so hitting the info window still reads the
   **full table** ⇒ the user's requirement that "**the info window still shows the full total**"
   is met at **zero cost**;
3. only the **curve's Y baseline** (= the full total before the window start) and the **X-axis
   span** change with the range.

Also: switching ranges goes through the **same** `cvSwap` non-linear transition as every other
button (button highlight responds immediately); X-axis tick **anchors follow the range**
(all → old convention; year → the 1st of each month; qtr → every stepD days from the window
start); `clampNetView` bounds follow the range; the range joined the preference system
(`PREF_DEF` / this section's "default settings" / snapshot / restore).

### ★ Two extra segments in the export bar + three watermark color rules

**Export bottom bar** (emitted only by section 05 Network progress; text follows the on-screen
range in real time):

```
… | 选择纵轴量 发射量（累计） | 选择时间段 全部
```

**Three watermark color rules** (`shotConstelState(view)` returns `{both, key}`):

| Case | Wordmark | Constellation name |
|---|---|---|
| Guowang only | **red** CISTrack | **星网** |
| Qianfan only | **blue** (same for SpaceSail) | **千帆** |
| Both selected | **left half red, right half blue, each half the length** | **星网+千帆** / `CSCN + SpaceSail` |

> **A real bug was fixed in the half-half path**: the right half used to be drawn with
> `fillText(BRAND, x + half - brandW, cy)`, shifting the whole text left by about half the
> wordmark width → the clip window showed blank → on screen **only the red "CIST" remained and
> the blue "rack" disappeared entirely**. The fix draws **both halves at the same x**, each taking
> its half via complementary clips. A source-level guard now catches this (earlier than a pixel
> assertion would).

### ★ End-of-curve value no longer drawn twice (user: "just show the last point once")

A user screenshot showed the **same number appearing twice, side by side** at the end of the curve.
The cause turned out to be **two independent draws** stacked on top of each other:

| # | Where | Form |
|---|---|---|
| ① | the curve segment's "end value" | right-aligned, just left of the curve's last point |
| ② | the end "today/latest" node label (`J.last`) | **bold**, left-aligned, with a halo ring |

Their x coordinates differ by only ~20 px, so on screen the end shows two identical numbers
(measured in Edge: with Qianfan only, `244` is drawn at `x=1306.3 align=right` **and** at
`x=1284.2 align=left bold`).

**Fix**: remove ①; the **end node label** takes over entirely — it is exactly what the user called
"the node showing today's latest count", has a more prominent form (bold + halo ring), and the
curve's last point and the end node share the same coordinate, so the value is never lost.

**A second layer of duplication was also found** (another cause of the same symptom):
`netPickLabels()` used to drop a label only when **positions overlapped**, but under the "This year"
range the Sep-30 monthly node and the "today" end node **happen to hold the same cumulative value**
(nothing was launched after that month) → two labels side by side showing the same number
(measured: `87` at x=802.3 and `87` at x=833.4, 31 px apart — under the 28 px threshold).
New rule: **any other node with the same value as the end node and nearby (±80 px / ±20 px) drops
its label** (the dot is still drawn) — the end node is the reference form, so it is kept.

**Guards** (two, to prevent regression):
- source: the right-aligned "end value" draw must never reappear (in case someone "fixes it back");
- runtime: for all three ranges × {CSCN only / Qianfan only / both}, within ±80 px / ±20 px of the
  end label's anchor, that same number may be drawn **only once** (the `netTexts()` probe records
  the text and coordinates of every `fillText` call).
  ⚠️ The criterion must be restricted to "near the end" — different nodes **coincidentally holding
  the same value is normal data** (the year range actually has two monthly nodes both at 87,
  480 px apart); that is not duplicated display.

### ★ A false-positive source in the reference audit: suffixed temp dirs were not skipped

Running `node scripts/audit_refs.mjs` locally reported:

```
✗ referenced but missing on disk:
    assets/background.js-<hash>.js ← referenced by .edgecdp-<ts>/…/service-worker-loader.js
```

It looked like a real problem, but the audit had **walked into the headless browser's user-data
directories** (the `.edgecdp-<timestamp>` dirs created by `visual.mjs` and friends). Root cause:
`SKIP_DIR` is an **exact-name match**, and these dir names carry a timestamp suffix → no match →
they were scanned (180 of the 213 "source files" came from these junk dirs).

**Why this had to be fixed**: a false positive is more dangerous than a miss — it is red locally
and green in CI (CI only checks out the repo and has none of these dirs), so over time nobody reads
the audit output carefully and real problems get drowned out.

Fix: added **prefix-based** skipping (`.edgecdp` / `.edgeprof` / `.cdp-` / `junk-`) and switched
`walk()` to the combined predicate. After the fix the scan went from 213 → **33 source files** and
the verdict changed from "1 class of problem found" to "passed".
> The same trap again: the `.edgecdp/` exact match in `.gitignore` also missed suffixed dirs and was
> changed to `.edgecdp*/` earlier. This time a smoke guard was added too (asserting the prefix-based
> skip exists and that the old exact-match form must not come back).

### Tests

smoke **650 → 668 → 696 → 698 → 699 PASS / 0 FAIL** (+18 A7 guards; +28 V1.9.2 guards: the three windows,
baselines and node rhythm, full-total info window, node hit priority, auto view, the two export-bar
segments, the three watermark rules, the half-half drawing position, non-overlapping labels and
left-edge flipping, non-intersecting clusters, and the axis-break enable condition; +2 end-value
guards; +1 audit guard);
i18n **0 failures** (key union 228); visual **128 → 132 PASS / 0 FAIL**.

Also fixed two **assertions that had expired with the data/environment**:
① A9's "three altitude bands at 50°" was hard-coded as `=== 3`, but the satellites of "LEO-25
group" (26213) launched in 2026-10 sit at 935 km (still raising) → it became 4 bands and failed.
Changed to "band count ≥ 3 and strictly increasing" (keeps the original intent of "adjacent
clusters must not be merged").
② visual's "no high-saturation pixels outside the plot area" threshold was 40; measurements showed
the 40~70 band is **grid-line / tick-label anti-aliasing** (light theme yields
`rgb 128/170/170 sat=42`, `128/128/191 sat=63`) while real data colors are `sat≥120` → the
threshold was corrected to **70**, and warnings now carry an `[edge]` tag + `sat=` + `rgb=` for
quick localization next time.
The same batch also fixed an **anti-aliasing spill**: in the `climb` section the guide line
(1 px wide, spilling ~1.5 px to either side) landed on the scan band
(measured `s0[right]@1220 sat=137 rgb=85/222/131`) → the guide line now runs from
`PL+pw+6 ~ PL+pw+10` (leaving a gap).

---

## [V1.9.1] — 2026-10-10

> Rounds 11 ~ 14 (merged release). The task list and decisions (Q1–Q48, A1–A20) are in
> `V1.9.1版本任务清单（第十一轮）.md`; the per-version technical details are in the local `PROCESS.md` (not committed to the repository).
>
> Theme of this release: **section reorder and rename · major search expansion · full GEO support · history database completion · brand animation rework · a batch of performance and correctness root-cause fixes**.

**Section numbering change (important)**: 04/05 are swapped — **04 = Orbits Change Status** (formerly "Raising Status"), **05 = Network progress**;
this also fixes two **long-standing numbering bugs** (the satellite table was actually 06 and the launch history was actually 07, while old versions kept writing 04/05).

| Group | Content |
|---|---|
| **A15** | Section exchange + rename (22 touch points verified one by one), pill order and labels synchronized, i18n three-part key set complete |
| **A13** | Table-header wording fixes (including 2 real bugs) |
| **A19** | **Three parallel search pools**: main pool + `dead` (re-entered) + `pend` (not yet cataloged); click-to-jump + the corresponding tooltip; also fixes "**multi-word search completely broken**" |
| **A3** | Selection-hint pill made tri-state (all selected / selected / **currently no TLE data** · inverted); fixes `d_sel_all` being overwritten by a same-named key |
| **#3/#4** | Orbits Change chapter **colored multi-line** (one color per satellite using the **golden angle 137.508°** — even distribution would recolor everything every time a satellite is added) + selected highlight, others dimmed (Q5) |
| **A7 / A10 / A11 / A17** | "In-orbit status" column (In orbit / Re-entered / GEO); full spec for re-entered rows (gray frame, excluded from linkage, searchable); re-entry rules for launch records + popup X/T counts; 6-digit catalog-number satellites **collection path fixed, now properly ingested** |
| **A1** | Info window gains an "orbital altitude change" row (shows `—` when it is the first historical point) |
| **A6 + Q19** | Orbits Change chapter selector rework (launch time descending, single satellites included, latest selected by default) + chapter 03 batch dropdown descending, top entry always "all satellites" |
| **A8** | Network progress: the test-satellite phase uses **the constellation's own color dashed line** (Q23=A, cut by time: solid line for everything after 2024-02-29) |
| **A9** | Inclination Distribution's **dashed cluster circles** (binning 1°×25km, members ≥8, merge overlapping clusters, fade out on zoom, not part of hit-testing); radius takes 2.2σ as a compromise with visibility |
| **A18 + Q41/Q43** | Full GEO support: chapters 03/04 use a **broken axis** (the broken region 2000~35750 hidden, upper segment 35750~35850, top/bottom 70:30, **values inside the broken region return null so the curve breaks naturally**); chapter 02's 3D globe cannot use a broken axis → switched to **segmented exaggeration** (LEO ≤8000km still 2.4×, gentle slope in the high-orbit segment, GEO brought in from 14.47 Earth radii to **2.2**) |
| **A12** | Both charts gain a y=100 km atmosphere boundary line (unconditional in 03, only in semi-major-axis mode in 04) |
| **A20** | Orbits Change chapter hover no longer pops the info window; changed to "**show and pin on click only**", consistent with chapter 05 |
| **#9** | The two lines of text on the loading page are **hard-coded into the HTML** (text is present on the first frame, no longer just a ring) |
| **#2 / #10 / A5** | **Site-wide frosted glass unified** (9 parameter sets → two `:root` variables, 18 paired sites); transitions **disabled site-wide** during switching (root-causes "CSCN/SpaceSail button text briefly disappearing" — the background and text colors interpolated toward each other and collided on the same gray); the frosted-glass exception list expanded from 1 to 17 |
| **#6** | Horizontal-axis **time tick ladder**: chapters 04/05 consolidated to a single `tickStepDays()`; fixes "deep zoom → step falls back to 1825 days → **ticks vanish entirely**"; axis start = the earliest launch record (early test satellites kept on the chart, distinguished with dashed lines) |
| **#7** | Transition generalized `chartSwap → cvSwap(cvId, apply)`: chapter 05's two controls + chapter 04's one control are all wired into the same curve |
| **#8 + Q6** | Fullscreen geometry and redraw: `drawClimb` added to 3 paths (previously **never** redrawn in fullscreen → the old bitmap was stretched, 1.43× on real horizontal devices); the Orbits Change chapter's `chart-wrap` under border-box **subtracted climb-bar twice** → geometry aligned; button-column bottom margin gains a touch safe-area value |
| **A2 + A4** | Orbits Change chapter export bottom bar **six segments** (picked node / latest node / ±Δ semi-major axis + interval days; the 6th segment colored green for positive, yellow for negative, gray for 0), new session state `climbPickNode`; export bottom bar **all rows unified to white** |
| **A14** | The English completeness audit extended to the **export path** — caught 3 real issues: ① **the export image bottom bar's constellation name was always Chinese** (`shot_gw/shot_qf` defined since V1.9.0 but **never referenced**) ② 3 inline Chinese strings ③ two historical suspicions confirmed correct and locked down with guards |
| **A16** | README **language switching**: `README.md` (Chinese default) + `README.en.md` (full English counterpart), cross-linked at the top; an **animated wordmark** added at the top |
| **1.5** | **History backfill**: the criterion corrected from "has history" to "**has *enough* history**" (a single point cannot form a line) → 33 satellites matched; also fixes **two silent failures** (see below); coverage 506/506 |
| **Top bar** | Desktop **restores section text labels** (new order, new names, excluding the relocated TLE update time); not shown on touch; auto-collapses when space runs out |
| **Brand animation** | Sweep reworked (see below) |

### "Silent failures" and correctness issues fixed in this release (all of the **no-error, looks-fine** kind)

1. **`data/satcat.csv` missing → three features silently zeroed out** (re-entered flag / ledger decrement / search pool top-up), while the build still succeeded.
   Now: mkdata emits a prominent warning + writes `satcatOk` into the output + **the build refuses to produce artifacts when satcat is missing** + refresh uses `exitCode=4` when there is no old copy.
2. **`scripts/climb.mjs` never committed** (the repository "referenced a file that does not exist in its own tests" for a long time) → restored into the repository + new **reference-integrity health check** `scripts/audit_refs.mjs` (hooked into CI).
3. **Newline platform differences**: `core.autocrlf` made 4 assertions that depend on `\n` **fail locally but pass on CI** → `.gitattributes` (`eol=lf`) + assertions no longer depend on newlines.
4. **1.4-D's "in-orbit status" column never took effect**: `build()` did not carry `st/dt`, and `unpackSat()` rebuilt the object by whitelist and dropped them again → fixed both + strengthened the assertion.
5. **Multi-word search completely broken**: it matched the "last word" instead of "all words" → changed to judge by **number of matched words**.
6. **wiki.json / history/ regressed by stale artifacts** (the former 257/253 → 248/244; the latter 8154 → 8124 points and even deleted a shard) → two "no-regression" guards.
7. **`history/` and `data/history` diverged bidirectionally**: development happened inside the git repository, while the local scheduled task's SRC pointed at an early standalone directory → it would **push the old source back into the repository** (at the time it narrowly avoided doing so thanks to a TDZ crash). Response: new `sync_src.mjs` performs **one-way source alignment** (repository → SRC, run before the scheduled task starts), eliminating this by construction.
8. **Two Space-Track issues**: ① a credential field-name mismatch (`SEC.username` vs the `user` returned by `loadCreds()`) meant login had actually always been failing, yet "has cookie" reported success → now **must actually query once after login**; ② **Alpha-5 catalog numbers** (`A0211` = 100211) were not recognized by the line-start regex → data for 6-digit-number satellites was silently discarded (92 KB sitting in cache yet "0 records parsed").

### Brand wordmark animation rework (user: "the switch isn't smooth, there's a stutter in the middle, and it isn't long enough")

Three causes stacked on top of each other, each confirmed by measurement:

| # | Root cause | Fix |
|---|---|---|
| ① | The easing's final segment is too steep — it borrowed `--ease-slow-fast`, whose **terminal slope is as high as 27** (the last 2% covers 54% of the distance) | Made it its own `--ease-brand: cubic-bezier(.4,0,.2,1)` (**terminal slope 0**) |
| ② | Duration too short — it used `--anim-half` (260ms, which is only the **half-way point** of a four-way animation) | Made it its own `--brand-sweep: 520ms` |
| ③ | **Strokes momentarily thinned** — the old implementation wrote `color:transparent` during the sweep, while the stroke is `-webkit-text-stroke: .85px currentColor` → the stroke went transparent too | Changed to **two complete glyph layers + a `clip-path` reveal** (measured: the old implementation dropped edge pixels by **−264** during the sweep, the new one gained **+174**, a 438-pixel difference; the new implementation's sweep frame and its static frame have **pixel-identical** bounding boxes) |

### Performance root-cause fixes (the **real** source of the stutter)

Real-browser measurement: the half-way point of a constellation switch (`ANIM.half = 260ms`) had one **120ms long task**, and the brand sweep (the clip-path transition is **main-thread** driven — adding `will-change` does not help, the compositor path was ruled out by measurement) froze for exactly 133ms at the **25%** mark.

The culprit is `measureRowUnits`: it renders **all 262 rows** into an offscreen table and measures the height row by row (a single `renderTable` takes 43~52ms; called twice during the half-way = 95ms).
But the CSS fact is that `.ltable td` is **all nowrap**, and only `.ltable td.maker` can wrap → **row height is purely a function of the manufacturer cell**, and manufacturers are attached **per batch** → **rows in the same batch necessarily have the same height**.
So **measure just one row per batch** (≤59 rows), and change the cache signature from `getBoundingClientRect().width` (the whole page is shifting during a constellation switch, dragging transforms in → the cache never hits) to `clientWidth`.

**Measured comparison**:

| Metric | Before fix | After fix |
|---|---|---|
| Half-way long task | **120 ms** | **0** |
| Max frame interval | 133 ms | **17 ~ 33 ms** |
| Sweep progress | froze 133ms at 25% | **advances every frame** |
| `renderTable` | 42.6 + 51.9 ms | **8.4 ms × 2** |
| `rebuild` / `afterConstelSwap` | 59 / 55 ms | **17.4 / 12.7 ms** |

### Other

- **README**: removed outdated page screenshots (those three images are incomplete and no longer of reference value); badges changed to **one line**; version bumped to 1.9.1;
  added an **animated wordmark** `assets/cistrack-logo.gif` at the top (1581×292 / 50fps / 4.88s,
  **first and last frames identical pixel for pixel** so the loop is seamless — generated deterministically frame by frame with the same parameters as the page, not a screen recording).
- **Repository slimming (Q1)**: deleted the 8 old snapshots at the repository root (`CISTrack_v1.5.2 … v1.8.0.html`, about 5 MB);
  from V1.9.1 onward only "current version + previous version" are kept; older versions live in `git log` or the local `archive/` baseline.
- **Repository description and topics** synchronized: no longer calls itself "purely offline" (the page goes online to fetch TLEs, loads history shards on demand, and reads wiki.json),
  the `offline` tag removed; the CSCN / SpaceSail badges are now clickable, pointing to the corresponding encyclopedia entries.

### Tests

smoke **413 → 640 PASS / 0 FAIL**; i18n **0 failures** (10 new A14 guards); visual **128 / 0**;
plus some one-off real-browser probes: top-bar labels **16/0**, brand sweep **4/0**, performance **long tasks 0**.

---

## [V1.9.0] — 2026-10-09

> Round 10, 19 requirements (R1–R19) + the historical orbit database (the core addition of this release).
> New chapter "**05 Orbits Change Status**": each satellite's **semi-major-axis climb curve** from insertion to working orbit, backed by a self-built historical orbit database.

| # | Requirement | Delivery |
|---|------|------|
| R1–R16 | Main body of the round-10 list | Section renumbering (05/06/07), assorted visual and interaction fixes, all accepted via smoke (358 PASS) and real-browser measurement (124 PASS / 0 FAIL) |
| R17 | **New chapter "Orbits Change Status"** | Standalone chapter, pill button "Climb/C". The data source references findrassvet.ru's ТЕМП algorithm: **±2-day window least squares** to derive the climb rate (the fit must **center x** — squaring raw millisecond timestamps directly causes catastrophic cancellation: uncentered error 2.9e-9 → 1.7e-16 after centering); vertical axis 0~2000 km **clamped at the top**; altitude above ground = Brouwer semi-major axis − 6378.137; grouped by batch; the exported image carries the climb-rate column; two-way linkage with the global selection. Only the Brouwer semi-major axis is stored (one model, one value) |
| R18 | **Self-built historical orbit database** | Two-tier architecture: **source DB** `data/history/<batch>.json` (v1 triples `[norad, ms, semi-major axis]`, `refresh.mjs` appends automatically every day) → **published DB** `history/` (v2 compact encoding + per-batch sharding + index, packed by `mkdata.mjs`). The page loads **on demand**: the first screen fetches only the index, fetching a shard only when a batch is selected, LRU caching 24 shards; three-level degradation (external shard → built-in 60-day slim fallback → "no historical data"). **Capacity re-estimated for the tens-of-thousands to hundreds-of-thousands scale**: change-driven sampling (dense during the climb phase, 1~2 points per month during the stable phase and at most 24 points per satellite) + v2 encoding (norad stored once, days relativized, about 10 bytes per point) → **100k satellites × 20 years ≈ 42 MB** (naive approach 2.26 GB, 54× smaller) |
| R19 | **Historical data source delivered** | Data comes from **Space-Track's GP history element set** (gp_history). The **command-line login path** was proven end-to-end (measured) (`ajaxauth/login` + session cookie — the earlier conclusion that "command-line always 401" was because login was not performed); full history elements from 2023 to now for 436 cataloged satellites have been downsampled by day (≤2 records/day) into the source DB. Key points of the command-line bulk-fetch script: batched queries (10 satellites/request + windowing by year), `format=tle` (160 bytes each, 10× lighter than OMM JSON), raw responses cached to disk for resumable runs, 3 s request interval for quota protection |

**Pitfalls from this round (to avoid repeating)**

- **Three TLE column-offset errors** (each once caused "not a single byte could be stored" or an entire batch being flagged as duplicates): COSPAR takes `slice(9,14)` (taking 15 chars would include the shard letter A); the epoch day takes `slice(20,32)` (including decimals; taking only integer days would be flagged as duplicates); the 3LE format's first line is the satellite name, `l1=L[1]`, `l2=L[2]`.
- **Space-Track queries**: `nullsort=ignore` makes the whole `gp_history` query return 400 (do not add it); the subquery clause must come before `/format/…`.
- **The default batch must be taken from the index**: the built-in fallback has only 1 point per satellite and cannot compute a batch; inferring the default batch from the curve would cause **not a single shard to load**, and the page would forever show "no historical data".
- **Chapter 05 fullscreen canvas CSS**: must use `--climbbar-h`; mistakenly using chapter 04's `--fsbar-h` squeezes the canvas by 17px.

---
## [V1.8.0] — 2026-10-08

> Round 9, 17 requirements + 1 addition (⑱) + 4 confirmed defects found during the read-only investigation phase (D1–D4).
> The list and resolutions (Q1–Q11) are in `V1.8.0版本任务清单（第九轮）.md`.
> This round was authorized by the user to be **completed in one go and released directly** (a special case).

**Visual keynote**: black-gray base + blue accents; orange is **no longer the primary color**, retained only on the cover-style short dash and the third line's byline in exported images.

| # | Requirement | Delivery |
|---|------|------|
| 1 | Chapters 2/3 mobile tap anomaly | **Q1 ruled it a false positive; no code changed this round.** The read-only investigation conclusion is on record: the tap chain itself works (pointerdown→up→click complete, 9/9 canvas hits); the only real suspects are "window A occupies 20.7% of the screen in mobile fullscreen and eats clicks" and "synthetic-click dedup split across the three chapters" |
| 2 | Breathing state changed to **themed fill flashing** | Applies to only two "live" buttons: the in-page `.time-val` and the live button in the fullscreen drawer; fill color = theme color (CSCN red / SpaceSail blue), text black in light mode and white in dark mode. The old version was "themed border breathing"; changed to whole-block fill breathing |
| 3 | Help / Reset-all-defaults changed to themed fill | "Help" (footer) and "Reset all default settings" (chapter 0) = `--row-sel` fill + `--fg` text (white in dark / black in light), hover brightens by 14%; **when no setting has been changed in the page**, "Reset all default settings" degrades to a transparent background + gray text + hairline border. Each chapter's "Default settings" = **themed border, no fill**; when the chapter has no changes, no themed border and gray text (`.sec-clean`) |
| 4 | Four toggle animations (Q4 all selected) | ① Switch↔canvas sync (name/orbit/visibility cone/visible inclination → 520ms alpha tween) ② color-mode interpolation (per-frame color mixing among by-constellation/by-batch/by-inclination) ③ observatory-point mode enter/exit fade ④ **table page-flip "fade out → fade in"** (260ms, `fadeTableSwap()`) |
| 5 | Paginator page number clickable to jump | The current page number changed from plain text to a button; clicking turns it into an input in place (`.pg-in`), Enter/blur commits and clamps to a valid page |
| 6 | Satellite table "batch/group" bold high-contrast | `.batch-link` changed to `font-weight:800` + `var(--fg)` (dark=white / light=black) |
| 7 | Light/dark toggle transition stutter optimization | The culprits are the **full-table reflow** inside the view-transition callback and the site-wide per-frame recomposition of `backdrop-filter`; changed to freezing reflow during the transition and converging in one pass afterwards. Duration and form (circular wipe 560ms) unchanged |
| 8 | New **03.5 Network progress** line chart | Inserted between 03 and 04. The horizontal axis is **by week but labeled with the corresponding date** (`YY/MM/DD`, not "week X"); the vertical axis has two definitions — **launch count** = cumulative number of satellites launched (including launch failures and partial successes; those without a number written on the page are excluded), **in-orbit count** = number with the latest TLE ＋ number launched but not yet cataloged whose launch record is a success; the two curves take **this page's theme color** (CSCN red / SpaceSail blue) |
| 9 | SpaceSail's earliest two groups of 4 test satellites have no satellite records | **A data-definition issue, not a bug** (German KLEO payloads, not in the NORAD SpaceSail grouping, hence no in-orbit data). Per Q6, "keep as-is + add a note to the corresponding two rows in the launch history" |
| 10 | README revision | Added an **English intro** (per Q8: translate the Chinese content normally, without sales pitches); constellation full names/aliases unified as `星网（国网 / GW / GuoWang / SatNet，代号 CSCN）` and `千帆星座（千帆 / Qianfan / Thousand Sails / SpaceSail，G60）`, with shields badges taking on the "theme tint"; the dual-data-source table reordered to "conclusion first, then table", removing in-cell line breaks; the closing byline and the in-page note aligned to "本页面由 小橙子的宇宙Jackoraniverse 使用 AI 工具生成，灵感与最初版本来自于 Где «Рассветы»（Bureau 1440）的页面风格与布局" |
| 11 | Mobile fullscreen cannot tap to select satellites | Same as requirement 1; Q1 ruled it a false positive |
| 12 | Launch-time column + mission-result column | The satellite table gains a "launch time (GMT+8)" column; the launch history gains a "mission result" column, data from the **satellite encyclopedia's yearly launch-records page** (`scripts/fetch_launch_results.mjs` → `wiki_launches.json` → `mkdata.mjs` merged into `launches[*][6]`) |
| 13 | Verify column labels and record centering in both tables | Measured header and cells are both left-aligned, consistent; no change needed; added a guard assertion |
| 14 | Data injection + update strategy | Inject the day's latest TLE and encyclopedia data (TLE epoch, entry statistics, yearly launch records all from the same batch); update strategy per **Q7 A＋B**: A harden the local scheduled task (retry + logging + `git.lock` mutex), B move the TLE pipeline to GitHub Actions every 12h (wiki stays local, since it has to pass the WAF) |
| 15 | Rename/text CN-EN sync + "?" popup copy sync | Use `i18n.mjs` for static four-way checks + runtime four-pass scans; fill in the `Qianfan/CSCN` prefixes for `n_gw/n_qf`, the `paren()` helper, and `batchName()`; sync the "?" help popup CN/EN |
| 16 | Map chapter control reorder + enhanced restore-defaults + hint-button merge + content moved up | Control order aligned with chapter 02; "Visible inclination?" and "Zoom?" **merged into one** help button (root-causing "? taking up a whole line"); body text moved up one line, and the "select ground observatory point" row stays on its own. The chapter's "Default settings" upgraded to the **same definition** as "Reset all default settings": the time slider **tweened** back to live + the observatory-point group back to factory + this chapter's view (map zoom/pan / Earth attitude) back to factory |
| 17 | First two chapters' drawers changed to the homepage layout + drawer-area fix | The drawer changed to the homepage's control layout, **with the full controls but no search box**; the two chapters that have drawers have the same width (`min(380px, 82vw)`) |
| ⑱ | Coordinate-chart images overflowing the axis lines (new) | In both the "Inclination Distribution" and "Network progress" chapters (**in-page + fullscreen**, **any screen ratio**), all drawn content is **clipped** at the horizontal and vertical axis lines: `ctx.save(); beginPath(); rect(...); clip()` before drawing |

**Two "fake fixes" root-caused this round (recorded to avoid repeating)**

- **The chapter "Default settings" time-slider tween did not actually take effect** (frame-by-frame caught `[30, 0, 0, …]`, i.e. a jump). There are **two layers** to the real cause:
  ① `timeOffsetMap` / `timeOffsetGlobe` are themselves inside `PREF_SEC`, and `resetSection()` first **overwrites these two keys to 0** via `p[k] = PREF_DEF[k]`, and only then reads `p.timeOffsetMap` for the start value → always 0, `if (off0)` never holds, and the tween branch is never entered at all;
  ② even if it were entered, `animateTo()`'s start point takes the closure variable `shown`, while `syncTimeUI()` **writes `el.value` directly** without going through `applyV()` → `shown` stays at the old value → `from === target` → the very first statement `applyV(target)` snaps.
  Fix: read the start value before the overwrite; `animateTo()` re-reads `shown = +el.value` when no tween is running. The assertion changed to a **synchronous criterion** (the slider must still be at the start value at the instant `click()` returns) — independent of frame rate, 100% certain.
- **CDP had long failed to observe the app's internal state** (`chartRect` / `clampChartView` / `netDateLabel` all `undefined`). The real cause is that `app.js` is **entirely wrapped in an IIFE**, so none of its internal declarations are on `window`. Fix: `visual.mjs` copies the release artifact to a temp directory on the D drive and injects a read-only exit `window.__CISTRACK__` only **after the main IIFE header** (all members are getter functions), opens the copy in Edge → **zero pollution of the release artifact**, and asserts that the copy is byte-identical to the release HTML except for this one injection.

**Regression (all measured)**

- `smoke.mjs`: **332 PASS / 0 FAIL / 0 errors**
- `visual.mjs` (real browser, Edge via CDP): **115 PASS / 0 FAIL / 0 SKIP**
  — including the new "full-viewport × CN-EN × dark-light layout matrix" **52 sets** (13 widths 320→1920), criterion = no horizontal overflow + no element crossing the section's right edge, both categories all green.
- `i18n.mjs`: static four-way checks + runtime four-pass scans **all pass**

**Test infrastructure (new this round)**

- The probe-copy mechanism (zero pollution + byte-for-byte self-proof) replaces the practice of "stuffing code into the release artifact".
- Requirement ⑱ uses **pixel-level criteria**: scan 9 views (default + slight translations on four sides + corner zooms) over the 1px/3px bands outside the drawing area, requiring the count of high-saturation pixels to be 0 (inset 6px on both ends to avoid tick labels).
- Out-of-bounds criteria loosened to exclude 6 classes of **false positives** (`.bleed` / `.canvas-wrap.wide` / inside `.table-wrap` / `.sat-info` dragged out (explicitly allowed by V1.7.2 requirement 11) / `display:none`, `visibility:hidden` / zero size / resting entirely outside the viewport).

### Pre-release wrap-up (same day, fourth full regression pass)

This pass only does "**root-cause recurring false failures + remove machine traces + land the A＋B automation + clean the workspace**", without changing any page behavior.

**① Root-cause 3 false FAILs (`visual.mjs`, an assertion-selection issue, not a product regression)**

In the fourth full regression pass, `map` failed 3: "top-left corner can also be selected (info window does not block clicks)" + 2 cascading
"info window still present after selection then mouse moves away" / "info window width unchanged when dragged". After checking the evidence item by item, they were classified as **problems of the test itself**:

- In the same loop, "map: a clean click can select" and "map: still selectable after an 8px finger wobble on press" **both PASS** — these two go through a
  **full-canvas scan**, showing hit detection and the tap chain are completely fine; the failing one went through a
  restricted scan **deadlocked to the canvas's top-left 4/16 × 4/12**.
- CSCN inclination 50°, SpaceSail 89°: under equirectangular projection **the high-latitude band may simply have no satellites at all** — at that moment the top-left corner happened to be empty.
  This is neither a regression nor reproducible (two runs on the same day gave different results).
- Fix: `findPoint()`'s `cornerOnly` changed to **progressive expansion "top-left corner → top-left mostly → full canvas"**,
  and the actual landing point is written into the assertion hint; **only judge FAIL if the entire canvas has no light point**.
  The assertion name changed to the position-neutral "an on-chart light point is selectable (the hover tooltip does not block clicks)", to avoid the name masking the real landing point.
  In addition, the "top-left corner not covered by the info window" check was changed from "only the `!pc` branch" to **checked for all three charts every time**.
- Net effect: `globe` upgraded from "SKIP + 1" to a full 4, and `map`'s 3 false FAILs zeroed → **115 PASS / 0 FAIL / 0 SKIP**,
  and it **no longer depends on the luck of "there happens to be a satellite in the top-left corner at that moment"**.

**② Remove three machine-absolute paths (real leaks, caught by `build_release.mjs`'s privacy scan)**

| File | Was hard-coded | Now |
|---|---|---|
| `visual.mjs` | Browser path + a local `D:` path in the temp-directory candidates | Env var `CISTRACK_EDGE` (compatible with `EDGE_PATH`) → common install locations per platform → `PATH` |
| `mkmaker.mjs` | Same as above, and the profile directory hard-coded a local drive letter | Same as above (`CISTRACK_TMP` / `TEMP` / `TMP` driven) |
| `scripts/fetch_*.mjs` | A local `D:` path in the temp-directory candidates | Env-var driven |

**Root-cause fix**: `build_release.mjs`'s privacy scan previously covered only "root files + `data/`";
`scripts/*.mjs` and `.github/workflows/*.yml` **had never been scanned** — that is how the two above leaked out.
Both file classes are now included in the scan, and a "local temp directory" check was added.

**③ Internal process docs no longer enter the repository**

The three round documents that had mistakenly entered the repository (containing local absolute paths) were moved out and kept under the local `过程归档/历史清单/`;
`.gitignore` gained `*任务清单*.md` / `*验收检查清单*.md` rules, to prevent `git add -A` from bringing them in again.

**④ A＋B automation delivered (requirement 14 / Q7)**

- **A · Local task hardening**: `update_tle.bat` / `update_wiki.bat` rewritten — on failure **retry ≤3 times** (interval 90 s),
  the two tasks **share a `logs/git.lock` mutex** (stale lock auto-cleared after 5 minutes), `git pull --rebase --autostash` before pushing,
  explicit git identity (so commits work even when there is no global `user.name` on this machine), and the whole process logged to disk.
  The two scheduled tasks' **timeouts were relaxed from 45/20 minutes to 2 h / 45 min**, to avoid being hard-killed mid-retry (`StartWhenAvailable` was already on).
- **B · Cloud**: new `.github/workflows/update-tle.yml`, running every 12 hours (Beijing 16:00 / 04:00)
  `refresh → mkdata → build → release`, `concurrency` serialized, `pull --rebase` before pushing with one retry.
  The satellite-encyclopedia side stays local — it must pass Cloudflare's WAF, which data-center IPs cannot.

**⑤ Wording and consistency**

- README: the time-slider entry's "now" changed to **"Live"** (the button renamed in V1.8.0); the live-breathing-state description changed to
  "themed fill + breathing flash, text takes `--fg`"; added `i18n.mjs` / `.github/workflows/` / the list of files not committed to the repository;
  the browser env var changed from writing only `EDGE_PATH` to `CISTRACK_EDGE` (compatible with the old name).
- Browser env var names unified: `visual.mjs` / `mkmaker.mjs` use `CISTRACK_EDGE`, while the two fetch scripts used `EDGE_PATH`
  — now **both accept both names**.
- **The closing byline was only truly aligned this time**: requirement 10's promise to "align the closing byline with the in-page note" had only landed in `README.md` last round,
  while the same sentence in `app.js`'s `README_ZH` was missing the trailing "与布局。" (the in-page note was 4 characters shorter than the README).
  This round it was completed, and a `smoke.mjs` guard added — directly comparing "the last paragraph of the in-page `README_ZH`" against "the same paragraph in `README.md`",
  so that if they diverge again it is flagged immediately (assertion count thus 331 → **332**).
- The snapshot list in README's "repository structure" was completed to `CISTrack_v1.5.2 … v1.7.3.html`, no longer omitting v1.7.1 / v1.7.2.

**⑥ Cleanup and disk** (the user authorized a "large-scale cleanup" this round, especially the recycle bin)

- Deletions are redirected to the recycle bin by a `safe-delete` hook — **judging only by "the file is gone" would falsely report success**,
  and space is only really released after the recycle bin is emptied. After emptying accordingly: **C drive free 6.12 → 6.95 GB**,
  **D drive recycle bin 2.22 GB → 0.3 MB** (net release 2.21 GB).
- Source directory: `_tmp` 2.1 GB → 0, `过程归档` 116.2 → 21 MB, one-off probe scripts and `_probe_dbg.html` etc. moved out.

### Known TODOs (later versions)

- **Mixed search is not implemented yet** (carried over from V1.7.1).
- **On-device reproduction of the chapters 2/3 mobile tap** (once Q1 provides device info) — this round's two suspects, "window A eats clicks" and "synthetic-click dedup written once per chapter three times", remain unhandled.
- The "Dawn" / "Рассветы" byline has been unified across the README and the in-page note per Q8; if there is a third place (e.g. the export image bottom bar in English) that needs changing, please point it out.

---

## [V1.7.3] — 2026-10-07

> Round 8, 10 requirements (top-bar visual wrap-up + observatory hint slot + popup tinting + export band + fullscreen button-column unification + four independent times + fixed-width/Q-bounce time pill + non-linear slider tween).
> The list and resolutions are in `V1.7.3版本任务清单（第八轮）.md`; item-by-item measurements are in the probes `过程归档/cdp探针/v173b*.mjs`.

| # | Requirement | Delivery |
|---|------|------|
| 1 | Tint the two links inside the popup with the theme color + underline | `.modal-body a` changed to `var(--row-sel)` (the old `--accent` was always blue and did not follow the constellation/theme), adding `underline + 2px offset + 1px thickness`; hover `opacity:.72`; the blockquote's left line also tinted to `--row-sel`. The README CN/EN footers rewritten as "本页面由 小橙子的宇宙Jackoraniverse 使用 AI 工具生成，灵感与最初版本来自于 Где «Рассветы»" with dual links |
| 2 | Time-slider interaction animation | Clicking the orbit / keyboard / "Now" / restore-defaults → play the animation; **dragging does not play** (a >6px displacement immediately cancels the takeover); 42.5°… (the curve is the same global easeInOutCubic, duration 120–520ms proportional to distance). `attachSliderAnim()`: pointerdown pins back the original value and records the target, pointerup judges a tap (<450ms and ≤6px) before calling `animateTo`; the numeric box's commit / the "Now" button all go through `el.__animateTo` |
| 3 | pickHint fixed slot | The hint text moved into the always-present `#pickSlot` (inline in `.sec-tools`); `layoutPickSlot()` measures the row count via an offscreen clone + measures the existing spacing around the slot (inter-row gap and the margin below) as compensation, so entering/leaving placement mode has **pixel-zero jitter** (22px visible whitespace above and below, constant) |
| 4 | Fixed-length top-bar constellation buttons | `.seg.constel` fixed length 97px (golden-ratio 3.236×30px), three keys equal height 30px, `flex:1` evenly split; `tooTight()`'s shrink criterion merged into `layoutNav()` |
| 5 | Fullscreen button column unified across three chapters | Root cause: `fs-stuck` (the screen-off degraded path) had **no `.view-ctl` rule at all** → bottom 10px eaten by the phone's rounded corner ("the orbit chapter sticks out of the screen"), while `fs-mobile` was 38px ("the map chapter sits too high"). Unified into one variable `--fs-ctl-bottom: calc(24px + env(safe-area-inset-bottom))`, shared by both paths |
| 6 | Exported image hugging the canvas edge | Divider → top of row 3dpr; the old version unconditionally reserved `lineH*0.9`, leaving an empty strip at the bottom → after export, **crop** the canvas by the actual height returned by `drawShotBar` (only crop when `barH < pad-0.5`) |
| 7 | Non-fullscreen button column unified across three chapters (guard) | The probe shows the three chapters' canvas definitions are already unified 10/10; no code changed this round, only a guard assertion added (`b4_nonfs_uniform`) |
| 8 | Freeze semantics | Dragging the time slider = **frozen at an absolute instant** (`frozen = Date.now() + min*60000`), no longer "real time + offset keeps running"; restore-defaults / "Now" return to live |
| 9 | Four independent times | `S.time = { map:{off,frozen}, globe:{off,frozen} }` × CSCN/SpaceSail (the STORE snapshot mechanism carries this naturally) = **four fully independent times**. `loop()` made two-chapter: each keeps its own simulated time and SGP4 propagation cache (`frameStatesMap/Globe`); when the two chapters share a time they reuse the same propagation instead of recomputing; a frozen chapter's `sec` is constant → no recomputation (also saves power). Live state time status light = themed breathing border (`updateBreath()` driven per second inside rAF, lit on even seconds); frozen state = fixed yellow (consistent between the homepage `.time-val` and the fullscreen `.fs-clock.late`) |
| 10 | Fixed-width + Q-bounce time pill | The homepage `#clockPill` and the fullscreen `.fs-clock` are measured to a fixed width based on the **longer GMT+X form** (`fixPillWidths()` measures width via an offscreen clone → `min-width` + centered), leaving symmetric space on both sides when switching to the short form; both pill types get a `pillPop` Q-bounce animation on tap (scale rebound curve, `clockPill` with its own translateX compensation) |

**Real bug fixed (caught by a probe this round)**: `globeBlockHtml()` still referenced the old variable `frameStates` that had been split out (missed in batch 5's rename) → reading an undeclared variable threw a ReferenceError, silently swallowed by the mousemove path's try/catch → the globe chapter's hover info window never appeared (visual showed as "globe scan finds no point"). After switching to `frameStatesGlobe`, visual went all green.

**Regression**: smoke **0 errors**; visual **81 PASS / 0 FAIL**; batch 1 verification (top bar) ALL PASS; batch 2 verification (slot) ALL PASS; batch 3+4+9 guard probes **16 PASS / 0 FAIL** (four independent times, freeze does not drift, fixed-width pill, Q-bounce animation, popup tinting in CN/EN and both themes, export band cropping, fullscreen/non-fullscreen unification across three chapters).

**Investigation aside (recorded to avoid repeating)**: an independent probe once falsely reported "the whole app script does not execute" — the truth is ① app.js's scope is closed, so `typeof S` being always undefined is a long-standing phenomenon; ② `loadMask` has a 6s fallback collapse, while the probe waited only 4s; ③ `innerHTML.length` ≠ file byte count; ④ the 404 is CORS blocking of `wiki.json` under file:// (a fallback exists by design). The artifact script is actually complete (428,700 B).

### Known TODOs (V1.7.4+)

- **Mixed search is not implemented yet** (carried over from V1.7.1).
- **On mobile, chapter 1's fullscreen `#fsClock` prints over the text of the "batch/group" dropdown** (found in the V1.7.2 health check, awaiting the user's decision).

---

## [V1.7.2] — 2026-10-06

> Round 6, 13 requirements (4 real bugs + top-bar four-level degradation + info-window tri-state interaction + fullscreen dead zone + mobile swipe).
> Item-by-item measurements are in `V1.7.2验收检查清单.md`, a sibling of `V1.7.1验收检查清单.md`; the list and root causes are in `V1.7.2版本任务清单（第六轮）.md`.
> **V1.7.0 / V1.7.1 are both kept as baselines** (`archive/`) and were not touched this round.

### Round 7 (a patch round, same day) — 9 requirements + 2 additions

**9 requirements (8 delivered, 1 deferred to V1.7.3 as agreed)**

| # | Requirement | Delivery |
|---|------|------|
| 1 | Misaligned CS/SS button layout in the English version | The real culprit is that `.seg-slider` (the selected-state color block) was not recomputed after a language switch: the buttons went 54 → 44px while the block stayed 54px, overflowing the right edge by 9px onto the second button. Added `navFollowUp()`, calling `moveConstelSlider` at `layoutNav()`'s **L0 exit and regular exit**, and at the end of the language switch (after the top bar settles). Measured: CN/EN, 320→1440, the block overflows by ≤1px in all cases |
| 2 | Delete the top-bar section-switch buttons and the "update epoch" row | The five section links (duplicating the floating pill in the bottom-right) and the "element epoch" were removed from the DOM, and the accompanying three-step "top-bar middle overflow convergence" logic became dead code and was removed too. The epoch moved below the main title (`#pageEpoch`), **always shown** (CN/EN × all widths) |
| 3 | Excessive empty space at the top of the homepage | Added `layoutTitleGap()`: calibrates "main title **glyph** top → time pill bottom" to equal "pill top → top-bar bottom edge" (= 10px). Everything is converted to **document coordinates** (so recomputation mid-scroll cannot produce absurd values); the glyph top measures the text line box with a Range, which still works when the font size changes via `clamp()` |
| 4 | Info window: after a long-press drag, only the top edge of the themed border remains | `outline` is drawn outside the element and was clipped by `.si-body`'s `overflow:hidden`, leaving only the top edge. Changed to `border` + `box-sizing:border-box` (not shown when not dragging). **Three lines of defense for window B**: CSS forces `border/outline/box-shadow` all to zero + `--row-sel` to transparent + JS explicitly excludes `.floatwin` in the pointerdown drag logic (root-causes border leakage) |
| 5 | Align window B's top/bottom edges with window A's | The datum changed from "window A as a whole" to "window A's content area `.si-body`": top edges aligned, height = content-area height − the bottom drag-hint row height; keeps `auto` and does not clip when content does not fit. **Also added a `noHover()` gate** (do not pop when `(hover:hover)` is false): on pure-touch devices a tap synthesizes `mousemove` which calls window B out, and there is no real `mouseleave`, so on a narrow screen window B measured landing 251px below window A and never disappearing |
| 6 | The difference between "this satellite's epoch" and "TLE update epoch" | "This satellite's epoch" = the epoch of this satellite's own TLE (each satellite is updated at a different cadence); "TLE update time" = the **latest** element epoch in this constellation's catalog (the whole-package definition). This round unifies the definition per new requirement A: the info window and exported image keep only "this satellite's epoch"; "TLE update time" appears only in the single place below the main title |
| 7 | Mobile horizontal swipe to switch constellations did not cover chapter 0 | Removed `.sec-head` and `.hero` from the `SWIPE_BLANK_SEL` whitelist — those two selectors had marked the whole main-title/parameter-bar/search-box block as "not blank". The six anti-mistouch gates (touch and not fullscreen / \|dx\|≥72px / \|dx\|≥2.2\|dy\| / velocity / direction / defaultPrevented) are unchanged, and interactive elements are still stopped by other selectors |
| 8a | Selected satellites still draw orbits after turning off "show orbits" | The old implementation had only "draw all orbits" wrapped by `S.mapTrack`; the selected satellite (0.9) and the hovered satellite (0.75) segments **executed unconditionally**. Now all three segments are wrapped into the same toggle block, with semantics consistent with chapter 2 |
| 8b | The name toggle fails when a satellite is selected | `sel2` (already selected) written first in the `\|\|` chain short-circuited `S.names.map`. Moving the toggle to the outermost level: off = nothing shows (including selected and hovered), on = the original per-type rules. Fixed in both Map and Globe |
| 8c | On tap/search selection, both chapters' name toggles default to being synced on | A `LAST_SEL_SIG` selection signature + `syncNameBtns()`, hooked at one place — `syncSelInfo` (the convergence render point for all selection changes) — covers all six entry points. Rule: select a satellite → both turn on; turn one off while selected → only that one turns off; next selection → both turn on together again |
| 9 | Time-slider "jump" non-linear smooth animation | **Not done in this version, left for V1.7.3** (see the V1.7.3 TODO below) |

**Addition A (definition unification)**: the third line of the loading overlay deliberately uses "element epoch / Epoch" and **not** "TLE update time" — the latter, per the user's request, may appear only in the single place below the main title; the overlay is a transient cover layer, and saying "which version of elements this is" suffices.

**Addition B (cross-browser compatibility health check)**: Chromium (Edge 154) / Firefox 155 / WebKit (Safari 26.6 engine) three engines × 1440/1024/390/320 four viewports = **12 sets all consistent** — title gap gap=10, constellation block overflow 0, horizontal overflow 0, `scrollY=0`, the epoch below the main title always shown; frosted glass (WebKit uses `-webkit-backdrop-filter`), `user-select`, the Audiowide font, `startViewTransition`/`dvh`/`safe-area`/`color-mix` all supported by all three. The health check **also found and fixed one real defect**:

- **At 320px + English UI, the "batch/group" dropdown was clipped by 19px** (WebKit 25px). `.ctl` is a direct flex item of `.controls` (a flex-wrap row); `min-width:auto` resolves to min-content = the `<select>`'s intrinsic width (≈ the longest option text), so within the 288px available width it refused to shrink; and `html` also has `overflow-x:hidden`, so the right side was clipped and could not be scrolled to. Fix: at `≤400px`, `.controls .ctl{min-width:0}` + `select{max-width:100%}`. Measured at 360/375/390/414/480/620, the CN/EN text was already 0 across those, so this constraint is a no-op there
- During the health check, "scrollY is pushed up 18px by scroll anchoring after switching to English" was once misdiagnosed, then disproven with 13 control experiments: the real culprit was **the probe itself** — Playwright's `page.click()` first waits for the element to be interactive and does `scrollIntoViewIfNeeded`, while at that moment the `#loadMask` overlay (up to 6s) had not yet been removed, and at the removal instant the top bar was mid-animation at `translateY(-100%)`. After switching to native `page.mouse.click()`, 320/390/768/1440 all gave `y=0`, gap=10; scrolling to 300 first and then switching language kept `y` exactly at 300. **The page itself has no such defect, and no compensation code was written** (the reasoning is kept as a comment at the top of `playLangSwitch`, to stop later people from taking the same wrong path)

**Regression**: smoke **309 PASS / 0 FAIL** (including 3 new guards this round: ≤400px select constraint, no regression of scroll-anchoring compensation, the suspicion-record comment being in place), visual **81 PASS / 0 FAIL / 1 explicit SKIP** (the SKIP being the pre-existing "no satellite light point in the globe's top-left corner; this scenario does not apply"), cross-engine 12 sets all green.

**Workspace cleanup (Q7=A)**: 1030.2 MB / 3382 items → **25.7 MB / 293 items**. Emptied `junk/` (of which 945 MB was the Edge user-data directories `.edgeprof`/`.edgeprof2` left by two probe runs — pure browser cache, 100% regenerable; 58 MB was one-off screenshots and probe leftovers from 10-05); deleted 3 outdated screenshots (`shots/`) from the V1.3.9/V1.4.0 era and this round's debugging temp files. Kept the `archive/` version documents, `data/`, `build/`, and `过程归档/`'s numbered probes + JSON results + landing screenshots.

### Known TODOs (V1.7.3)

- **Time-slider "jump" non-linear smooth animation** (round-7 requirement 9, agreed not to be done this version): after clicking "jump", the slider plays a 520ms non-linear smooth animation proportional to the target distance (the same `cubic-bezier` slow-then-fast curve as the constellation/language/theme switches), with the animation getting faster the farther the distance but the duration unchanged.
- **Mixed search is not implemented yet** (carried over from V1.7.1): numeric fuzzy / rocket names / launch facilities / manufacturers / paired parenthetical annotations / search history, etc., see the TODO description in the V1.7.1 section.
- **(Found in the health check, awaiting the user's decision on whether to fix)** On mobile, in chapter 1's fullscreen control bar, the `#fsClock` clock pill overlays the selected text of the "batch/group" dropdown — reproduced at both 390px and 320px in English (less noticeable in Chinese because the text is shorter). It is a **pre-existing** phenomenon unrelated to this round's 320px fix; the idea for fixing it is to reserve the clock's height on the first row of the fullscreen control bar, or move the clock out of that row; since it involves a fullscreen layout change, it was not fixed opportunistically this round.

### The 4 real bugs fixed

**① The info window "wraps to a new column" on narrow screens — the shared root cause of requirements 1/2/3 (a landmine laid in V1.3.8)**
`.sat-info` used `flex-direction:column; flex-wrap:wrap; max-height:calc(100% - 32px)`.
**Once the content height exceeds max-height, `.si-body` does not scroll vertically but is pushed by `flex-wrap` into a "second column".**
Only the map chapter was affected, because it is the only container using `aspect-ratio:1325/620` (height drops linearly with width; at a 390px viewport the container is only 240px, while the info window's content is about 238px — an 18px difference triggers the column wrap); the orbit (680px) and inclination-distribution (480px) containers are fixed-height and never wrap.

One bug caused a **triple**:
- ① Both **vertical + horizontal** scrollbars appeared
- ② The element's width nearly doubled (measured 278 → 518px), with its left edge far to the left of the content — so one could long-press-drag in the "empty space far to the left of the info window", and it also covered the satellite light points below
- ③ The user dragged the ✕ once and it "went back to normal" — because after dragging, the `.si-drag` hint row was hidden, the content got 20px shorter, falling back within max-height

**Root-cause fix (three changes)**:
- `flex-wrap:nowrap` — never wrap to a new column
- **`max-height` changed from "computed from the container" to "computed from the viewport"** (`calc(100vh - 40px)`) —
  no matter how short the container, the info window is not squeezed. The cost is that on a narrow screen the window may be taller than its canvas container and cover content below (confirmed acceptable with the user:
  the info window is a floating window anyway, and it can be dragged away)
- `.si-head` pinned with `flex:0 0 auto` — **the × button is never squeezed away at any size** (explicitly requested by the user)
- Also added `@media (max-width:400px)`: `.si-block min-width:118px`, to avoid the two blocks overflowing horizontally side by side when extremely narrow

**Measured**: across 25 viewports (2560×1440 → 280×653), the three chapters' info windows are **all `sameCol:true`, with no horizontal or vertical scrollbars**.

**② The "Reset all default settings" button could never be clicked (a latent bug carried over from the previous version)**
In `prefSnap()`, `timeOffset` was hard-coded to 0, so `prefIsDefault()` always considered the time slider at its default value;
**selecting a satellite, flipping table pages, map zoom, and text in the search box also did not count as "changes"**.
Fixed: `prefSnap()` snapshots faithfully (restoring is still forced to zero by `prefApply`, keeping the two concerns separate),
and `prefIsDefault()` expanded to selection / batch / the two page numbers / search term / map zoom-pan / globe zoom
(⚠️ the globe's `yaw` auto-rotates every frame and is **deliberately excluded**, otherwise the button would always be lit).

**③ The English top bar pushed the three keys out of the viewport — the root cause is that `layoutNav()` was declared twice**
Function-declaration hoisting let **the later one override the earlier one** → the copy added in V1.7.1 **never executed**
(hard evidence: `.nav-actions`' inline `right` was `(none)`). At the time, "no overflow at 12 breakpoints" passed purely because the CSS fallback values happened to be correct. Now **merged into a single copy**, which both sets `--nav-h` (the clock pill's positioning depends on it) and lays out the three keys.

**④ The CSCN theme red occasionally "became vivid" (introduced in the previous version)**
`sweepBrandColor`'s `background-clip:text` gradient finished only via a single `setTimeout`;
when the tab went to the background / rAF was throttled / constellations were switched rapidly in succession, the finish did not execute → **inline `color:transparent` + a half-way gradient stayed on screen permanently**,
and the intermediate color mixed from the two colors was more vivid than `--row-sel`.
And **deeper still**: `--brand-c` was a thoroughly **dead variable** — `color` was written twice in the same CSS declaration block, and the latter `var(--row-sel)` always won; the values written by the two `setProperty('--brand-c')` calls in `app.js` were read nowhere.
Deleted it together with `syncBrandColor()`, leaving `--row-sel` as the only source of the brand color;
`sweepBrandColor` gained an idempotency guard + a `visibilitychange` fallback finish.

### Requirement 4 · Info-window tri-state interaction (the largest structural change this round)

The info window is split into **two roles** (two DOM elements per chapter: window A + floating window `#*InfoB`):

| State | Window A | Floating window (hover) |
|---|---|---|
| ① No satellite selected | None | Shown at the **default position**, **no ×**, content changes dynamically with the mouse; disappears when moving to blank space / off the chart |
| ② One or more satellites selected | Shows the one with the **smallest NORAD** (has ×, draggable) | **Hugging window A's right side** (turns to the left if it does not fit, then to the bottom), no ×, not draggable |
| ③ Selected but ✕ was pressed | None | **Neither is shown** (immersive viewing); only restored by "deselect → select a new satellite" |
| ④ Click another satellite while multi-selected | **Window A's content switches** (switching within the group), the highlight set unchanged | — |

- The floating window is `pointer-events:none` — this **also root-caused V1.7.1's "ghostly flickering"**:
  the old floating window would cover the mouse → the canvas fired `mouseleave` → it was dismissed → the mouse fell back onto the canvas → it showed again, **an infinite loop**
- The visual marker changed from `box-shadow: inset` to **a 3px themed bar on the left edge** — insets are drawn at the element's left inner edge,
  so once the element's geometry was abnormal (exactly the column-wrap bug above) it would run far to the left of the content, looking like "an unexplained red line on the left of the screen"
- All three `mouseleave` handlers changed to **dismiss only the floating window**; window A is managed persistently by `syncSelInfo`

### Requirements 5/9 · Top-bar fixed-width positioning + four-level degradation on extremely narrow screens

`.nav-actions` is absolutely positioned and pinned to the right (`right:24px; top:50%; translateY(-50%)`),
with `layoutNav()` giving `.nav-right` a compensating offset based on the measured width. Left/right padding unified to 24px,
so "the distance from the light/dark key to the right = the distance from CISTrack to the left".

**Four-level degradation on extremely narrow screens** (explicitly specified by the user; sacrificed in order on narrow screens):

| Level | Trigger | Action | Constraint |
|---|---|---|---|
| L0 | Viewport ≥ 480px | **Adjust nothing** | Both normal phone and desktop widths take this level |
| L1 | Does not fit | Narrow both keys **proportionally** (1:1) | **Font size unchanged**, text centered horizontally and vertically |
| L2 | L1 hits its lower limit | **Shrink CISTrack** (23 → 18px) | No distortion |
| L3 | L2 hits its lower limit | **Remove the button text, keep only the color block** | Can keep shrinking to 1:1, limit height:width 2:1 |

- The `font-size:10px` at each breakpoint was **deleted entirely** (the user required the font size to stay unchanged)
- Each level **resets before measuring** (otherwise repeatedly resizing the window would narrow it cumulatively)
- CSS `gap` and JS's `G` unified (12 on wide screens / 8 on narrow), so the two gaps are truly equal on extremely narrow screens
- The L3 color block keeps `title` / `aria-label`, so screen readers and hover tooltips are unaffected

### Requirement 6 · Remove the left/right dead zones in fullscreen

The three 12% dead zones (`chartHitZone` / `mapHitZone` / `touchZoom`'s `active`) all gained an `isFsMode()` short-circuit.
`isFsMode()` recognizes three forms of fullscreen: fullscreen / pseudo-fullscreen (`html.pseudo-full`) / section-level fullscreen (`section.fs-mobile`).
The dead zones originally existed so users could scroll the page vertically at the canvas's two sides; fullscreen already locks the page — they are purely in the way.

### Requirement 7 · "Data update" → "TLE update time"

Changed in **both** the info window and the exported image, **with English synced** (`TLE updated`). The shared i18n key `d_dataupd` was changed, so one change takes effect in both places.
The correspondence between that row in the info window and "this satellite's epoch" still holds (single-satellite epoch vs whole-package TLE time).

### Requirement 8 · Inclination limit 0–90° → 0–180°

`CHART_X_MAX` 90 → 180, accommodating retrograde orbits (inclination > 90°); the boundary line label `'90°'` → `'180°'`.
`chartAutoView()`'s viewport still hugs the data, so **there is no visual change**; only when zooming out with the wheel can it now zoom out to the full 180° range.

### Requirement 10 · After multi-select in the table, a single click = select just it (**table only**)

This is **two rules acting in different places**, distinct from requirement 2④'s "switching within the group":
- **Inside the satellite table**, clicking any one after multi-select → **deselect all and select only it**
- **On the chart / map / globe**, clicking one → **switch within the group** (`S.sel` unchanged, only window A's content changes)

`toggleSel`'s focus logic is kept as-is; the table click opens a separate branch.

### Requirement 11 · Restore the info window's ability to be dragged off the screen edge

V1.7.1 had tightened it to "must stay entirely within the viewport", which **overcorrected** while fixing requirement 2 —
the real root cause was the column wrap (abnormal element geometry), not the boundary clamp. Now **restored** to "keep at least 24px on screen",
while keeping the `pointerdown` visible-rectangle hit test added in V1.7.1. The two do not conflict:
the clamp governs "where it can be dragged to", the hit test governs "where the drag can start from". The page still does not stretch wide (`overflow-x:hidden` as the fallback).

### Requirement 12 · On mobile, swipe left/right in a blank area to switch constellations

**Shares the same entry point `switchConstel()` as clicking the top-bar button**, guaranteeing that the animation / state snapshot / scroll-position restore are fully consistent.
Six anti-mistouch gates (any failure aborts): touch and not fullscreen / the landing point is a blank element / `|dx| ≥ 72px` /
`|dx| ≥ |dy| × 2.2` / velocity `≥ 0.35 px/ms` / direction matches the current constellation.
In addition, if the gesture is `preventDefault`-ed by any component during the gesture (canvas zoom / drawer / table) it is immediately voided — **that means "someone else wants this gesture"**.
All four touch listeners are `passive: true`, so they do not block normal vertical page scrolling.

### Requirement 3 (continued) · Scheduled tasks and verification time

- **The TLE task's time changed from 06:10 to 00:00 and 12:00**, consistent with the two satellite-encyclopedia tasks (explicitly requested by the user)
- **The encyclopedia verification time changed to be precise to the hour and minute** (new `checkedAt`) — it runs twice a day, so showing only the date no longer distinguishes which run
- **The verification time advances only when both constellations were successfully read** — the user's own words: "as long as all the data that should be read was read successfully,
  this update's time should be shown too". When a constellation fails/degrades, the old value is kept, so it does not claim "verified today", which would be dishonest.

### Requirement 13 · Two real problems with the tests themselves

- **One assertion in `visual.mjs` was silently skipped by `if (pc)`** → when no point could be scanned, the whole block did not run,
  so the assertion count varied between runs (measured 83 vs 86), and **"not tested" was disguised as "passed"**. Changed to an explicit `SKIP` (not counted as PASS nor FAIL, but must be printed).
- **The globe's "top-left corner can also be selected" failed intermittently** — the root cause is that the **globe's rotation** moved satellites between the scan and the click.
  The old version was masked by that `if (pc)` above. Now: rotation is turned off before click-type tests start (making the test repeatable),
  and the one thing that assertion really needs to verify — "the tooltip does not block clicks" — is verified explicitly once with `elementFromPoint`.
- Also scanned out and cleared a **historically duplicated declaration**: `var MAP_AR = 1325 / 620;` appeared twice in the file (the values were the same so it never caused an error,
  but a duplicate `layoutNav` of the same kind had already cost one debugging session).

### Verification

- `smoke.mjs` **280 PASS / 0 FAIL** (30 new guards this round + 16 old V1.7.1 assertions rewritten)
- `visual.mjs` **84 PASS / 0 FAIL** (consistent over two consecutive runs; plus 1 explicit SKIP with a reason)
- Console errors **0**
- End-to-end probe `v172_verify.mjs`: 25 viewports × three chapters' info-window geometry + 20 breakpoints × **CN/EN bilingual** top bar + tri-state interaction + fullscreen dead zone + drag off screen

---

## [V1.7.1] — 2026-10-06

> Round 5, 12 requirements (8 features + a data-source report + top-bar revamp + wrap-up).
> **This round only does V1.7.1; V1.7.0 is kept as a baseline** (`archive/` already holds six `*_V1.7.0.*` files + artifact snapshots).
> Item-by-item measured data is in `V1.7.1验收检查清单.md`; technical details are in the `## V1.7.1` chapter of `PROCESS.md`.

### Fixed 4 real bugs

**① The satellite-table linkage "recurred" (a major bug reported by the user)**
After selecting a satellite, the launch history auto-highlighted it, **but the satellite table neither turned the page nor highlighted it**. The root cause is that **two pagination logics coexisted**:
`gotoSatInTable()` computed the page number using a **fixed 10 rows/page**, whereas since V1.7.0 the table had switched to paginating by **measured row height**
(`measureRowUnits` / `pageBounds`; manufacturer-column wrapping makes a row taller) → the page number was necessarily misaligned.
**Deleted `gotoSatInTable`**, routing everything through `renderTable({jump:true})` (which uses the correct `pageBounds`);
the `just-hit` highlight moved from "querySelector before render" (necessarily a miss) to the end of `renderTable`;
on `jump`, if the selected item is not found, reset the page number to 0; `afterConstelSwap` gained a recompute (the two constellations have different row counts, so an old page number would point to the wrong satellite).
Measured: selecting the satellite at the 75% position → auto-flipped to **page 14/19**, with both `focused` and `just-hit` landing on the target row.

**② After closing the info window, hovering "pinned" a new window (an interaction-logic error)**
`INFO_HIDDEN` **simultaneously carried the two semantics of "the user actively closed it" and "temporarily nothing to display"** —
after the user clicked ✕, as long as the mouse swept over any other satellite, `__lastId !== idKey` in `showInfo` held → `INFO_HIDDEN` was cleared to `false` → the window reappeared;
stacked on top of the canvas `mousemove`'s `else if (S.sel.length)` and the unconditional `syncSelInfo()` in `mouseleave` → the window was pinned back to the original satellite forever.
Now **split into three states**: `INFO_CLOSED` (the user's intent, only cleared by actually changing the selection) / `INFO_HIDDEN` (render) / `INFO_PREVIEW` (the hover temporary window).
Hovering always goes through a **pure preview**: default position, cleared drag offset, `cursor:default`, a thin themed bar on the left, **not draggable**, and disappearing immediately when the mouse moves to blank space / outside the chart.
Measured: close → hover another satellite (`previewClass:true`) → move away (`display:none`) → `mouseleave` (still `display:none`, **sel is still 1, not pinned**).

**③ The info window's drag-recognition space overflowed to the left**
The old rule allowed dragging the window until only 24px remained on screen (`minL = KEEP - drag.w`, `KEEP=24`); the wider the window, the more it overflowed —
chapter 01's `.chart-wrap` is the widest, and the info window could lay out 8 blocks horizontally (700px+), so its left edge could reach 700px off the viewport;
stacked with `setPointerCapture`, that "already off-screen" window kept receiving `pointermove`.
Changed to **the window as a whole must stay within the viewport** (`minL = 0 - wrap.left`), and a visible-rectangle hit test added to `pointerdown`.
Measured: dragged to the far left `left:0`, dragged to the bottom-right `right:1440 / bottom:1000` (exactly hugging the edge, never overflowing).

**④ The CSCN theme red occasionally "became vivid"**
`sweepBrandColor` used `background-clip:text` + a two-color gradient for the sweep animation, **finishing only via a single `setTimeout`** —
once the tab went to the background / rAF was throttled / constellations were switched rapidly in succession, the finish did not execute, and inline `color:transparent` + a half-way gradient **stayed on screen permanently**,
with the intermediate color mixed from the two colors more vivid than `--row-sel`.
Deeper hazard: **`--brand-c` was a thoroughly dead variable** — `template.html` wrote `color` twice in the same declaration block, and the latter `var(--row-sel)` always won.
Deleted the dead variable and `syncBrandColor()`, leaving a single source of the brand color; `sweepBrandColor` gained an idempotency guard + a `visibilitychange` fallback finish.
Measured: after manually attaching the gradient and calling `brandSweepFinish()` → all inline styles cleared, the color back to `rgb(255,107,107)`; after three rapid constellation switches, `sweeping:false`, no residue.

### Top-bar revamp (the user's proposal, better than the original suggestion)

- **Deleted the "（内置快照）" suffix** (in four places: top bar / loading page / info window / exported image). It was a developer marker that visitors could not understand, and hanging in the UI it looked like an error.
  The `TLE_LIVE` variable is kept (the in-page note and future statistics need it), it just no longer outputs text to the UI. The data source and offline fallback were rewritten into a dedicated chapter of the in-page note.
- **The three keys on the right changed to absolute positioning pinned to the right** (`position:absolute; right:24px; top:50%; translateY(-50%)`) —
  the old version arranged all three groups inside `.nav-right` with flex; in English, `.navlinks` at 652px pushed the buttons out of the viewport, and `overflow-x:hidden` meant no horizontal scrollbar → **completely invisible and unclickable**.
  New `layoutNav()` gives `.nav-right` a compensating `padding-right` based on the buttons' actual width, called in three places: `renderHeader` / `resetAllPrefs` / `resize`.
- **Top-bar left/right padding unified to 24px** → the distance from the light/dark toggle key to the right edge of the screen = the distance from CISTrack to the left.
- The three keys moved out of `.nav-right` (staying inside would let the parent's width pull them along).
- Measured **12 breakpoints (1680→390) all `overflow:false`**; in English the last link `right:1357` < buttons `left:1395`, **`overlap:false`**.

### Full restore = Chinese + CSCN + dark + all defaults (including the time slider)

The user explicitly said "do not exempt anything from restore": factory state = **CSCN + Chinese + dark + all defaults**.
`resetAllPrefs()` now also flips **constellation** and **language** back, **bypassing the switch animations** (restore is a correction action; a 0.5s animation would feel like "it hasn't taken effect yet");
the time slider **explicitly goes through `setOffset(0)`** (it previously only changed the `S.timeOffset` variable via `prefApply`, so the slider value / button text / `.shifted` highlight / the fullscreen pill's yellow frame did not revert).
The wording "Now" → "Live" (English `Now` unchanged), and the narrative copy was synced with the in-page note.
Measured: `R4_diff: []` — after restore, **zero field-by-field difference** from a "freshly reloaded clean baseline".

### A hidden bug fixed along the way

**The "Reset all default settings" button remained dim and unclickable after the user changed settings.**
In `prefSnap()`, `timeOffset` was hard-coded to 0 (a V1.3.6 "start from now on every open" measure placed in the wrong function), so `prefIsDefault()` always considered the time slider at its default value;
**selecting a satellite, flipping table pages, map zoom, and text in the search box also did not count as "changes"**.
Now `prefSnap()` faithfully snapshots `timeOffset` (restoring is still forced to zero by `prefApply`, keeping the two concerns separate),
and `prefIsDefault()` expanded its scope to selection / batch / page number / search / map zoom-pan / globe zoom
(**the globe's `yaw` auto-rotates every frame and cannot be included**, otherwise the button would always be lit).

### Other

- **The inclination-distribution dashed line changed to the constellation theme color**: `C.accent` (fixed blue) → `C.theme` (`--row-sel`, CSCN red / SpaceSail blue); the pending-catalog batches' altitude-range lines changed too. Measured CSCN `#ff6b6b`, SpaceSail `#4dabf7`.
- **The `?` tooltip changed to toggle semantics**: the old version "delete the old before creating the new" → clicking the same button looked unresponsive. Now clicking the same one = close, clicking another = switch.
- **Site-wide text deselection**: `body *:not(input):not(textarea)` as a fallback (covering `.seg` / `.sp-btn` / pagination / table text / top-bar date / fullscreen controls), while allowing **input boxes, the help popup, the ? tooltip, and the table data area** (the NORAD number can still be copied elsewhere to search).
- **Two real data-source problems** (see acceptance checklist §6):
  - The satellite encyclopedia **runs every day** (scheduled tasks 0:00 / 12:00), but the script "only writes the file when the statistics change" → `wiki.json`'s `asOf` semantics are "the date of the last **substantive change**". On 10-05 12:00 it actually fetched `asOf=2026-10-05` but did not write because the numbers were unchanged, so the page kept showing 9-30. **Changed to also write when asOf advances**.
  - The same script's 10-05 00:00 run failed to parse SpaceSail and directly `throw`-ed, crashing the whole script. **Changed to record it, skip that one, and process the other normally; only exit with code 1 if everything fails**.
  - **TLE never had any scheduled task** (only the encyclopedia had two) → the TLE in the release artifact froze at the packing moment. Added a `CISTrack TLE Update` task at 06:10 daily: `refresh → mkdata → build → build_release → git push`. Note that **visitors opening the web page fetch CelesTrak live anyway**; this task addresses "the offline visitor's fallback data must not be too old".
- **The in-page note** gained a "the two data sources, and how each is updated" chapter (one each in CN/EN), containing a data-source table and an explanation of the offline fallback.
- Version number `V1.7.1` (footer + exported image bottom bar + `package.json`).

### Verification

- `smoke.mjs` **249 PASS / 0 FAIL** (25 new guards this round, including two regression classes: "TLE_LIVE set timing" and "zero residue of deleted symbols")
- `visual.mjs` **80 PASS / 0 FAIL**
- Console errors **0**
- `v177_r1_verify.mjs` (a new CDP end-to-end probe): all eight requirements measured and passing
- `archive/` holds six V1.7.0 documents + five V1.7.1 documents

### Deferred to V1.7.2

**Swipe left/right on the mobile homepage's blank area to switch constellations** (original requirement 13). The user decided to schedule it as a separate round —
the page already has **six touch gestures** that would conflict: map pinch-zoom / globe one-finger pan / chart drag / drawer 520ms animation / table horizontal scroll / page vertical scroll,
and doing it badly would cause "a single swipe accidentally switching constellations". The proposal and the 6 strictly narrowed conditions are already written in `V1.7.1版本任务清单（第五轮）.md` §13,
to be reused directly when writing the V1.7.2 task list.

---

## [V1.7.0] — 2026-10-04

> This version completed two rounds following the user's new workflow of "request → task list → confirm → change → acceptance checklist":
> **Round 1: 19 items** (UI and export) + **Round 2: 9 items** (layering / animation / data / cleanup).
> Item-by-item comparison and measured numbers are in `V1.7.0验收检查清单.md`.

### Round 1 (19 items · UI and export)

**Layout**
- **The last two chapters' table-container height = 10 single-line rows (443px = header 33 + 10×41)**, with the pagination row immediately below, spaced 12px and centered; the two tables are consistent on desktop/mobile.
  `fixTableHeight` abandoned a fixed `height` (fixed height + `overflow:auto` would pull the pagination row up when fewer than 10 rows, measured −6px overlap),
  switching to `padding-bottom` to fill the shortfall + `box-sizing:border-box`; the table's own `margin-top` zeroed.
- **The first two chapters' fullscreen: removed the mistakenly added top border**, image filling the whole screen: changed to `position:absolute; inset:0; height:100vh` to fill.
  The selector must be `section#sec-map.fs-mobile` (two classes on the same element); writing `section.fs-mobile #sec-map` is a descendant selector and never matches.
- **The top-left × restored to its desktop relative size** (26px); the fullscreen search box is sized to "fully show the placeholder" (`min(56vw,300px)` / `max-width:calc(100vw-150px)`).
- **Removed the non-fullscreen print key**: in the first three chapters, the last print key is hidden when not fullscreen and the whole column shifts down automatically; fullscreen still keeps it.
- **The info window no longer covers the top bar while dragging**: `.sat-info.moving` at level 48 (< top bar 50); in fullscreen the right button column is raised to 52.

**Layering and motion**
- **The suggestion area yields to the bottom-right section pill**: the in-page suggestion area `z-index:62` < pill 75; translucent frosted glass (`blur(22px)`).
- **The fullscreen drawer opens/closes with a 520ms "slow-then-fast" non-linear curve** (the same curve as the constellation switch).

**Interaction**
- **The two constellations' scroll position / selection state / search input are triple-decoupled** (`S.scrollY = {gw,qf}` remembered individually; switching pages clears all info windows).
- **The info window's drag position is valid only for the current satellite**, resetting when the target changes.
- **Mobile selection returned to "tap"**: the touch side once had a hard-coded 4px threshold (a finger wobble necessarily exceeded it) → it appeared as "you must long-press to select";
  now unified to `TAP_SLOP`(14px), and any long-press timer implementation removed.
- **The fullscreen top-right clock pill is clickable to toggle GMT ⇄ local (GMT+8)**, GMT in short form, frosted glass.
- **Mobile orientation lock** unified entry `lockOrientation(mode)`: entering fullscreen locks landscape, exiting locks back to portrait, and on `load` it first locks portrait.

**Search**
- **Manufacturer pinyin fuzzy search**: `yinghe` / `yinghehangtian` / `yhht` / `Galaxy Space` all match (case-insensitive).
- The English suggestion's parenthetical keywords changed to English and **bolded**; all search-box placeholders unified to "supports fuzzy search"/`Fuzzy search`.

**Exported image**
- The divider and the `CISTrack` wordmark both take **the current constellation's theme color** (including the table's top-left) — fixing the issue of reading an undefined `S.net` and always showing CSCN red.
- First two chapters: `[+107 pts, 51.1°]` is appended only when a "minimum elevation" is set; chapter 3 drops the time item; the last two chapters' table top row writes only `(GMT+8 date)`.
- Fixed the overlap of the `CISTrack` row and the declaration row when too long (the declaration automatically starts a new line when space is insufficient).

### Round 2 (9 items · layering / animation / data / cleanup)

**Fixes**
- **The in-page search suggestion area is no longer covered by the next chapter's controls.** Root cause: `.search-wrap` had `backdrop-filter` → **establishing a stacking context**,
  so the child `.sug-list`'s `z-index` could not escape; and the homepage header precedes the chapters in the DOM, so at the same level 0 it is painted in DOM order,
  and the later-in-DOM `.sec-head`(44) ended up on top. Fix: give `.search-wrap` an **explicit `z-index:49`**
  (higher than page content 44/48, lower than the three exceptions: top bar 50, clock pill 70, section pill 75).
- **The fullscreen search box restored to `position:fixed`** (chapter 1 had been vertically centered as a whole). Two stacked root causes: V1.6.0's consolidation block wrote
  `.search-wrap, section.fs-mobile .fs-search-wrap` both as `position:relative` (same specificity, later wins → overriding `fixed`),
  so the search box fell back into normal flow, and was then dragged to the middle of the screen by `#sec-map:fullscreen`'s `justify-content:center`
  (measured y=464, whereas the × and clock on the same row were both at y=16). Fix: explicitly restore `position:fixed !important`, and delete that leftover flex centering.
- **The drawer's 520ms non-linear open/close finally took effect.** Root cause: `.panel-open` wrote both `left:0 !important` and `animation:drawerIn … !important`
  — ① **an author `!important` declaration outranks a CSS animation** → the keyframes were completely bypassed and there were no intermediate values when opening;
  ② **as long as an element has a running animation for `left`, the browser suppresses the `left` transition** → closing also did not move ⇒ no animation either way.
  Fix: delete `@keyframes drawerIn` and all `animation:` declarations, keeping only `left + transition`.
  Measured trajectory: open −470 → −463 → −443 → −388 → −242 → 0; close 0 → −7 → −27 → −82 → −228 → −470 (520ms, symmetric both ways).
- **The satellite table's search-box right edge aligned with the top search box.** Root cause: `.sec-head`'s `padding-right:52px` reserved for the top-right index
  (and on wide screens there was another 16px difference, section 40px vs hero 24px). Measured 68px to the left at 1440px. Fix: removed that reservation
  (the index is `position:absolute; top:14px`, on a different row from the search box, so it will not overlap) + a `-16px` compensation on wide screens → **the difference is 0 at all four widths**.
- **Exported image bottom bar: writes "Live" when the time slider was not dragged.** `shotTimeTagFront()` previously output `[0 min, X°]` when `off=0`,
  now changed to `[实时, X°]` / `[Live, X°]`; only when time was actually added/subtracted does it write `[+X min, …]` / `[−X min, …]`.

**New features**
- **Incompletely cataloged launch batches use a pale-yellow `#fddb26` frame.** The criterion **comes entirely from the data** (`launchCounts.n` / `pending` / `sats.length`),
  so as soon as the encyclopedia or TLE updates, the frame color, logic, and the "Pending catalog N" count all change automatically.
  Row classes `pend-part` (partially cataloged → tap selects all cataloged satellites) / `pend-none` (none cataloged → selects nothing), both with a yellow frame.
- **Mobile fullscreen fills the screen**: fullscreen height switched to `100dvh` (`100vh` fallback); the canvas keeps `inset:0` and is **not shrunk by safe-area**
  (no more whitespace on the punch-hole/notch side), with the safe area reserved only for controls; after entering real fullscreen it forces scroll to zero and recomputes sizes;
  when real fullscreen is rejected by the system, it no longer "does nothing when clicked", instead degrading to an in-page full-bleed screen **and showing a hint once**.

**Data and automation**
- **The local auto-update task fixed.** Investigation conclusion: the two scheduled tasks (00:00 / 12:00) did indeed fire every day, but **the result code was always
  `0x800710E0` (task refused to run)** — because `DisallowStartIfOnBatteries = true` (the laptop would not run when unplugged);
  and `scripts/fetch_wiki.mjs` depended on `playwright`, while the project **had no `node_modules`**, so even if it ran it would immediately
  `ERR_MODULE_NOT_FOUND`. Fix: ① both tasks changed to allow battery starts + start when missed (`StartWhenAvailable`)
  + a 20-minute execution limit; ② **the script rewritten to zero dependencies** (using Node's built-in `child_process` + built-in `fetch` + built-in `WebSocket` over CDP
  to launch the local Edge and pass the WAF), plus on-disk logging `logs/wiki_update.log`; ③ manual trigger verified **`Result = 0`**,
  the log showing both fetches succeeded and no commit was made because the numbers were unchanged.
- **Clarification**: these two tasks are "Wiki Update", managing only `wiki.json` (the top statistics numbers); **there is no local TLE task**;
  TLE is **fetched live in the browser when the page is opened** from CelesTrak (30-minute session cache, with a public-proxy fallback on failure),
  so online visitors already see the latest orbital elements, and `ct_*.tle` is only an offline fallback snapshot.
- **Privacy**: fetching accesses only two public encyclopedia entry pages (generic desktop UA, incognito context), producing only a set of public statistics;
  a full sensitive-information scan confirmed the release package contains no usernames / local paths / intranet addresses.

**Cleanup and engineering**
- Deleted the two never-executing copies among **3 duplicate `window.placeChartSearch`** (dead code left by historical overwrites).
- `package.json`'s version no longer pinned at 1.4.8 — the release script writes it automatically from `app.js`'s `VERSION`.
- Fixed the contradiction between the README and the repository reality (it said "build and test scripts are not committed", but they are actually all maintained with the repository).
- `.gitignore` completed: `logs/`, the probe scripts `v1??_*.mjs`, `_*.png` / `_*.txt`, `.edgeprof/` / `.edgecdp/` / `.cdp-*/`.
- The release script `build_release.mjs` changed to a **whitelist sync** and gained: producing a **version-less `CISTrack.html`** as well,
  syncing `scripts/`, syncing `package.json`'s version; the sensitive scan tightened (no longer misjudging the author's GitHub account `1471155912`
  as a local username).
- **Fixed online address**: `https://1471155912.github.io/CISTrack/CISTrack.html` (no version number, so the link stays the same across future releases);
  `index.html` changed to redirect to it.

### Regression guards (against recurrence)
- `smoke.mjs`: round 1's 10 + round 2's 8 (level 49 / fullscreen search box fixed / `@keyframes drawerIn` forbidden /
  pending-catalog yellow / export "Live" / `100dvh` / table right-edge alignment / `placeChartSearch` unique) → **179 PASS / 0 FAIL**.
- `visual.mjs`: added a **frame-by-frame trajectory** assertion (the number of intermediate frames in the drawer's open and close + "displacement < 45% of travel in the first 50% of time" = slow-then-fast),
  an in-page suggestion-area `elementFromPoint` sampling assertion, and a table search-box right-edge ≤2px alignment assertion → **0 FAIL** (stable over multiple runs).

### Round 3 (11 items · naming / state independence / screen-off / export / English UI)

> This round completed the "request → task list (with item-by-item side-effect review) → confirm → implement" workflow,
> with the list and item-by-item acceptance in `V1.7.0验收检查清单（第三轮）.md`.

**Rename: GuoWang → CSCN (complete, zero residue)**
- UI copy, top bar (GW→**CS**), chapter 0's main title (Guowang→**CSCN**), derived satellite display names
  (`国网低轨-172`→`星网低轨-172`, `Guowang LEO-172`→`CSCN LEO-172`),
  export watermark and filenames, and README / CHANGELOG / PROCESS all replaced.
- **English definition**: body text / notes / first occurrence use `CSCN` (with the full name *China Satellite Constellation Network* at first occurrence),
  **only the top-bar switch strip writes `CS`** (two letters, same width as the SpaceSail cell).
- **Kept unchanged**: original catalog names (`HULIANWANG DIGUI-178` etc.), external data-source identifiers
  (`GROUP=hulianwang`, `NAME=HULIANWANG|GUOWANG`, the `NAME_OK` regex), internal keys
  (`RAW.gw` / `S.key` / `data-c` / `--c-gw` / `ct_hulianwang.tle` / `cistrack.prefs`).
- The build artifact filename synced to `星网与千帆在轨追踪.html` (the historical snapshots in `archive/` were renamed too).
- Measured: repository-wide `国网|Guowang` hits **0**; the protected strings are still asserted one by one.

**Each constellation saves all its own state**
- New `STORE = {gw, qf}` snapshot: selection, toggles, inclination, observatory point, time progress, map view `S.mz`,
  globe view `G`, chart mode, sort, table page number…… **switching constellations no longer clears them**, but does "save → load".
- The selection is **stored by NORAD** (`S.sel` holds this constellation's array index, so restoring it directly across constellations would select the wrong satellite).
- On load, clear the observatory point's screen coordinates `mx/my` (belonging to the previous screen), `clamp` the page number, and redraw all three places at once (`afterConstelSwap()`),
  to avoid flashing one frame of "the other constellation's view".
- Persistence: `cistrack.store.v1`; when it cannot be read it falls back to defaults, without erroring or losing existing settings.

**Fixes**
- **Observatory-point visible-range dashed frame**: the theme color was cached (`TC`) and not invalidated on constellation switch → both sides showed red.
  Now `renderHeader()` calls `refreshTheme()` immediately after setting `--row-sel`; the inner fill is also unified to `C.theme` (α 0.12).
- **Drawer open animation**: switched to driving `transform: translateX()`. In the collapsed state, if `left` had pushed the drawer off-screen,
  the mobile compositor would **skip the animation** (this is exactly why "close had an animation, open did not"); now the element's layout stays on-screen,
  doing only a transform, with open and close sharing the same transition. The collapsed state gained `pointer-events:none`.
- **Freeze after screen-off unlock**: ① the `visibilitychange` listener was originally written **inside** `fullscreenchange`,
  registering one more each time fullscreen was entered/exited and never reclaiming them; ② after fullscreen re-entry was rejected, `html.pseudo-full`'s `overflow:hidden`
  locked the whole page's scrolling while the unlock code could never be reached. Now: the listener is hoisted out and registered only once; the degradation uses a **section-level `fs-stuck`**
  (keeping the fullscreen appearance, **without locking html/body**); a tap re-enters real fullscreen; a 15-second watchdog + self-healing fallback.
- **Orbit / inclination distribution on mobile required a long press to select**: the touch pan threshold was `moved > 4`, while tap required the accumulated displacement ≤ `TAP_SLOP`;
  a finger wobble would first rotate the globe / pan the chart, exceeding the limit → the tap was skipped (at map 1× pan is a no-op, so it was not visible).
  Now the threshold and tolerance are **unified to 16px**, and the tap decision uses "total displacement relative to the press point".
- **Long-press dragging the info window pops the mobile keyboard**: the project never called `blur()` → after selecting a suggestion, the input kept focus.
  Now focus is released both after selecting and when starting a drag (only the focus, without changing any layout).
- **Chapter 0's four gaps unified to 24px**: constellation-intro text→search box 46→24, search box→restore button 38→24,
  restore button→divider 61/33→24.
- **Chinese leaking into the English UI**: measured 36 places → all fixed. 34 `title` tooltips changed to `data-i18n-title` + i18n table entries in CN/EN;
  the loading mask's `lmTxt` wired into i18n; rules added for `试验星 KL-Alpha/Beta`; **"试验星XXX" unified to
  `Test Satellite XXX`** in English; `fetch_wiki.mjs`'s `toEn()` gained a translation for "theoretical value" and the existing `wiki.json` fixed accordingly.
  The suggestion area's parenthetical keywords were already handled by `localizeNote()`, and an assertion was added against regression.

**Mobile usability**
- The help button `?` **visually enlarged directly 15 → 22px** (the chart fullscreen control row 20px), the `?` font 10 → 13px.
  Its height is still smaller than the other controls on the row (25px), so the row height is unchanged and it stays vertically centered; `margin-right:7px` compensates on the right for the extra width
  → **the row layout is completely unchanged**, and it does not push away the adjacent buttons.
- The slider height was **not changed** per the user's decision.

**Export**
- Resolution: no longer copies screen pixels directly (which equals "screen resolution"; on a computer with dpr=1, exporting gives 1×).
  Changed to rebuilding and redrawing at a higher multiplier **within the same synchronous function**, restoring immediately after export → the page display is completely unchanged, with no flicker.
  The multipliers, high to low, are `[3, 2.5, 2, 1.75, 1.5, 1.25, 1]`, judged by `toBlob`'s **actual byte count**,
  **stepping up while ≤ 12MB and stopping once exceeded**; constrained by `CANVAS_MAX_SIDE=4096`, degrading automatically on failure.
- Naming: `CISTrack_星网_地图_2026-10-05_实时.png` / `CISTrack_CS_Map_2026-10-05_Live.png` /
  `CISTrack_SS_Orbit_2026-10-05_+12min.png`. English uses a **separate ASCII mapping table**
  (`CS`/`SS`/`Map`/`Orbit`/`IncDist`/`SatTable`/`Launch`), all symbols ASCII.

**Regression guards**
- `smoke.mjs` gained 13 round-3 assertions (rename zero residue + protected strings intact, all titles i18n'd, per-constellation state,
  theme-color cache invalidation, blur, no listener leak, fs-stuck, export naming and the 12MB multiplier, chapter 0 spacing, wiki.json zero Chinese in English)
  → **196 PASS / 0 FAIL**.
- `visual.mjs`'s drawer-trajectory assertion changed to **measured endpoints** (no longer hard-coded old values) → **80 PASS / 0 FAIL**.

### Round-3 final corrections (rework after the user's on-device feedback)

- **Satellite names reverted to "the source platform's original naming"**: the previous round had mistakenly put the constellation brand onto the satellite display names too. Now reverted to
  `HULIANWANG DIGUI-128` → **互联网低轨-128**, `HULIANWANG JISHU SHIYAN / HJS` → **互联网技术试验**;
  **English always shows the original catalog name** (no more rewrites like `CSCN LEO-174`). The constellation brand is used only for **UI copy** such as the top bar / title / notes.
- **Root cause of the two constellations' settings "linking"**: when the target constellation "had not yet built a snapshot", `applyConstel()` returned directly,
  so it **inherited** the current constellation's settings (change the minimum elevation, switch over, and the other changed too).
  Now at startup a **factory-default** snapshot is taken first (`initStore()` / `STORE_DEF`), falling back to factory defaults when there is no personal snapshot.
- **Export button does nothing / downloads a low-res old image (major)**: two root causes —
  ① `fitCanvas()` would scale the temporarily enlarged canvas **back down to screen resolution** per `devicePixelRatio` (now overridden with `EXPORT_DPR`);
  ② when redrawing, `drawMap()/drawGlobe()` did not pass `frameStates` → could not get satellite state and aborted (now passed the same way as the main loop);
  ③ plus a fallback: when all tiers fail, at least export the current frame, no longer "no response at all".
  The watermark still showed the old constellation name because `build/satdata.json` **had not been regenerated** (fixed).
- **Mobile tap still required a long press (root-caused)**: chapter 3 (inclination distribution) **previously had no `click` listener at all** —
  on mobile, tapping could only rely on the pointer path, and once the browser judged it a scroll gesture it could never be selected; the map/orbit both had a `click` fallback,
  so only chapter 3 had the problem. Now chapter 3 gets **exactly the same** `click` fallback as the map + 600ms timestamp dedup;
  and the globe's click changed from "looking only at `G.hover`" (touch has no hover at all) to **hitting directly by click position**.
- **Orientation lock re-hardened**: homepage fixed portrait, fullscreen landscape, exiting fullscreen back to portrait.
  `screen.orientation.lock()` takes effect only in fullscreen + a user gesture, so it is done in three tiers: lock if possible (with retry),
  show a "please rotate" hint bar if it cannot lock, and correct once more on rotation.
- **Reverted "mobile fullscreen fills the screen"**: the user confirmed the effect was poor, so `100dvh` and the related safe-area changes are **all reverted**, returning to pure `100vh`.

### Round-3 final, second-correction round (this round · export sharpness / truly independent settings / top-bar coloring / auto-cleanup)

> After re-verifying on a real device, the user still reported three places "not root-caused"; each was traced to its root cause and fixed; "auto-cleanup" and several improvements were also completed.
> Item-by-item comparison and measured numbers are in `V1.7.0验收检查清单（第三轮末）.md`.

**① Exported images "still only a few hundred KB" — the root cause is the multiplier ceiling, not a failure to redraw**
- The previous version did redraw, but the multiplier was hard-coded to `[3, 2.5, 2, …]`, so **the ceiling was only 3×**.
  On mobile the canvas's CSS width is about 358–390px, and 3× gives only 1077–1170px wide → the PNG is naturally only a few hundred KB.
- Now the maximum multiplier is **back-derived** from the geometry: `canvas CSS long side × multiplier ≤ 4096` (the GPU texture limit),
  plus a **total-pixel** safety line (16M, the mobile canvas area cap), so mobile can push the long side to 4096 just like desktop.
- The area budget **reserves the bottom info-bar's height** (`shotStepsFor(cv, 80)`), otherwise `{width×height + info bar}`
  would break the device's canvas area cap, wasting a high-multiplier redraw.
- The size definition is unified through `canvasBox()` (the same fallback set as `fitCanvas`), no longer using `cv.width` —
  before a map/orbit canvas has been drawn, its `width` is just the HTML default 300×150, and back-deriving from it would give absurd values like 13×.
- **The 12MB cap changed to "one more geometric midpoint between the over-limit and passing tiers"**: the tiers decrease geometrically by 0.78,
  so 4096 wide over-limit → 3195 wide passes, leaving a large stretch of sharpness unused near 12MB in between. Now one midpoint probe is added (only once, with a hard gate against lengthening),
  and the map measured going from 3195×2683 to **3619×3038 / about 11.0MB**.
- **The export instant now includes the time-slider offset**: the old version passed a bare `Date.now()`, so dragging to +120 minutes and exporting
  still showed the satellites at "now" on the chart, with only the bottom bar writing `[+120 min]` (mismatched image and text). Now it passes `Date.now() + offset`.
- **Measured** (headless Edge · mobile viewport 390×844 @3x, probe `过程归档/cdp探针/v176_expmeasure.mjs`):

  | View | Per-tier record | Final adopted |
  |---|---|---|
  | Map | `4096×3439 → 13.0MB` over-limit → `3195×2683 → 9.3MB` passes → **midpoint** `3619×3038 → 11.0MB` passes | **3619×3038 / ≈11.0MB** |
  | Orbit | `3195×3929 → 9.9MB` (first tier passes) | **3195×3929 / ≈9.9MB** |
  | Inclination Distribution | `3666×3906 → 0.58MB` (first tier passes) | **3666×3906 / 0.58MB** |
  | Table · current page | `4095×1071 → 0.58MB` | **4095×1071 / 0.58MB** |
  | Table · all | `2793×9876 → 4.8MB` | **2793×9876 / 4.8MB** |

  > The numbers **fluctuate slightly over time** (different satellite positions → different PNG compression), with the map re-measured at 11.01 / 11.08MB, which is normal.
  > **The inclination distribution / table being only 0.58MB is normal**: they are both ~14-megapixel images, but large flat-color backgrounds + thin lines
  > are naturally tiny after lossless PNG compression — judge by **pixel dimensions** (long side 3666 / 4095px), **not by file size**.
- Also fixed a bug that only surfaces when exporting on a real device: the time label in the filename was written as
  `+String.fromCharCode(43)`, and the unary `+` converted the string `"+"` into the number `NaN`,
  so exporting after dragging the time slider produced `CISTrack_星网_地图_…_NaN分.png`. It **only triggered when `off>0`**, and had never been found before.

**② The two constellations' settings are "thoroughly" independent — the time slider was just the most visible one**
- The time slider's root cause: `syncControlsFromS()` wrote back to `#sec-chart .time-r`,
  **but there is no such element on the page at all** (the real two are in the chapter 01 map / chapter 02 orbit sections). The control display values were never written back,
  so after switching constellations the two sliders still sat at the previous constellation's old value, and one drag wrote the old value back into `S.timeOffset` → appearing as "linking".
  Now unified through `setOffset(S.timeOffset)`, refreshing both sliders in one pass + the right-side "Now / +X min" text + the `shifted` highlight + the fullscreen clock state.
- **The color-mode segment buttons fell into the same trap**: the attribute template `[data-color-scope="X"]` did not exist at all,
  and the fallback `#sec-chart .seg-mini` was also wrong (chapter 3's container is `.seg`), so only the map/orbit of the three were written back.
  Now unified to `.seg[data-scope="X"]`.
- **The table sort header** (▲/▼ are class names, not values) was also not written back; now added.
- **The chart zoom/pan** was reset to "auto" by `chartAutoView()` on every constellation switch, which did not count as "saved per constellation".
  Now stored in the snapshot (`chartView`), and restored after `rebuild()` finishes (`pendingChartView`).
- Full re-verification (headless Edge, mobile viewport): CSCN changed to "time 77 min / min elevation 35° / observatory point 7° / all three toggles flipped /
  color all changed to batch / vertical axis perigee / Kepler / batch filter 23095 / sorted by inclination" → switch to SpaceSail (should be all factory defaults) →
  change SpaceSail to another set → switch back to CSCN → **item-by-item fully consistent**; switching to SpaceSail again is also fully consistent. CDP mechanical comparison 2/2 passed.

**③ The top bar's "CSCN / SpaceSail" button theme colors — suppressed by mutually overriding `!important`**
- Root cause: the old rules `.constel button.on{color:var(--bg)}` and `:not(.on){color:var(--dim)}` **both carried `!important`**,
  which entirely overrode the `[data-c="gw"]/[data-c="qf"]` tinting rules added in the previous round (which carried no `!important`),
  so whether selected or not, the user always saw "a background-colored word block" and "gray text", with no theme color at all.
- Now: ① the text is **permanently** tinted with its own theme color (with `!important`, ensuring it beats `.seg button.on`'s base coloring);
  ② the selected state uses a "theme-color tinted background + solid border" slider (`--c-gw-tint` / `--c-qf-tint`),
  so the colored text is legible whether selected or not; ③ the slider DOM moved **after** the two buttons,
  so a sibling selector `.constel button[data-c="gw"].on ~ .seg-slider` can pick the color in pure CSS, leaving no inline color and not failing when the theme changes.
- Measured computed styles: CSCN `rgb(255,107,107)`, SpaceSail `rgb(77,171,247)`; slider background `rgba(255,107,107,0.2)`, border `rgb(255,107,107)`;
  after switching to SpaceSail the slider becomes `rgba(77,171,247,0.2)`. CN/EN (CS / SS) use the same rule set.

**④ Auto-clean project files "unrelated to both the current and archived versions"**
- New `clean.mjs`: whitelist-based, **move-only, never delete** (hits are all moved into `junk/<timestamp>/`, and can be moved back wholesale at any time), **dry-run by default**.
  The current-version manifest (build inputs / data / docs / artifacts) + `archive/` snapshots + `过程归档/` are never touched;
  `_probe.html` / `_*.mjs` / `.*.txt` logs / headless-browser user-data directories / screenshots and export samples in `shots/` that are not current-version assets → moved away.
- Wired into two build flows: `build.mjs` auto-cleans before each build (`CISTRACK_NO_CLEAN=1` skips it, **never blocking the build**),
  and `build_release.mjs` cleans the source directory before syncing, then runs a read-only health check on the release area.
- Measured: **955 MB** cleaned out (the vast majority being the headless Edge user-data directories `.edgeprof` / `.edgeprof2`, about 450–500 MB each).
- `.gitignore` completed with these patterns; `package.json` gained two scripts, `clean` / `clean:apply`.
- ⚠️ An implementation pitfall: `clean.mjs` early on used `execFileSync` to spawn a child process to call itself,
  which **reliably reported EBUSY** (under Windows the same node.exe is occupied when spawned again).
  Now changed to an **in-module call** (`clean.mjs` exports `scan/applyMove/report`, and `build.mjs` imports it with `await import()`).

**⑤ Improvements along the way**
- Show a progress hint bar during export (redrawing is synchronously blocking and takes two or three seconds on mobile; without a hint users would think "clicking does nothing";
  on completion it shows the final pixel size, e.g. "exported 3619×3038").
- The table export's filename no longer repeats the section name (`…_卫星表格_卫星表格_p1…` → `…_卫星表格_p1…`).
- The table export also uses the same adaptive multiplier (the old version hard-coded 2×, which on mobile meant exporting a 390px-wide table at 780px).
- `visual.mjs`'s `findStablePoint` gained a null-pointer guard: on retry, if no candidate point could be scanned it would crash the whole test process; now it judges a failure and continues.
- The constellation switch called `afterConstelSwap()` twice by mistake (left by the same change); removed one.
- `package.json`'s `version` synced from 1.4.8 to 1.7.0 (the release script writes it automatically, but the source directory's copy should keep up too).
- The leftover "国网" in `index.html` / `package.json` changed to "星网" (previously missed, completing the zero-residue rename).

### Regression guards (8 new this round)
- Top-bar buttons permanently tinted with the theme color (and asserting the old `!important` rules **must not exist**),
  the top-bar slider's color picking (sibling selector + tinted-background variable + the slider must be `appendChild`-ed), the time-slider write-back (the old wrong selector must not exist),
  the color-mode segment selector matching the template class name, the sort header written back with the constellation, independent chart zoom,
  the export multiplier adaptive + 12MB + geometric midpoint + area budget including the info bar + unified size definition, the export instant with the time offset + progress hint,
  and the time label not being turned into NaN by the unary `+`.
- `smoke.mjs` → **209 PASS / 0 FAIL**; `visual.mjs` → **80 PASS / 0 FAIL**.

### Round 4 (8 items · epoch definition / chart limits / yellow frame / English title and intro / full restore / top-bar centering)

> Item-by-item comparison and measured numbers (including screenshots) are in `V1.7.0验收检查清单（第四轮）.md`.
> `smoke.mjs` → **224 PASS / 0 FAIL**; `visual.mjs` → **77 PASS / 0 FAIL**.

**Unified epoch definition (requirement 1)**
- The top bar / loading ring / info window / exported image's four epochs are **consistent for the first time**: all take "the catalog's latest epoch = TLE update time",
  and a single satellite's own epoch is on its own row labeled "this satellite's epoch"; the exported image's info line's last item changed to "data update <catalog latest epoch> UTC".
- New **`TLE_LIVE`** flag: on network failure, the top bar / loading ring / info window / exported image all carry "（built-in snapshot）",
  and the top bar's hover tooltip states "could not update online…" — **whether the data is actually up to date is visible for the first time**.
  (The old page gave no hint about this at all; the user seeing 9/29 instead of the current day was exactly the symptom of a network failure.)
- Fixed a timing bug introduced by this round itself: `TLE_LIVE = true` was originally written after `applyFresh()`, but
  `applyFresh → rebuild() → renderHeader()` reads it immediately → **a successful network update would be mislabeled as a snapshot too**. Changed to set it first, with a guard pinning the order.

**Chapter 0 (requirements 2 / 5a / 5b)**
- Added a "**Satwiki info update**" row below "first launch" (taking `wiki.json`'s `asOf`, formatted consistently with the row above),
  shifting the elements below it down by one row.
- The English main title dropped `Orbit`; the constellation names `CSCN`→**`CSCN/GW`**, `Qianfan`→**`SpaceSail/Qianfan`**;
  on narrow screens (≤1100px) it breaks into three lines `constellation name / Constellation / Live Status`.
  **Fixed a concatenation bug**: a `display:none` `<br>` produces no space, so wide screens rendered `CSCN/GWConstellation` —
  changed to "a space + a hideable `<br>`", giving a space on wide screens and the trailing space eaten by CSS on narrow screens.
- The four intro paragraphs rewritten per the specified text (CN/EN × CSCN/SpaceSail), with bold and theme-color tinting strictly within the specified range (organizer/operator are bolded only, not tinted).

**Inclination-distribution limits (requirement 3)**
- Added physical boundaries `0–90°` × `0–36500 km` (GEO) and `clampChartView()`, wired into **all 8** zoom/pan paths;
  when a boundary falls within the viewport, a dashed boundary line is drawn labeled `90°` / `36500 km (GEO)`. Measured: after zooming out ×70 with the wheel, the view is pinned to the full range and cannot zoom further out.

**Launch-history uncataloged rows (requirement 4)**
- Deleted the three "overcorrecting" tint/dim rules (`.ltable td.pend`, `.pend-*/.tag` tinting),
  keeping only the amber border + first-column color bar when selected. Measured: a selected uncataloged row and a selected normal row are **identical item by item except for the border color**
  (text color / weight / opacity / background all the same).

**Full restore (requirement 6)**
- `storeSave`/`storeLoad` deprecated: state now travels only through an in-memory snapshot within the session (constellation switches do not interfere), no longer persisted; startup clears leftover old keys.
- `resetAllPrefs()` upgraded to a **full restore**: the three chart views, selection and batch, both tables' page numbers, all search boxes and suggestion areas, observatory point,
  time offset, globe attitude, map zoom-pan, chart view, **the two constellations' session snapshots**, and **theme** all reset to zero.
- Extracted `setTheme()` shared by the theme button and the restore button; **measured zero field-by-field difference between the three restore paths (click button / refresh / re-open link) and a clean baseline**.
- Deleted the dead code `prefLoad()` / `prefSave()` (zero call sites since V1.4.1, and the only remaining localStorage writes in the whole file)
  and the theme button's never-read `localStorage.setItem('theme', …)`.
- The in-page README's CN/EN descriptions of "settings written to localStorage / remembered" changed to "effective globally within the session, fully restored in all three cases"
  (the original text directly contradicted requirement 6).

**Top-bar button centering (requirement 7)**
- `.nav-actions .seg.constel button` changed to `inline-flex + align-items:center + padding-bottom:2px`,
  with `.cn` adding `margin-right:-0.16em` to offset the last character's letter-spacing. Measured: the ink center is 1px higher than the button center (a deliberate CJK/all-caps optical compensation),
  with consistent deviation across all four CN/EN buttons.

**Project review (requirement 8)**
- 🔴 **Found that the English UI's top bar pushes the right-side buttons (constellation switch / EN / theme) off the screen at widths ~1151–1680px**,
  with `overflow-x:hidden` and no horizontal scrollbar → completely invisible and unclickable. The root cause is the long English section names
  (`Inclination Distribution` alone is 209px) + `letter-spacing:.14em` + `gap:28px`, while the breakpoint hiding the nav links is at 1150px.
  `visual.mjs`'s "no element crossing the right edge" only scans `<section>`, **not covering the top bar**, so it was never detected.
  The proposed fix (not implemented) is in acceptance checklist §10.
- The `visual.mjs` "click-select on the three charts" suite's intermittent FAIL was confirmed to be **a race in the test itself** (the first hit point is always on the ellipse's outer edge + the info window returns to the landing point before the click),
  unrelated to the version; and "top-left corner can also be selected" was silently skipped when no point could be scanned, causing the total assertion count to differ between runs (83 vs 77).

---

## [V1.6.3] — 2026-10-04

### Fixes
- **Many launch-history records were unclickable**: when clicking a pending-catalog / no-TLE batch, `selectGroup` could not find the satellites → no feedback at all.
  Now a row-level selected state is given; and each batch is **back-filled with its count** (data source `launchCounts`), so even without a TLE it shows "N sats" (writing 1 sat even when there is one).
- **Chinese residue in the English UI**: `cnName`/`batchName` completed with `试验星XX` → `Test Sat XX`, `高轨XX星` → `High-Orbit Sat XX`
  (the data contains both "试验星03组" and "试验星03" without "组", all covered).
- **The first three chapters' print key was damaged**: the square-button style was previously **global** `.shot`, which mistakenly hit the first three chapters' SVG print key; now scoped to the table export key.
- **Mobile non-fullscreen leaked the triangle key**: `.fs-panel-btn` was `display:flex` by default; changed to `none` by default, shown only under `.fs-mobile`.
- **The table collapsed when not full / page 2 was pushed out with whitespace**: `fixTableHeight` switched to a fixed row-height baseline;
  pagination changed from "fixed row count" to "fixed row units" (a long-content row counts as 2 units), making each page's total height consistent (measured spread 1px).
- **The homepage pill was simplified**: `tickClock`'s narrow-screen short format had affected the homepage pill; now the homepage always uses the full format,
  and **a single space** is used between the date and time (no longer "T"), shortening the pill length and keeping it centered.
- **Text invisible in light mode**: 4 hard-coded `color:#fff` (help key, print-popup button, page-number input) changed to `var(--fg)`.
- **Clicking a batch in the suggestion area did nothing**: the batch item's `data-lk` mistakenly used `cospar` (`2023-095`), while `selectGroup` expected a bare number (`23095`) → changed to `launch.key`.

### New features
- **Manufacturer fuzzy search delivered**: the real cause was that `makers`' key (a bare number) did not match `L.cospar` (with the `20` prefix) →
  changed to compare against `L.key`, and to match bidirectionally using **all** of the institution's aliases.
  Measured: `histarlink` / `微小卫星` / `shanghaiweixiao` / `五院` / `银河航天` all return results.
- **Multiple selections show only one info window**: `syncSelInfo` changed to take the one with the **smallest NORAD number** (no more overlapping windows).
- **The inclination-distribution batch frame auto-reverts**: automatically returns to "all" after selecting a satellite; the label renamed to "batch/group" / `Batch/Group`.
- **Mobile fullscreen info window**: `syncSelInfo` dropped the `!frameStates` condition (in fullscreen that value may not have been recomputed yet, causing it to never show).
- **The language-switch animation changed to a brightness transition**: new overlay `#langVeil` (z-index 78, higher than the pills 70/75, lower than the top bar) —
  the main content and the pills together "dim to black/white → swap the copy → gradually reveal", starting and ending simultaneously with the top bar's retract-and-drop, two symmetric segments, slow-then-fast.
- **Image output reworked**: the band moved below the image (not covering the frame) + a themed thin divider; `CISTrack` uses the same font as the logo and is tinted with the theme color;
  the parts now separated by `|`; after the time it labels `[实时]`/`[Live]` or `[+X min]`; when satellites are selected it first writes a satellite-info row (one per satellite);
  the last two chapters drop the duplicated bottom row, keeping only the bottom-right declaration, with the page count merged into the top row.
- **Unified info-window format**: the order is fixed to NORAD → batch/group → perigee×apogee → inclination → period → launch date → update epoch;
  removed "semi-major axis" and "catalog name"; consistent across CN/EN, light/dark, and fullscreen. The info window switches language with the language switch.
- **Mobile fullscreen layout**: the inclination-distribution × has equal top/bottom and left/right margins, the control row shifts left accordingly, and the search box lengthens; the first two chapters' search boxes are shortened further to avoid pressing the pill.
- **Table pagination key**: height unified to 26px, text centered both ways; the export key changed to a 26×26 square icon (text removed).

---

## [V1.6.2] — 2026-10-03

### Fixes
- **The fullscreen drawer open/close animation finally right**: the real culprit was the \`visibility:hidden\` added in the previous round as a "do not expose" fallback —
  it had no transition, hiding immediately on collapse, so it looked like "instantly disappearing"; meanwhile the two displacement mechanisms \`transform\` and \`left\`
  stacked, and the former was suppressed by the CSS keyframes, making opening stiff. Now **only the \`left\` mechanism is kept** (520ms "slow-then-fast"),
  and all visibility fallbacks are deleted — the whole open/close process is visible.
  Measured close sequence: left -50.8 → -128.8 → -430 (slow-then-fast).

### Changes (mobile)
- **The fullscreen search box lengthened** (\`min(42vw,236px)\`, measured 164px), so the placeholder "supports fuzzy and mixed search" shows fully;
  a **44px** gap is kept from the right pill.
- **The time pill uses the short format on narrow screens**: \`GMT+8 HH:MM:SS\` (live region, bold, measured width 104px),
  with the border-color change logic unchanged (turning to a yellow breath when the time is pushed away from "now"); desktop still shows the full date and time.
- **The brand name enlarged to 27px** (keeping vertical centering and left alignment unchanged, still leaving a gap from the constellation buttons on the right).

### Known TODOs (next version)
- **Mixed search is not implemented yet**: at present search still only does a simple filter by satellite name; the user's requests —
  "numeric fuzzy (name number → group/batch → COSPAR rocket → NORAD)", "rocket names (CN/EN full/short/alias/pinyin + model serial)"
  "launch facilities (spaceport / pad / launch ship / sea area, fault-tolerant input + multi-language)", "manufacturers (multi-language + support for combining multiple manufacturers)",
  as well as paired parenthetical annotations (bold, ellipsized when too long), search history (per-constellation, shared across CN/EN, cleared on refresh, most recent 6, with dividers)
  — are all **still to be implemented**. This is a fairly large change requiring an alias/pinyin mapping table and a rewritten suggestion engine, to be done specifically in the next version.

---

## [V1.6.1] — 2026-10-02

### Fixes
- **The fullscreen drawer was exposed when collapsed** (desktop and mobile, affecting map/orbit/inclination distribution): it previously used
  \`translateX(-102%)\` (a percentage of its own width, so it did not collapse cleanly on narrow widths), and was suppressed by keyframe animations (transform) such as
  \`.reveal\`. Now changed to a **\`left:calc(-100% - 40px)\`** position (unaffected by animations)
  with **\`visibility:hidden\`** as a second safety net — **nothing is exposed at all** when collapsed, and it shows normally when open.
- **A "mysterious drawer" appearing in the orbit-distribution chapter in fullscreen**: the same root cause, eliminated by the above fix.

### Changes
- **Chapter 03 orbit-distribution fullscreen layout**: the search box moved to the **end** of the control row (swapping positions with "by batch"); the **× button merged into the same row's**
  start (no longer occupying the top-left corner alone), on the same baseline as the whole row's buttons.
- **Mobile brand name**: font size set to 30px with a locked line height of 32px, flush with the right button's top and bottom edges.
- **The mobile map/orbit chapters' fullscreen search boxes** narrowed to 148px (26vw), leaving a gap from the right time pill and staying centered;
  this layout is **fixed** this round, not to be changed later.
- **Light/dark switch**: changed to an independent duration (560ms, slightly shorter than the language switch) and explicitly uses a "slow-then-fast" easing; also suppressed the browser's
  default fade, keeping only the circular wipe expanding from the top-right button.

### Language switch (redone)
- The top bar changed to **"retract upward as a whole → expand downward"**: in the first 310ms the whole top bar moves off the top of the screen while the page is wiped from the bottom up;
  at the halfway point the copy is updated uniformly (at this time the top bar is off-screen and the page fully wiped, so any jump is invisible); in the last 310ms the top bar
  drops back down from above while the page grows from the bottom up. **Both start and end together**, both easing "slow-then-fast".
- Measured: top-bar Y displacement -2 → -11 → -62 → (halfway) → -58 → -41 → 0; page clipping 2.9% → 17% → 100% → 93% → 66% → 0.

### Known issues (recorded honestly)
- The visual regression's 3 globe (orbit chart) selection cases and 1 map finger-wobble case **failed twice in a row this round**;
  they depend on the relatively fragile operation path of "scan the canvas for a satellite point, then click". It is **not yet determined** whether this is related to this round's
  unification of the 26 rules' scope from \`:fullscreen\` to \`.fs-mobile\`. Manual verification: open the page, scroll to
  the "orbit situation" chapter, click a satellite point on the canvas, and see whether the info window pops up. **If it fails, that batch of replacements will be reverted immediately.**

---

### V1.6.1 addendum (fullscreen interaction details)
- **The drawer open/close animation restored**: after switching to the \`left\` transition, the transition was forgotten, turning open/close into a teleport. Now the
  "slow-then-fast" transition is added, and the \`visibility\` switch is delayed until the animation ends — the whole close/open process is fully visible.
- **The × button returns to its original position in the screen's top-left** (it had been moved into the control row, shifting the whole block right); keeping only "vertically aligned with the control row's first line".
- **The control row is symmetrically padded left and right** (a distance from the × right edge), so the two mobile control rows align at the right end; meanwhile the row's scrolling is removed,
  its height hugging the content, with the bottom edge flush against the second control row.
- **Search-box position**: on desktop it is placed last in the control row; on mobile it is placed between "by batch" and "default settings" (distinguished by DOM position + CSS
  \`order\`).
- **Deleted the orbit-distribution "reset view" button**; and added a null check to its event binding (after the button was removed the original code would throw a null reference).
- **Mobile (including landscape, breakpoint relaxed to 900px)**: the first two chapters' fullscreen search boxes narrowed (measured 140px), leaving a gap from the right time pill
  (measured 101px); the time pill and search box have the same height (36px) and aligned top edges, and this fine-tuning also applies to desktop.
- To be confirmed: on **narrow portrait (390px)**, the time pill may still overlap the search box when its content is long; it needs on-device confirmation before deciding
  (optional approach: on narrow screens keep only the time part of the pill).

---

## [V1.6.2] — 2026-10-03 wrap-up

### Fixes
- **Drawer open animation**: the `left` transition had no starting value "when the element is first shown" and did not trigger, so opening was always a jump.
  Changed to \`@keyframes drawerIn\` (with an explicit 0% start point), 520ms "slow-then-fast" like the close.
- **The launch-history list was entirely unselectable**: the `#launchBody` click handler returned directly upon encountering a `<tr>`,
  while the row itself carried \`data-lk\`, so the whole table did nothing when clicked. Now changed to selecting the corresponding batch by row.
- **Chinese residue in the English UI**: completed the satellite-name English rules (`试验星 XX` → \`Test Sat XX\`, `高轨 XX 星` → \`High-Orbit Sat XX\`).

### Changes
- **Chapter 03 renamed "Inclination Distribution"** (English \`Inclination Distribution\`), with the top-bar jump and page title synced.
- **The table's "export image" changed to a square icon button** (text removed in both languages, accessibility label kept), the same height (26×24) as
  "first/last page" on the same row, with the bottom-right position unchanged.
- The header "manufacturer" unified to **Manufacturer** (consistent across CN/EN).

### Known uncompleted
- **Manufacturer fuzzy search still does not work**: the data is in place (\`SATDATA.gw.makers\` 40 entries / qf 19 entries,
  the data-generation script rerun), and the alias table was rebuilt from the manually supplemented list (15 entries with CN/EN and pinyin),
  but the runtime cannot retrieve the records — located to `cur()` being outside the closure and the internal CONST build possibly discarding `makers`,
  requiring further reading of the CONST build logic. The three search classes of rocket / launch site / numeric chain are all measured working.

---

### V1.6.1 addendum two (mobile layout final)
- **The drawer open/close animation is finally noticeable**: it previously used a \`left\` transition (260ms), but the whole CSCN↔SpaceSail switch is 520ms,
  and the drawer was only half of it, so it felt like a teleport. Now changed to **520ms** (\`--anim-t\`) + "slow-then-fast", the same length as the page switch.
  Measured close process left: -7.6 → -54 → -176 → -528 → -1305 (slow-then-fast clearly visible).
- **Mobile top bar**: the brand name shrunk to 20px and moved left, **10px from the left**; the constellation switch button shortened to 56×30 and
  equal height (30px) with the CN/EN and light/dark buttons, with the three's top edges on the same line; **the light/dark button's right edge is 10px from the screen edge** — symmetric with the brand's left
  distance. Desktop also shortens the constellation button. (The light/dark animation and expansion origin are unchanged, still taking the button's geometric center.)
- **The first two chapters' mobile fullscreen search box**: no longer centered, **left-aligned 14px from the × button's right side**, width \`min(32vw,200px)\` (measured 125px,
  **not crossing the screen's midline**); × / search box / time pill **all the same height 36px, top edges aligned**; on narrow screens the time pill narrows to 132px
  (font 9.5px), leaving a **55px gap** from the search box.
- **Orbit-distribution mobile**: the default-settings group moved to the end of the first row, and the search box occupies the second row alone and lengthens (measured width 300px, 20px from the right).

---

## [V1.6.0] — 2026-10-02

### New: non-linear animation system (a product-level upgrade)

Unified parameters: total duration **520ms** (all motions start together and end together); "slow-then-fast" = `cubic-bezier(.92,.02,.98,.46)`,
"fast-then-slow" = `cubic-bezier(.02,.72,.16,1)`.

**① CSCN ⇄ SpaceSail switch (horizontal)** — four motions synchronized:
- The constellation button's inverted color block changed to a **slider** that moves to the target item smoothly and non-linearly (no more instant on/off);
- The page's main content slides out first and the new content slides in from the opposite side (simulating "the new page pushing the old one away");
- The top-bar CISTrack is swept by a tight two-color gradient of the **constellation theme colors** (CSCN red ⇄ SpaceSail blue), mirrored with the switch direction;
- The bottom-right section pill's border color **switches off then lights up** in the new color.
- Direction: CSCN on the left, SpaceSail on the right → CSCN→SpaceSail is "right to left", the reverse fully symmetric.

**② CN/EN switch (vertical)** — same parameters as the constellation switch:
- The **entire top bar** does a two-row up/down roll (the old copy slides out as a whole, the new slides in as a whole, avoiding jitter from each button's width changing);
- The main content is **wiped from the bottom up → grows from the bottom up** (`clip-path`, slow-then-fast), with the charts and tables inside it too;
- The GW/SS and CSCN/SpaceSail buttons are unified to equal width and position; CN→EN bottom-up, EN→CN symmetric reverse.

**③ Suggestion-area open/close animation**: the search suggestion area's expand/collapse changed to a non-linear transition (slow-then-fast), and **all five search boxes**
(page top, satellite table, three fullscreen chapters) support it: click blank space to collapse, click the input again to collapse, blur to collapse.

### Fixes
- **The fullscreen search box and suggestion area pinned to the top** (z-index 78 / 79) and unified to **translucent frosted glass** (the same background as the top bar + 22px blur),
  no longer covered by satellite orbits or the visible area.
- **The fullscreen control panel's width adapts to its content** (measured from 1137px down to 547px), hugging the rightmost control on the right with only the inner padding as distance;
  this rule applies to all three chapters' fullscreen small windows.
- Long English nav copy pushed the brand name onto two lines → the brand area does not wrap and does not shrink.

### Quality
- Smoke **162 items**, visual **77 items** all passing; five viewport tiers (desktop/tablet/portrait phone/landscape phone/small screen)
  with zero horizontal overflow, zero element overlap, and **zero console errors**.
- All motions measured with computed values: slider displacement, the `clip-path` sequence, the gradient `background-position` curve,
  the top-bar two-row displacement, etc., confirming "slow-then-fast" and synchronization.

---

### V1.6.0 addendum (fullscreen layout and switch animation)
- **Chapter 03 orbit-distribution fullscreen**: the search box merged into the control row, placed on the same baseline after "model (Brouwer/Kepler)", with the row's controls unified to equal height;
  on mobile, when it wraps to two rows the search box falls to the second row and centers; exiting fullscreen moves it back automatically.
- **Fullscreen × button**: unified across the three chapters to 26px and centered; the control area shifts right as a whole (measured 44px of clearance), no longer covered by the ×.
- **Language switch**: a separate milder duration (760ms); the top bar's "change text then move" is completely eliminated (the first 380ms is carried by the old copy layer, the
  real top bar hidden, and only at the halfway point is the copy swapped and slid in); the easing is the same "slow-then-fast" as the constellation switch.
- **Light/dark switch**: changed to a **circular wipe** expanding from the top-right button (View Transitions + `clip-path:circle`),
  with duration and easing as above; it has idempotency and a fallback, so it still switches normally when VT is unavailable.
- Engineering note: fullscreen-specific styles always use the `.fs-mobile` class rather than the `:fullscreen` pseudo-class (the latter does not match in headless/simulated environments,
  which once caused two "appears not to take effect" cases).

---

## [V1.5.3] — 2026-10-02

### Fixes
- **The main-page and table search boxes lost their suggestions**: the previous version placed the "fullscreen search box registration" code **after** the binding loop,
  so once the registration threw, it affected the subsequent binding too. Now the registration is moved before the binding loop, and the main page's two search boxes
  (top / table) share the same binding set as the fullscreen search box — measured, all three places' suggestions and selection work normally (18 candidates each).
- **Mobile fullscreen no longer forces landscape**: the fullscreen transition is asynchronous, and the lock was often rejected by the browser at that instant. Changed to
  **retrying 5 times (150ms apart)** after fullscreen takes effect, ensuring the landscape lock really takes.

### Changes
- **Removed the "reset view" button** (fullscreen top-left and the section control area): the bottom-right button column already has "restore initial view", so the function was duplicated.
- **Satellite table**: removed the "all columns" toggle and the "default settings" button; the table **always shows all columns**.
- **The search box above the table moved to the right**, aligned with the page-top search box.
- **The three chapters' info windows unified in appearance**: the special-case styles of the 01 map and 03 orbit-distribution chapters were removed, all adopting chapter 02's
  set (border, size cap, inner padding, and top-right close button fully consistent).
- **Mobile adaptation**: the top bar keeps the CISTrack logo; the fullscreen top search box narrows to 200px (the search key scaled to 22%),
  keeping a distance from the top-right time pill; the fullscreen × button font enlarged to 22px and the △ icon to 19px, for easier finger tapping.

### Quality
- Smoke 153 items, visual checks all passing; five viewport tiers (desktop/tablet/portrait phone/landscape phone/small screen) with no horizontal overflow,
  no element overlap, and **zero console errors**; the three info windows' computed styles compared consistent.

---

### Addendum (the real root cause of the fullscreen search-box binding)
- The previous version **mistakenly inserted the "fullscreen search box registration" code into the body of `saveSearchText()`** — it only ran when switching constellations,
  so the three fullscreen search boxes were never registered at initialization and had no event bindings. Now moved out of the function, placed before the unified binding loop, with
  try/catch isolation. Measured: all five search boxes (top / table / three fullscreen) produce suggestions correctly when typed into character by character (18 candidates each).

---

### Addendum two (search pill and suggestion area final)
- **The search box restored to pill shape**: the search key previously had three rules overriding each other (the last had no rounded corners), and the input had its own solid background
  covering the pill's rounded corners. Now unified into one rule set: the pill and the input/search-key three parts each fully rounded, the input transparent with no border.
- **The suggestion area changed to translucent frosted glass and stacked on top**: its z-index was only 60, so when expanded it interleaved and overlapped the page's buttons and labels.
  Now the whole search box is raised to z-index 150 and the suggestion area to 220, with the background changed to the same translucent `--nav-bg` as the top bar +
  `backdrop-filter: blur(14px)`, and a larger shadow — clearly readable over any page content.
  Measured (hit test): the hits on both sides of the suggestion area are the suggestion items themselves, no longer penetrated by other controls.
- Added three assertions against regression, one of which specifically checks "the style must be written inside `</style>`" — this round had appended the style after
  `</html>`, which invalidated the whole block.

---

### Addendum three (leaked style and English check)
- **Fixed the style leaking outside the page**: the narrow-screen adaptation CSS was appended after \`</html>\`, so the browser rendered it as text and
  a large block of CSS code appeared at the bottom of the page. Now moved back inside \`<style>\`, with a general assertion added: **there must be no content after the end of the HTML**.
- **The loading-overlay copy follows the language**: switching the language also refreshes the two lines "updated to the latest orbital elements / element epoch"
  (previously written only once at load, leaving the old language after a switch).
- **Full check in English mode**: no key in the i18n table has an English value that is still Chinese; scanning the English-mode UI element by element,
  only the "中" character of the language-switch button and the footer's author byline remain Chinese (both intentionally kept).

---

### Addendum four (the top edge of the fullscreen control panel)
- The fullscreen control panel previously **started at the top of the screen** with the frosted glass (enclosing the top-left × and △ too). Now changed so that
  the top edge falls below the three keys (\`top: calc(total height of three keys + gap)\`, measured 112px), the panel height adapts to its content,
  and the right side is rounded — the title no longer hugs the edge, and no large blank area is blurred. The same rule set on desktop and mobile.

---

## [V1.5.2] — 2026-10-02

### Fixes
- **The fullscreen top search box produced no suggestions when clicked**: it had only styling, no event binding — now registered into the search-box linkage system,
  sharing the full behavior set with the main-page search box (live suggestions, history, cross-box sync, satellite selection).
- **The fullscreen top-left buttons disappeared**: △ and "reset view" were previously inside .fs-bar (with its own stacking and positioning context),
  and were covered after the control drawer was expanded. Now hoisted to a direct child of the section, in the same stacking environment as ×, visible in any state.
- **Mobile fullscreen no longer forces landscape**: the landscape lock was previously written in the same tick as requestFullscreen (when fullscreen had not yet taken effect,
  so it necessarily failed); now moved into the fullscreenchange callback.

### New
- **Locking back to portrait before exiting fullscreen** (attempting lock('portrait') while still fullscreen and the permission is available, unlocking back to the system on failure),
  to avoid the phone staying in landscape browsing the main page after exiting.
- **Secondary correction of the scroll position on exiting fullscreen**: rotation and layout reflow are asynchronous, so in addition to the immediate restore, it corrects again at 120ms / 420ms,
  ensuring a return to the position before entering fullscreen (fixing "jumping up a stretch / to the top of the page after exiting").

### Regression inspection
- Added a one-off full inspection: key elements (5 chapters, canvases, tables, jump pills, each search box),
  interactions (switching constellation/language, searching "长八甲Y10", expanding the control drawer), and console-error monitoring —
  result: zero console errors, all elements and interactions normal.

---

## [V1.5.1] — 2026-10-02

### Fixes (severe)
- **Opening suggestions threw `curKey is not defined`**: the search history used a non-existent function to get the current constellation,
  while the correct one is `S.key` / `cur()`. All corrected and an assertion added.
- **A function called but not defined**: `saveSearchText`/`loadSearchText` were called only at the constellation switch, but their definitions were not written into the file
  — it would throw a ReferenceError again. Now completed, with a symbol check on the built file.

### Changes
- **Suggestion-item layout**: the satellite name is followed immediately by a parenthetical annotation (normal color, not tinted with the theme color), with NORAD shown fixed on the far right (batch items show the count).
- **Search box**: deleted the ⌕ round button at the top of fullscreen; the fullscreen search box changed to **always visible**; a **geometric magnifier search key**
  (SVG, theme color, both in and outside fullscreen) was added to the box's right; the placeholder when empty is unified to "supports fuzzy and mixed search" (with an English counterpart).
- **CSCN and SpaceSail no longer interfere**: switching constellations saves the current page's search term, clears the selection and info windows, then loads the other constellation's own search term.
- **Fullscreen top-left three-key layout**: × moved to the top-left (16px to accommodate a large radius), the △ that expands controls directly below ×,
  and reset-view on the same baseline as × — the three points forming a right triangle.
- **The fullscreen control small window** no longer fills the screen; it now hugs just below the top-left corner, sized adaptively to its content.

---

### Addendum (same version)
- The fullscreen three keys changed to fixed positioning (previously absolute relative to .fs-bar's flex row, which could not align strictly);
- The fullscreen search box narrowed to 240px and moved to the right of reset-view, on the same baseline;
- The main page's two search boxes also unified their placeholder and gained search keys;
- All search boxes (in and out) changed to the same translucent frosted glass as the top bar.

---

### Addendum two (same version)
- The fullscreen control drawer (the remodeled .sec-head) restored to display — the previous round had mistakenly added display:none, hiding the whole drawer;
  meanwhile remodeled per request: adaptive height (up to 62vh, no longer filling to the bottom), content starting below the top-left three keys, and no search box inside the drawer.
- The △ button and × unified at 36px, their centers strictly on the same vertical line.
- Fullscreen symbols enlarged: × 18px, △ icon 17px, bottom-right ＋/－ 20px (kept centered).
- The search key's width changed to 15% of the search box (minimum 44px), scaling proportionally with the search box, with the magnifier kept centered.
- The main page's top search box placed to the right, with the "搜索卫星" text label removed.

---

### Addendum three (same version)
- **The fullscreen map no longer has black bars**: it previously could only maintain a "normal ratio" via the canvas ratio, necessarily leaving black at the top/bottom (or left/right) in fullscreen.
  Now changed to a cover rule: in fullscreen the map canvas is set to a size of max(viewport width, viewport height×1325/620) and centered,
  with the excess clipped by the fullscreen container's overflow:hidden — **filling the screen while keeping the ratio undistorted**;
  it recomputes automatically when the window size changes, and restores the original size on exiting fullscreen.

---

### Addendum four (same version)
- **The fullscreen map changed to "album-style"**: it initially keeps the 1325:620 ratio, **centered horizontally and vertically**, filling whichever of width/height is filled first
  (portrait fills left/right first, leaving top/bottom empty; landscape fills top/bottom first, leaving left/right empty); on wheel/pinch zoom the content naturally grows,
  proportionally, into the empty area until it is full — matching the feel of viewing a photo in a phone album. (The previous cover approach would clip from the start, pointing the wrong way.)
- **Fixed the disappearing fullscreen buttons**: the previous cover version stretched the canvas to 1400px wide and centered it, pushing the canvas's right side (including the bottom-right zoom/export
  button column) off-screen; and the canvas stacking covered the top-left three keys. Now the canvas only fills the viewport, z-index reset to zero,
  and all buttons are visible normally.

---

## [V1.5.0] — 2026-10-01

### Fixes
- **Touch required a long press to select satellites**: the tap threshold in `touchZoom` was hard-coded to 4px, while the mouse side used
  TAP_SLOP(14px) — a finger wobble far exceeds 4px, so the tap never fired and only a long press (almost no movement) selected.
  Now unified to TAP_SLOP, with a regression assertion added, preventing two threshold sets from emerging again.
- **An extra `>` appeared before the section title**: the previous version's insertion of the fullscreen exit button left a stray angle bracket, now cleared and an assertion added.

### New
- **Fullscreen forces landscape** (mobile; unlocked when exiting fullscreen; silently fails on desktop and iOS Safari).
- **Search capabilities fully upgraded**: **alias and pinyin** input for rockets / launch facilities / manufacturers, numeric suggestions in four layers
  (name → batch number → COSPAR-corresponding rocket → NORAD), **searching multiple manufacturers at once**,
  results sorted by "proximity → newest to oldest", with the matched field annotated in parentheses after the satellite name (bold, ellipsized when too long),
  and on empty input showing the **most recent 6 browsing records** (per-constellation, shared across CN/EN, cleared on refresh), with dividers between suggestion items.
- **The search round button at the top-middle of fullscreen** (⌕, the same style as × on the left): clicking expands it non-linearly into an input, collapsing after selection,
  with up to 6 suggestions (3 on short screens), and the selected result remains effective after exiting fullscreen.
- **Clicking the top-bar CISTrack logo jumps to the project homepage** (no blue focus ring), and the README's top also gives repository and online-version links.

### Changes
- **The chart's bottom-right buttons** changed to "color on click, fade on release" (:active), no longer responding with a blue ring.
- **The active state restored to inverted** (white block black text on a dark base / black block white text on a light base), and explicitly overrides the map chapter's ghost.tgl and the fullscreen small-window controls.
- **Floating controls unified to frosted glass**: the section jump pill, the chart's bottom-right button column, fullscreen × / ⌕ / △ / reset view / time window.
- **Orbit-distribution chart**: recovered the left whitespace on narrow screens, making room for the button column on the right.
- **The map chapter fixed aspect ratio** (1325:620, the same as fullscreen), undistorted across screen ratios.

---

## [V1.4.9] — 2026-10-01

### New
- **Fullscreen exit button**: in the first three chapters, when fullscreen, a 36px circular "×" button appears at the screen's left-middle (vertically centered) (slightly larger than
  the in-page 32px square button); clicking it exits fullscreen, and Esc/back still works as before. Consistent on desktop and mobile, in CN and EN.
- **Screen stays awake during fullscreen (Wake Lock)**: automatically requested on entering fullscreen, released on exit, and re-requested when returning to the foreground while still in fullscreen.
  On mobile, "screen-off auto-exits fullscreen" is a mobile-browser system behavior (screen-off releases fullscreen; the web page cannot stop it);
  keeping the screen on during fullscreen avoids it at the source; the cost is the screen staying on during fullscreen.

### Changes
- **Bottom-right tier bar**: the Chinese UI shows "↑图轨角星箭↓" (图=map 轨=orbit 角=orbit distribution 星=satellite table 箭=launch history),
  while the English UI remains "↑MOISL↓"; both use font size 13px (buttons fixed at 26×24, the pill itself unchanged);
  the default color changed from gray to the foreground color (white in the dark theme, black in the light theme); horizontally centered within the column, with `line-height:1` correcting the glyph offset.
- **Info-window dragging**: restored the symmetric rule of "keep 24px within the viewport" — on both sides the window can be partially dragged off-screen,
  with the excess clipped, and the page is not stretched wide (overflow-x fallback, introduced in V1.4.5).
- **Info-window drag hint**: removed the spaces around the slash; the color changed to **the current constellation's theme color** (CSCN red / SpaceSail blue);
  moved up by about 9px to hug the info window's lower edge; the English UI shows `Click/long-press to drag freely`.

### Notes
- The fullscreen exit button's × no longer goes through data-i18n (it was previously overwritten into text by the static language replacement).

---

## [V1.4.8] — 2026-10-01

### Changes
- **English launch sites now use "comma + space" to separate the center from the pad**: `JSLC, LC-43/94`, `HCSLS, LCC-1`,
  `JSLC, CACL LCC`; at sea, `South China Sea, HOS`, `South China Sea, BO RUN JIU ZHOU`,
  `East China Sea` (sea area + ship name under the same rule).
- **OMSP reserved**: if the Oriental Spaceport has a land pad in the future (e.g. LCC-1), the English convention is `OMSP, LCC-1`.

### Release preparation
- **All build scripts changed to relative paths** (`ROOT = path.dirname(fileURLToPath(import.meta.url))`),
  so the repository can run directly wherever it is cloned.
- **Dependencies changed to the standard `require('jsdom')` / `require('ws')`** (removing local absolute paths);
  run `npm install jsdom ws` before testing.
- Privacy cleanup: removed local usernames, install paths, intranet IPs, and other traces; internal process docs are not committed to the repository.
- The main file renamed to `CISTrack_v1.4.8.html` (from then on, each version is named with its version number).

---

## [V1.4.7] — 2026-10-01

### New (English UI)
- **Official English conventions for launch sites**: land centers use an abbreviation + space + pad number
  (Jiuquan JSLC / Xichang XSLC / Taiyuan TSLC / Wenchang WSLC / Hainan Commercial HCSLS, e.g. `TSLC LC-9A`);
  at sea, "English sea-area name + space + English ship name" (South China Sea / East China Sea /
  Yellow Sea / Bohai Sea; 东方航天港号 HOS, 东方航天港一号 HOS-1, 泰瑞号 TAI RUI,
  德渤3号 DE BO 3, 德浮15002 DE FU 15002, 博润九州号 BO RUN JIU ZHOU, 德浮15001 DE FU 15001);
  Jiuquan's commercial pad = `JSLC CACL LCC`; unnumbered aprons uniformly `Launch Pad Apron`.
  Measured: all 11 site types correct (including `South China Sea HOS`, `BO RUN JIU ZHOU`).
- The launch-time label `Launch time (Beijing)` → `Launch time (GMT+8)`.

### Changes
- **The launch-history table (CN and EN) headers and data are all centered**, consistent with the satellite table.
- **The mobile top-bar CISTrack's three font tiers each +3px** (26 / 25 / 23px).

### Notes
- User question: opening the HTML directly inside QQ shows plain text — the reason and the countermeasure are in the delivery notes (the file:// protocol is not rendered;
  it is recommended to host it and open it inside QQ via an https link).

---

## [V1.4.6] — 2026-10-01

> This version **replaced** the same-numbered previous version: the "degrade frosted glass on scroll" approach measured no obvious effect, so it was reverted wholesale to V1.4.5
> and redone (the V1.4.5 snapshot is kept in the archive as requested by the user). `PERF_NOTES.md`'s performance-analysis data is kept for reference.

### Fixes (manufacturer column)
- **The link style was suppressed**: `.ltable td a` (white text, no underline) had higher specificity than `.maker-link`,
  so the abbreviation looked like "no tint and no underline". Changed to `.ltable td a.maker-link` (the same style as the satellite name `.sat-link`),
  measured `color: rgb(255,107,107)` (CSCN red) + underline taking effect.
- **Only the first of multiple developers was clickable**: in the entry cell each institution has its own link,
  but the fetch took only the first `<a>`. Now `mkmaker.mjs` captures **all links** in the cell
  (`links: [{n, u}, ...]`), and the front-end pairs them by mutual inclusion of the institution's full name, so **each jumps to its own entry page independently**.
  Measured: all five of "中国商星、鸿擎科技、航天二院、中国电科、氦星光联" are individually clickable.

### New
- **The English UI shows institutional abbreviations**: 航天五院 CAST, 航天八院 SAST, 银河航天 Galaxy Space,
  上海微小 Microsat, 长光卫星 ChangGuang, 微纳星空 Mino Space, 中国商星 CACS,
  工大卫星 HIT Satellite, 北京邮电 BUPT, 格思航天 **Genesat**, 中国电科 CETC,
  氦星光联 **Histarlink**, 鸿擎科技 **HongQing Tech**, 航天二院 **CASIC Acad.2nd**, 垣信科技 **SpaceSail**.
  The layout rule is the same as Chinese: all listed, at most two per row, centered within the row.
- **The English column label changed from Maker to Manufacturer**; the abbreviation "垣信卫星" corrected to "垣信科技".
  The layout rule is the same as Chinese: all listed, at most two per row, centered within the row.

### Fixes (theme flicker + 2nd Academy English correction)
- **Black-white flicker when opening the page**: the first frame was the browser's default white background before CSS took effect. A three-part fix:
  `<html>` gained an inline `background:#050505` (black even before CSS takes effect),
  a new `<meta name="color-scheme" content="dark">` (UA components such as scrollbars also use dark), 
  and confirmed no code path writes the light theme again. CDP burst capture verified: after load, the frames at 100/300/800ms are all dark,
  and the loading page is black from the first frame.
- **The 2nd Academy's English corrected** to `Acad. 2nd, CASIC`.

### Fixes (the disabled zone mistakenly blocking tap selection)
- The disabled zone previously also blocked "tap to select a satellite" — the globe's orbit ring (about 1.27 Earth radii) extends beyond the globe's tangent,
  so satellites in the top-left/top-right corners fell in the disabled band and could never be selected (a recurrence of the old issue fixed in V1.3.8).
  Now the disabled zone blocks only **wheel zoom and pan/rotate**, and **tap selection is no longer restricted**.

### Revert notes
- V1.4.6 (old) "degrade frosted glass + passive on scroll" reverted wholesale: after measurement the user judged the effect poor;
  the passive part is harmless but was withdrawn with the revert, and can be applied separately later.

---

## [V1.4.5] — 2026-10-01

### Fixes
- **On mobile, "the globe, once zoomed, bounces back to the initial view after a while"**: the root cause is that a line in the `resize` handler zeroed the radius,
  and **on mobile, scrolling collapses/expands the address bar, which triggers resize**. The zoom changed to storing a **multiple relative to the baseline radius** (no longer absolute pixels),
  so it survives any size change; `resize` also no longer clears the already-propagated satellite positions (the propagation result is independent of the canvas size; clearing it just wastes a full SGP4 pass).
- **On mobile, dragging the info window stretched the page wide**: the drag's right boundary forgot to subtract the window width, so after the window crossed the viewport's right edge the body gained a horizontal scrollbar,
  and the top clock pill and the bottom-right section pill were pushed right along with it. Now the boundary is computed correctly, and a horizontal-overflow fallback was added to `html/body`.

### Changes
- **The orbit (globe) side disabled zones now follow the globe**: the valid zone = the globe's bounding box + a margin (current radius ×1.12),
  so when zoomed the globe grows and the usable zone grows with it — no more intuitive conflict of "zoomed in but there is still a large disabled zone".
- **The redraw during rotation reduced from 30fps to 20fps**: each frame redraws 400+ satellites and orbit rings, which is the largest cost during rotation.
- **The mobile help popup capped at 72vh** (it was 88vh, almost filling the screen in portrait).
- **The help popup's close key moved left** (`right: 10px → 24px`), no longer overlapping the page scrollbar.

### Notes
Satellite positions are **propagated** once per second anyway (`sec !== lastSec` before recomputing), so there was never a problem of "60 propagations per frame";
the stutter the user felt came mainly from the full redraw during rotation, which this round reduced to 20fps.

### On-device verification (390×844 @dpr2)
- Dragging the info window to the far right of the screen: `scrollWidth 390 = innerWidth 390`, the page was not stretched wide ✓
- Zooming the globe then changing the viewport height (simulating the address bar collapsing): the globe's pixel count 6050 → 6089, **the zoomed state was preserved** ✓

---

## [V1.4.4] — 2026-10-01

### Fixes
- **The disabled bands on the map's two sides were restored**: after V1.4.2 shrank the map to 92vw, the whitespace fell **outside** the canvas,
  while the canvas's interior was still draggable throughout — the user felt "the disabled zone is gone". Now the map is unified with "03 orbit distribution" and "02 orbit":
  **12%** on each side is a disabled band, where a wheel/finger swipe only flips the page, and only the middle 76% operates the map.

### Appendix: reference-site performance measurement
See `PERF_NOTES.md` — an empirical analysis of `findrassvet.ru` (this project's visual and structural reference):
the reason it is smooth is not "using advanced techniques" but **doing far less per frame** (no hand-drawn rendering, no persistent frame loop, no HiDPI canvas).
Each point is listed with "this project's current state / recommendation / side effects", for decision-making.

---

## [V1.4.3] — 2026-10-01

### Fixes
- **The map was off to one side**: the centering was originally "push 50% of the width, then pull back half with transform", which was overridden by two
  negative-margin rules in the narrow-screen breakpoint, leaving only half the displacement — the whole container ran off the left side of the screen (normal at 1440, skewed at ≤1300).
  Changed to the plainest block-level auto left/right margins; measured across the five viewports 1200/1000/860/760/390,
  the map container's and the "02 orbit" chapter's chart's **left and right edges are fully identical**.
- **The manufacturer column's links and coloring**: the code read `m.url`, while the field name stored in the data is `u` —
  so the abbreviation had no theme color, no underline, and was not clickable. After fixing, the first cell has a clickable link.
- The header's first column was overridden by `:first-child { text-align:left }`, making headers like "manufacturer" hug the left — now all unified centered.

### New
- **All launch sites are clickable**: the site links changed to the "launch base / launch site" column captured from the entries (also captured by mkmaker.mjs),
  and all 15 launch-site types **hit** their corresponding entry page (Jiuquan / Taiyuan / Xichang / Wenchang / Hainan Commercial / Haiyang Oriental Spaceport…),
  where the two sea-platforms "South China Sea 东方航天港号" and "South China Sea 博润九州号" point, as requested, to the **Haiyang Oriental Spaceport** entry.
- **The orbit-distribution (chart) also carves out 12% disabled bands on both sides**: within these two bands a wheel/swipe always flips the page,
  and only the middle 76% is used to zoom and pan the chart (consistent with the map and globe).

### Changes
- **Manufacturer layout**: no longer writes "and N others", instead **listing all**, at most two per row, centered within the row
  (1 centered / 3 = 2+1 / 5 = 2+2+1).
- **Header items all centered** (satellite table and launch-history table).
- **Desktop canvas sampling multiplier 2 → 1.5** (pixel count down about 44%), touch devices stay at 2.
- **Mouse-hover hit detection throttled to about 30Hz** (not throttled while dragging, to keep it responsive).

---

## [V1.4.2] — 2026-10-01

### New
- **The satellite table gained a "manufacturer" column** (between batch/group and semi-major axis, and "batch" renamed to "batch/group").
  The data is taken from the encyclopedia entry table's "R&D institution / developer" column, matched exactly by COSPAR (falling back to the launch date when there is no match):
  40/41 batches for CSCN, 19/19 for SpaceSail have values. The entries use full names, while the UI uniformly abbreviates
  (上海微小 / 格思航天 / 航天五院 / 航天八院 / 银河航天 / 长光卫星 / 中国商星 / 工大卫星 /
  北京邮电 / 中国电科 / 氦星光联 / 洪擎科技 / 航天二院), and clicking jumps to the corresponding institution page in the entry (underline + theme color).
  When one launch assembles multiple institutions, the table shows the first two + "and N others", with the full list in the hover tooltip.
- **A hint when newly cataloged satellites are detected**: after opening the page and refreshing online, it compares the online NORAD catalog with the page's built-in snapshot,
  and if new satellites appear (≈ another launch), a dismissible neutral hint floats at the top.
- **Script errors are visible from now on**: any JS error / unhandled Promise shows a red hint bar at the top of the page,
  with "copy diagnostic info" (page version, browser UA, viewport, canvas size, number of bad satellites, error details).
  When the SGP4 library fails to load this is also clearly reported.

### Fixes
- **A problem with a single satellite's orbital elements no longer drags down the whole chart**: `propagateAll` / `mapTracks` / `globeTracks` /
  `twoline2satrec` all changed to per-satellite try/catch. Previously it was a bare loop, and **any bad satellite would throw from the whole propagation function**,
  leaving nothing on the map and globe — this is exactly the symptom the user reported as "after opening in Chrome there are no satellites or light points on the map".
- **Canvas size and pixel-cap fallback**: when the container size is not yet computed, fill in a reasonable value from the parent container (older browsers that do not support
  `aspect-ratio` would fail to compute the height), and cap the canvas's single side at 4096 px (the texture limit of many GPUs;
  a 4K screen + dpr2 exceeds it, and beyond it the whole canvas fails to draw).
- Styles changed to traditional forms: `inset:0` → `top/right/bottom/left` (Chrome 87 and below).

### Changes
- **The map no longer bleeds to the edges**: changed to the same width as the "02 orbit" chapter's chart (92vw centered), with the whitespace at the two sides not belonging to the canvas,
  so a finger swipe on it scrolls the page; the height is computed directly with `vw`, no longer relying on `aspect-ratio`.
- **The large blank areas on both sides of the globe no longer swallow swipes**: when not zoomed, only the area near the sphere (widened to a central vertical band when zoomed) responds to
  wheel zoom and drag rotation, while gestures landing on the blank area are all handed back to page scrolling.

---

## [V1.4.1] — 2026-09-30

### New
- An **"include all columns" toggle** added at the bottom of the export popup (on by default): when on, the exported image includes the hidden columns (ascending node / eccentricity / BSTAR),
  and only when off does it export only the columns visible on screen.
- The export popup's page-number input now supports **Enter** to trigger "export multiple pages".
- This `CHANGELOG.md` file itself.

### Changes
- **Every open starts from the default initial state**: the theme and settings are no longer carried across sessions — opening gives dark + default configuration + the live instant.
  In-session changes still take effect normally, and each chapter's "default settings" button still works; it just returns to defaults after a refresh.
  (The time slider has already zeroed every time since V1.3.6.)
- **Top-bar frosted glass redone**: opacity 0.88 → 0.62, blur 8px → 18px plus `saturate(180%)`,
  adding the missing `-webkit-backdrop-filter` (which previously did not take effect at all on Safari), with a very faint highlight and shadow added at the bottom.
- The map-compliance wording unified into one bold sentence: **the map is only a rough schematic outline of the Earth's continental coastlines and cannot accurately represent the actual projection.**
  (Synced between the in-page note and the repository README)

---

## [V1.4.0] — 2026-09-30

### New
- **Export popup**: the table's export key changed to open a small window with three buttons centered vertically —
  export current page / [input] export multiple pages / export all pages. An invalid input or a page count out of range → the input turns red and nothing is exported.
  Multiple/all pages are stitched directly into one long image, with the filename carrying the page range (`p1-3`).
- **Export bottom bar redone**: the time is **the instant the page is currently simulating** (including the time-slider offset),
  format `GMT 2026/09/30_20:18:00（+8 04:18:00）`; a disclaimer added at the bottom-right; the whole bottom bar changed to **white text**;
  the version number shares the same source as the page.
- **TLE session cache**: the same batch of orbital elements is not refetched within 30 minutes.
- **English title Title Case**: `Orbit Distribution` / `Satellite Table` / `Launch History`
  (the top-bar labels and section titles share the same copy).
- Files needed for open-sourcing: `README.md` / `LICENSE`(MIT) / `.gitignore`.

### Fixes
- Null-value protection completed: `showMapInfo` / `showChartInfo` no longer throw and break the whole frame at the instant data is rebuilt.
- The export bottom bar's font size changed to take the **canvas's real scaling** (the map canvas is 1x, the table 2x); previously the line on the map was larger than the image,
  and the right-side declaration was squeezed out.
- Archive slimming: cleaned up per "keep only the previous + current version", deleting 40 old files and releasing 6.9 MB;
  the test scripts were also included in the archive.

### Notes
- Entry counts changed to be overridable by the `wiki.json` in the same directory (editing the numbers in the JSON updates it site-wide, without rebuilding the HTML).
  The page's automatic entry fetching measured unworkable: direct connection 403, CORS proxy 522 timeout, MediaWiki `api.php` also blocked.

---

## [V1.3.9] — 2026-09-30

- The satellite table is **sorted by NORAD descending by default**.
- Fixed "update epoch" being too far from the main title on narrow screens: the real culprit was **CSS order** — the 1300px breakpoint's rule was written after the 820px one,
  overriding the narrow-screen override. The narrow-screen override moved to the end of the stylesheet, spacing 40px → 10px.
- Top-bar CISTrack 26 → 32px (keeping the top bar at 62px by tightening the padding).
- The loading page's first line no longer repeats the epoch; the epoch stays only on the line below the loading ring.
- Cleaned up redundancy: `mapSec` / `glSec` / `S.obs` / `.br-narrow`.

---

## [V1.3.8] — 2026-09-30

- **Table header and data alignment**: `thead th`'s right alignment was overridden by the later-written `.ltable th` per CSS specificity,
  causing the visual misalignment of headers hugging the left and numbers hugging the right. Numeric columns unified right-aligned, the first column left-aligned; the launch-history table fully left-aligned.
- **The info window no longer disappears after selecting a satellite**: the map / globe chapters lacked the logic of "falling back to the selected item when the hover moves away"
  (the chart chapter had it long ago); three places added.
- **Top-bar font changed to Audiowide** (SIL OFL 1.1, woff2 embedded as base64 for offline use), font size 32px.
- **Globe rotation changed to be time-based**: the old version added a fixed 0.0008 radians per frame, tied to the frame rate — when no satellite was selected the frame rate was low and it looked stopped,
  and once selected the frame rate doubled and it spun fast. Now a fixed angular velocity, independent of frame rate.
- The top-bar switch strip changed to the new section names and new order; the search box in the notes area stretched to the right edge; the narrow-screen epoch spacing tightened.

---

## [V1.3.7] — 2026-09-30

- **Multi-source TLE fetching**: beyond the CelesTrak grouping, added a query by name prefix and a reverse lookup by number,
  recovering the early test satellites (CSCN 181 → 186).
- **Batch metadata completed**: parsed from the entry's launch-records table for CSCN's 12 test-satellite launches (including one marked as failed),
  3 high-orbit satellites, and 6 SpaceSail test satellites, aligning the launch history and the entries' 41 / 19 launches.
- **TLE packed by batch diff**: `satdata.json` 110 KB → 61 KB (-44%), with the HTML shrinking accordingly.
- Restored the ⧾/⧿ zoom keys; new image export (chart + table); the two top items "in orbit / launched" break into two lines in both CN and EN;
  chart→table linkage; mobile font sizes clamped; cleaned up 11 unused i18n keys; tests split into two suites, smoke / visual.

---

## [V1.3.6] — 2026-09-30

20 secondary updates: Chinese by default and the time slider zeroed every time; top-bar CISTrack 22px; the fullscreen bottom-right buttons moved up;
English right-edge alignment; the pagination control on one row on wide screens / two on narrow; the info-window drag hint; the section reorder to
01 map / 02 orbit / 03 orbit distribution / 04 satellite table / 05 launch history, and the tier bar `↑MOISL↓`;
the inclination-distribution chapter redone (horizontal axis changed to inclination, the vertical quantity selectable); satellite-name links to satcat.com; the table module's fixed height;
the mobile epoch moved to the top.
The top three counts changed to **be based on the encyclopedia entries** (CSCN 248 / 244, 40/41; SpaceSail 262 / 262, 19/19).

---

## [V1.3.5] — 2026-09-29 late night

Info window pinned display (not collapsing even when the mouse moves away), draggable past the chart boundary; batch focus; the fullscreen time pill
(live as a thin border, turning to a yellow breath when pushed off "now"); the jump pill auto-showing/hiding; mobile font size raised one tier.

## [V1.3.4] — 2026-09-29

CISTrack branding; info-window revamp ("perigee × apogee" merged into one line); settings persistence and a "default settings" button;
satellite selection in observatory-point mode; whole-row selection of launch batches; a three-segment footer.

## [V1.3.3] — 2026-09-29

The three info windows unified and a "launch time" row added; a 450 ms long press before entering drag mode; the theme color running through the selected row, links, and the selection band;
the top three statistics; fullscreen layout unified.

## [V1.3.2] — 2026-09-29

Tracing pending-catalog satellites (NORAD temporary range 100203–100799, landing as a catalog digest after multi-source verification);
orbit-ring coordinate system corrected (previously the orbit rings and sub-satellite points were not in the same coordinate system, a visible misalignment).

## [V1.3.1] — 2026-09-29

The satellite info overlay is draggable / independently closable / screen-adaptive; the orbit chapter's info bar gained live sub-satellite latitude/longitude.

## [V1.3.0] — 2026-09-29 afternoon

17 interaction and display corrections: zoom levels subdivided; the top bar no longer overlapping; a restore-original-ratio button; removed Ctrl multi-select and added the top search;
whole-batch selection; mobile fullscreen.

## [V1.2.0] — 2026-09-29

A unified gesture zoom / pan / tap layer for the three charts; fixed section numbering; default elevation 35°; observatory-point mode no longer misselects satellites;
globe altitude-shell exaggeration (2.4×); the clock pill fixed; the bottom-right section jump pill.

## [V1.1.0] — 2026-09-29

Fourteen feature upgrades: main-title line spacing and coloring; the hero intro replaced with the two constellations' official intros; CN/EN switching;
map coverage area redone; map zoom; section numbering aligned; globe visibility cone.

## [V1.0.0] — 2026-09-28

The first deliverable version: main title rewritten; rocket links added to the launch-batch table; the footer byline; **opening the page refreshes the orbital elements online**
(falling back to the built-in snapshot on failure, with no loss of functionality); three responsive breakpoints.

> **Version scheme note (finalized by the operator, 2026-12-16)**: the `819AF` series marks this
> broad-refactor campaign — `819AF` = L0 (was 2.0.0.711), `819AF1` = L1 (was 2.0.0.712),
> `819AF2` = stall-incident fixes (was 2.0.0.713). Numeric traces kept in parentheses; package.json
> uses the npm-legal prerelease form `2.0.0-819AF2`. Next campaign round = 819AF3.

> **Version scheme note (finalized by the operator, 2026-12-16)**: the `819AF` series marks this
> broad-refactor campaign — `819AF` = L0 (was 2.0.0.711), `819AF1` = L1 (was 2.0.0.712),
> `819AF2` = stall-incident fixes (was 2.0.0.713). Numeric traces kept in parentheses; package.json
> uses the npm-legal prerelease form `2.0.0-819AF2`. Next campaign round = 819AF3.


## [V2.0.0.819AF8] — 2026-12-30 (L2 round 3: background fetching + bulk in-page card fetch + #17/#18/#20 wrap-up)

All remaining L2 backlog shipped in this authorized release.

1. **Background fetching** (driven by a 5-mode experiment): Cloudflare only penalizes the headless fingerprint; "headed but not visible" (minimized / off-screen / small window) all pass. All four fetchers now run headed + `minimize: true` (`cdp.mjs` adds `minimizeWindow()` / `restoreWindow()`), so windows no longer pop up or steal focus; when the cookie expires the window is restored to the foreground with the blue banner for one click, then re-minimized.
2. **Bulk in-page card fetch**: `fetch_wiki_cards.mjs` switched from per-page navigate (~12.6s/page, 38 pages = 8 min) to "seed page passes challenge → same-origin `fetch()` in page context (cookies/TLS carried automatically — no more bare-HTTP 403) → DOMParser parsing with the same field mapping → challenge pages retried by the Node side after human verification". Verified: `--force` full 38 cards in **55.8s** (8.6× faster), 0 failures; scales to hundreds of entries.
3. **#17 snapshots carry a build ID**: `release.mjs` writes `CISTrack_v<version>+<UTC build id>.html` (distinct filenames per build, immutable labels); prune regex/sort key updated; CI data runs no longer call `release.mjs` (snapshots are produced only at local release, no longer overwritten every run).
4. **#18 reproducible builds**: `mkdata.mjs` introduces **data epoch** `DATA_EPOCH` = newest TLE epoch in the store (replaces wall clock for the 180-day window, layered sampling, 30-day drift, just-launched checks); `generated` is pinned to the **data calendar bucket** (UTC 00:00 of the epoch day) — rebuilding the same data on another day is **byte-identical** (verified with cmp).
5. **#20 separated publishing (minimal viable)**: CI data runs commit only `data/`, `history/`, `wiki.json` etc. (`git add -A` then reset the HTML); the main artifact and snapshots are built and pushed only at local release. Online freshness is served by three channels: `history/` external shards (updated every run) + runtime TLE refresh (TLE_SRC) + the `wiki.json` sidecar; `H34` auto-skips on CI (snapshot lag there is by design).
6. **Data hygiene & translation**: `normBatchName()` strips trailing **citation markers** (`[2]` superscripts leaked into the 23190 batch name and surfaced as Chinese in EN UI); `batchName()` adds the "number-first, bracketed note" form (`卫星互联网技术试验卫星03（CX-19）` → `WHJSW 03 (CX-19)`).

Verification: `mkdata → build → release ×2 → guard_lint 0 → privacy_check 0 → smoke 1044 PASS / 0 FAIL / 0 WARN / 0 DOC / SKIP 5`; 5 new guards (backgrounding / bulk fetch / #17 / #18 / #20); HTML 1.69 MB.

## [V2.0.0.819AF7] — 2026-12-28 (L2 round 2: guard audit + #16 sharded inline history + wiki card recovery)

Three authorized items shipped in this release:

1. **Guard audit** (per §3.1 "our code vs. external world" rule): split 5 hard assertions that mixed external data snapshots with product invariants — L1-15 epoch badge (implementation guard stays red; zero-badge becomes soft WARN), test-satellite/constellation historical batch metadata, two O-1 "≤10 satellites" self-checks, A6 lone-satellite option count, A18/Q41 GEO compression note. L1-15 and A18/Q41 now assert behavioral invariants (badge/note matches actual data state) instead of hardcoded snapshots. Product invariants (A7 same-batch layer, A9 layer structure, i18n) remain hard gates.
2. **#16 inline history switched to v2 shard encoding** (shared with external shards): `mkdata.mjs` adds `encodeHistLite()` (group by satellite, store start day + day offsets, semi-major axis as `(sma−6000)×10`); `app.js` `climbRaw()` adds `decodeHistLiteInline()` to decode back to internal triples, so the rendering layer is untouched. Inline hist 445 KB → 155 KB (−65%), `satdata.json` 601 KB → 303 KB, single-file HTML 1.98 MB → 1.69 MB (−14.9%). Two regression guards added (encoding format + size <400 KB).
3. **Wiki card fetch recovery** (`cards.asOf` stalled since 12-19): 819AF5 only switched `fetch_wiki.mjs` to headed; the other three fetchers stayed headless and were challenged by Turnstile. Now all four use headed + shared profile, with the challenge banner extracted to `cdp.mjs` `challengeBannerJs()`. Verified: all 37 cards fetched, 0 failures, `cardsAsOf` advanced to 2026-12-28 18:27, D4 staleness warning cleared; new guard enforces headed consistency across all four scripts.

Also includes three hotfixes after 819AF6: A7 batch-layer fallback (Q27 rule: fall back to batch median when no matching inclination layer exists), A9 cluster count switched to `assertData()`, and CI mirror retry refreshing SRC (single-writer convergence for Gitee).

Verification: `mkdata → build → release ×2 (idempotent) → smoke 1040 PASS / 0 FAIL / 0 WARN / 0 DOC / SKIP 5`; `guard_lint` 0 violations; `privacy_check` 0 hits.

## [V2.0.0.819AF6] — 2026-12-23 (root-cause fix for CF-blocked datacenter runner red runs: home-fallback branch)

> Since 12-21 22:45 UTC Cloudflare tightened access from Azure datacenter IPs (the same
> platform-wide wave that restricted huijiwiki from non-datacenter networks): celestrak.org
> (also a CF customer) returns 403 to GitHub runners, so scheduled runs went red repeatedly.
> This round makes "data has not actually gone stale" stop producing false red runs,
> without weakening the real stall alarm.

### 1. Three-layer diagnosis
- CI: step 7 "Refresh TLE" failed (exit 7, ~1m45s per run); all subsequent steps skipped;
- **Control measurement**: on a non-datacenter network celestrak returns 200 and refresh
  reports `OUTCOME=ok` — ordinary network egress works normally; only datacenter IPs are blocked.
- Timeline: the 12-21 13:08 UTC dispatch run was still green; all runs from 22:45 UTC
  failed — datacenter IP blocked.

### 2. refresh.mjs: result-oriented gate gains a "home fallback" branch
- The old gate required ≥1 S1 GROUP response per run (added after the 12-16 false-green
  incident as an "incremental progress" check) — this became permanently false on the
  runner, turning exit 7 red runs into the norm.
- New gate: either of two paths counts as "data intact":
  ① Normal path (unchanged): counts ≥400 ×2 + s1ok + epoch ≤3 days ×2 + ommErr=0;
  ② **Home-fallback path**: counts ≥400 ×2 + **working-copy epoch ≤1.5 days ×2**
     (only satisfiable by a same-day home fallback push) + ommErr=0 — s1ok tolerated false.
- **Old guard intact**: the 12-16 false-green scenario (S1 all failed + epoch 2.90 days)
  passes neither path → still exit 7 (blocks "no increment and no fallback" as before).
- On degradation, **both exitCode 7 and 8 are cleared to 0** (NET_ISSUES, once data is
  intact, is merely bookkeeping for "no increment this run"); 3/4/5/6/9 unchanged.
- Added `CISTRACK_SIMULATE_S1_FAIL=1` (injects a 403 before the request to test the
  fallback branch — distinct from the real network-down exit 8 path; never patch
  from.group after the fact).

### 3. Home fallback made routine (update_wiki.bat, outside the repo)
- The daily 12:00 local run now calls `node refresh.mjs` first (a non-datacenter network
  reaches celestrak normally); `data/ct_*.tle`, `data/history`, `refresh_report.json`, `omm_norad.json` are
  committed in the same push as the wiki chain — so the runner checkout stays fresh and
  takes the home-fallback degraded-green path.
- A refresh failure here does not abort the wiki chain (independent data); a genuine
  stall still triggers the loud stale alarm.

### 4. Verification
- Local normal path: S1 114/112 responses → `OUTCOME=ok`;
- Local fallback path (`CISTRACK_SIMULATE_S1_FAIL=1` 403 injection) → degraded `OUTCOME=ok`;
- Fresh 12-23 TLE committed with this round.

## [V2.0.0.819AF5] — 2026-12-21 (L2 round 2: real-browser identity fix — root cause of the Turnstile loop)

> After the watchdog (819AF3.1) and single-writer (819AF4), this round **fixes the fetch
> pipeline itself**. The user reported the tell-tale symptom first-hand: "after clicking
> the human verification it got stuck in a verification loop".

### 1. Root cause: spoofed UA contradicting the auto-updated browser (★ key finding)
- `cdp.mjs` unconditionally overrode `--user-agent` with a **hard-coded constant**
  (Chrome/131 Edg/131, set back in V1.9.x) — but Edge had **auto-updated** to real
  version **159** (measured 2026-12-21: ProductVersion 159.0.4402.55). The UA string
  claimed 131 while the engine and the **sec-ch-ua Client Hints headers** (which cannot
  be overridden) honestly reported 159: **self-contradictory identity — the most classic
  anti-automation red flag**.
- The whole timeline fits: mid-December the auto-update crossed a version boundary,
  turning "approximately correct" into "obviously lying" → challenges tightened →
  30+ consecutive failures across Node fetch and CDP → **even a real human click got
  stuck in "pass → server-side re-scoring → challenge again"** (what gets scored is the
  browser environment, not the click).
- **Fix**: by default **do not pass** `--user-agent` (Edge uses its real UA with
  consistent Client Hints); `opt.ua` remains for explicit override in special cases.
- **Verified**: the first run after the fix passed in 36 seconds (fresh stats:
  Xingwang 302/298, Qianfan 280/280) — identical to pre-12-18 behavior.

### 2. headed visible window + four-script shared profile + one-click human fallback
- `openBrowser` gains `opt.headed`: no `--headless=new/--disable-gpu`, a real visible
  window; Turnstile is far friendlier to visible windows, and during a loop the user can
  actually see what is happening.
- New `sharedProfileDir()`: the four wiki-pipeline scripts (fetch_wiki / tables / cards /
  launch_results) **share one fixed profile** — one manual verification click feeds the
  whole chain (bat runs them serially, no lock conflicts; the old
  'edge-profile-fetch-wiki-tables' is retired).
- When the challenge does not auto-pass: **a blue explainer banner is injected at the top
  of the challenge page** (states this is a CISTrack data task, what to click, and what
  happens if untouched — per the user's request for clear prompts), the wait window
  defaults to 5 minutes (`CISTRACK_HUMAN_WAIT_MS`), and a timeout gives up safely with
  existing data preserved.
- `waitContent` gains an `onChallenge` callback (fires once on first detection, deduped).

### 3. Task de-duplication
- Windows scheduled task `CISTrack Wiki Update 0000` (Beijing 00:00) **disabled**
  (reversible at any time via Enable-ScheduledTask); the 12:00 run is kept —
  challenge prompts now only appear when the user is most likely at the desk.

### 4. Lessons locked in
- **Always let the browser present its real identity**: overriding UA (especially a
  pinned version) in an auto-updating environment inevitably becomes a contradiction,
  and contradiction is the #1 anti-automation scoring flag.
- When "automation gets blocked", check in order: ① navigator.webdriver;
  ② **UA vs Client Hints consistency**; ③ profile history & cookies; ④ IP reputation —
  this round ruled out ④ (the user's daily browser on the same IP works fine).

## [V2.0.0.819AF4] — 2026-12-21 (L2 round 1: wiki.json single writer + auto-close data-warn)

> 819AF4 starts the L2 phase. This round = backlog items **#19 + #21** (user-selected,
> following the recommended order 21→19).

### L2-19: wiki.json single writer (build.mjs no longer writes back to the repo root)
- **New layout**: the repo-root `wiki.json` (the file the page fetches at runtime via
  `./wiki.json`; Pages deploys the repo root) has a **single writer = the local task
  chain** (fetch_wiki.mjs / fetch_wiki_cards.mjs, home-network egress). build.mjs drops
  the whole "build/wiki.json → root" write-back (with its triple no-regression guards)
  and keeps wikiCounts/wikiAsOf/wikiFieldsOk as a **read-only sanity check** (missing
  fields / stale snapshot → warn only, write nothing).
- **Why it must be single-writer**: the old write-back path, even with three guards
  (added after the 2026-10-10/10-17 incidents), could only block **regression** — not
  "build-side derived fields (cards status etc.) change slightly → CI commits →
  **resets the wiki watchdog clock**". After this change, "last wiki.json commit" means
  exactly one thing: the last successful article-stats fetch. The watchdog is reliable.
- **Guard rewrite** (smoke): an anti-regression guard (any path in build.mjs that writes
  the root wiki.json turns red), existence of the read-only sanity check, and **field
  completeness of the root wiki.json** (after single-writer it is the page's only runtime
  data source); the old "root === build/wiki.json in sync" assertion is retired (they may
  legitimately differ now).
- mkdata keeps producing build/wiki.json (embedded fallback + cards status audit) — untouched.

### L2-21: auto-close data-warn issues once data recovers (fix "open-only, never closed")
- **Incident**: the 53h TLE stall issue (#3) opened on 12-16 stayed open for 5 days
  after data recovered on 12-18.
- **Fix**: both watchdog steps in update-tle.yml gain an **auto-close section** — when
  the run reaches the "below alert threshold" branch (TLE ≤30h / wiki ≤72h), open
  data-warn issues **with this pipeline's title prefix** are closed with an explaining
  comment; `|| echo skip` tolerates network jitter so a failed close never turns the
  run red. The >48h/>120h red branches are unaffected.
- Verification: after pushing, a manual `workflow_dispatch` run should auto-close #3.

## [V2.0.0.819AF3.1] — 2026-12-21 (local-task patch round: push-first gap + wiki watchdog)

> A bug-fix patch release after 819AF3 (819AF4 is still reserved for the L2 round).
> Trigger: while verifying "is orbit of 211K wrong", 3 local wiki commits were found
> stranded for 3 days.

### 1. update_wiki.bat push-first gap fix (root cause of the stranding)
- **Incident**: three successful commits (12-18 00:03 / 12-18 12:03 / 12-19 00:03)
  never got pushed. From 12-19 12:01 Cloudflare served the "Just a moment..." page
  to this machine 27 times in a row (9 rounds × 3 attempts, all fetch_fail) — each
  run gave up early and **never reached the push block**.
- **Root cause**: the push block's comment promised "next run retries push first",
  but the implementation had push AFTER the fetch steps — a give_up never got there.
  Promise and implementation did not match.
- **Fix**: a push-first section right after taking the lock, BEFORE any fetch step
  (when `git rev-list --count origin/main..main` > 0: pull --rebase + push; on
  failure log `RESULT=push_first_fail` without aborting the refresh). The patched
  script was **run end-to-end once to verify** (syntax correct; WAF still blocks,
  but the push-first branch behaves as designed).

### 2. CI wiki watchdog (closing the "local task dies silently" blind spot)
- The TLE stall watchdog (819AF2) only watches data/ct_*.tle. Wiki stats can only be
  fetched from the home network (Cloudflare blocks datacenter IPs) — **a silent local
  failure had no alarm at all**; 2.5 days of unnoticed staleness proved it.
- New step (update-tle.yml, always): if **wiki.json was last committed >72h ago →
  open a data-warn Issue; >120h → same Issue plus red**. Thresholds far wider than
  the TLE 30h/48h: WAF passage is probabilistic by nature; 72h ≈ 6 consecutive
  failed rounds before alarming, to avoid noise.

### 3. WAF blocking status (recorded; fetcher untouched this round)
- Since 12-19 12:01 the home machine failed 27 times in a row against
  sat.huijiwiki.com (challenge page, 5691 bytes, title "请稍候…"); reproduced
  manually on 12-21 19:05 (3/3 fail). Historically WAF passage was probabilistic
  (10-14 note: both constellations passed every run; it has degraded since).
  **Fetcher left unchanged this round** — UA/fingerprint tweaks are low-yield and a
  browser-grade fetcher breaks the "no browser dependency" convention. The watchdog
  now turns silent failures into loud ones; if still blocked after 72h, evaluate
  options then (added to the L2 backlog).

### 3. Version-suffix regexes widened across the release pipeline (root-caused during release verification: 4 spots + 1 guard)
- **Recurrence**: the two-suffix 819AF3.1 re-triggered the segment bug fixed back in
  the V1.9.9.630 era — release.mjs BADGE_RE ate only `2.0.0.819AF3` and left `.1`
  behind, so the badge gained a segment per run (observed 7 segments); smoke then
  produced 4 false FAILs (_VER parse failures ×2, an outdated badge-segment guard,
  and repo_hygiene missing the new artifact from the whitelist).
- **Uniform fix**: version regexes now use `(?:\.[0-9A-Za-z]+)*` (any number of
  suffix segments) — release.mjs BADGE_RE + pruning regex, smoke _VER/VM,
  repo_hygiene ALLOW_ROOT_RE, five spots in total; the source guard (smoke's
  compliance scan of version regexes) now also accepts the `*` form; the badge
  segment guard went ≤4 → ≤6 (the legitimate patched form is 5 segments; the
  stacking accident signature is ≥7, so the guard's intent is unchanged).
- **Idempotency verified**: release.mjs ran twice in a row; the second run printed
  "badge already at" = no more stacking; the previously polluted README badge was
  healed by the widened regex back to `2.0.0.819AF3.1`. **Lesson locked in**:
  "? one-segment-only" version regexes have bitten this project twice (630,
  819AF3.1) — always use `*` from now on.

## [V2.0.0.819AF3] — 2026-12-16 (L1 wrap-up: items 14/15)

> The last two L1 items land; the L1 stage of the 819AF campaign is complete. Next campaign = 819AF4 (L2).

### L1-14: guard_lint generalized + waivers must carry reasons
- **R1 generalized** (external review B7): the old rule matched a fixed variable-name list and missed
  `launched.n > 100` / `>= 38` / `>= 50`-style scale snapshots. New R1b: any `.length/.size/.n`
  compared with **N>=10** (either direction); emptiness checks (`=== 0`/`> 0`) never match.
- **R4**: a bare `guard-ok` without a reason is now a violation.
- **All B7 misses are now reported** (30 found live — all floor-guards / format invariants / code
  constants, each annotated with a reasoned `guard-ok`) -> 0 violations / 35 waivers printed.

### L1-15: data-credibility trio
- **Epoch-age badge**: parses the epoch from the unpacked TLE line and renders an "epoch N days" badge
  in the satellite table **only when epAge > 7 days** (zero visual change on healthy data); re-entered
  satellites are not marked. The info panel keeps its own epoch row.
- **DTC/KL membership ruling (confirmed, documented)**: mixed launches count by the wiki roster
  (verified 26128 = DTC-01 + China Mobile-02 -> `launchCounts {n:1, tot:2}`, rendered "1/2 sats");
  `wiki.inOrbit` (289) / `wiki.launched` (293) follow the wiki roster; stable test satellites count
  as in-orbit per the on-page reading rules. **No code change — confirmed and documented.**
- **Member-maturity gate (confirmed present)**: < 4 history points and < 30 days since first sight ->
  conservatively "maneuvering"; < 2 points hides the maneuver rate — newly catalogued members cannot
  pose as "in-orbit · normal" with insufficient evidence.
## [V2.0.0.819AF2]（数字轨迹 2.0.0.713） — 2026-12-16 (stall-incident fix: five consecutive reds, 57h)

> Five consecutive scheduled runs failed 12-14~12-16 and data stalled 57h. Direct cause: the two e2e
> scripts added to CI in L1-13 require jsdom, but `npm ci` lived inside the smoke step five steps later
> -> the adversarial step crashed -> the commit step was skipped. Three structural fixes:

### 1. Dependency preparation decoupled (stop-bleeding)
- `npm ci` moved out of the smoke step into its own step (step 2, shared by all node steps).

### 2. Data gate vs test gate tiered (root fix)
- **Adversarial (+ both e2e) moved after commit/push and mirror**: data integrity is enforced by
  refresh's own gates (outcome-based / freshness / bad-lines, all before the commit); the adversarial
  suite is a **pipeline-structure guard** — red means code problems, but no longer freezes data.
  Same root as 12-06 (D4) and this incident, consistent with the 11-12 principle.
- New order: cache -> npm ci -> offline selftest -> refresh -> freshness -> hygiene -> **commit -> mirror**
  -> adversarial+e2e -> guard-lint -> smoke.

### 3. Repository-side staleness watchdog (root fix)
- New always-run step: reads the **last commit time** of data/ct_hulianwang.tle from git —
  > 30h opens a `data-warn` issue (deduped); > 48h opens it and **fails the run**.
  The freshness gate measured the runner's working copy (fresh every run) and could not see the
  repository-side stall — this 57h stall with all-green gates is the proof. The local watchdog
  (update_tle_watchdog.bat) is still recommended; they complement each other.

### 4. Misc
- H42 guard distance {0,700} -> 5000 (outcome-based block, same source as failure C/E).
- CHANGELOG bilingual glue fixed: 711/712 headings were glued onto separator lines / the previous
  paragraph tail (insertions whose block lacked a leading newline), breaking the bilingual count
  assertion -> 55/55 aligned.
## [V2.0.0.819AF1]（数字轨迹 2.0.0.712） — 2026-12-14 (L1 round: items 9-13)

> Lands external-review items 9-13, plus two root fixes for the local task found during L0 wrap-up.

### 1. Outcome-based gate + exit-code table (item 9)
- `refresh.mjs`: a fixed-endpoint non-200 no longer blindingly exits 7 — it first asks "did this round's
  artifacts hold up": both TLEs >= 400 entries, newest epoch <= 3 days, S5 real-failures = 0. All pass ->
  degrade to a warning (OUTCOME=degraded); any fail -> keep exit 7.
- The fixed endpoint (S1 GROUP) now retries 3 times like satcat.
- New exit-code table (0/3/4/5/6/7/8/9) and a trailing `OUTCOME=<name>` line shared by CI, watchdog and
  humans (observed both `OUTCOME=ok` and `OUTCOME=upstream_down` locally).

### 2. S5 batch requests (item 12)
- The fallback path went from per-satellite (worst case 400 requests) to `CATNR=a,b,c` batches of <= 50
  (1-8 requests). Batch failure falls back to per-satellite only on malformed responses — a network-level
  failure no longer falls back (the circuit-breaker would just burn 37 pointless requests, as observed).
- Real upstream: gw 72/72 via batch. The offline stub now speaks comma lists too (previously it parsed
  only the first satellite per batch: "54 pending -> 2 fetched" — caught while building).

### 3. Smoke test tiering, layer one (item 13)
- New `assertDoc()`: README/CHANGELOG/workflow/**source-structure text-match** assertions fail as DOC
  warnings without touching the exit code. 310+6 migrated; 708+ stay hard (data contracts / DOM behaviour).
- `e2e_fake_sat` / `e2e_extreme_data` are now in CI (appended to the adversarial step).

### 4. Two root fixes for the local task (L0 wrap-up)
- `update_wiki.bat`: `SRC` unified to the repo (logs/lock live in `logs/`); timestamps via PowerShell are
  pure ASCII (`%date%` GBK bytes made the log a "binary file" for grep). Dry-run verified.
- `logs/` added to `.gitignore`.

### 5. Data-age watchdog (item 11, local side)
- New `update_tle_watchdog.bat` (hourly scheduled task, register manually — command in the header):
  epoch <= 30h silent; 30-48h auto `gh workflow run` fallback; > 48h auto-open a `data-warn` issue.
  Machine-readable `RESULT=ok|triggered|issue|trigger_failed|issue_failed`.
- **Acceptance**: ok path ran live (age 13.7h -> RESULT=ok); triggered path verified with a 10h-threshold
  copy (RESULT=triggered written, dispatch sent).

### 6. Known boundaries
- The "endpoint failed but data intact -> degrade" path cannot be reproduced on this machine; it is verified
  by the CI network (watch tonight's run).
- The full four-job split (fetch/build/verify/mirror) moves to L2 together with the data/code separation —
  the current single job's step order already guarantees data lands without being frozen by checks.

