# Year in Taste — v1.0.0 release plan / 发布规范

Status: agreed release scope, acceptance not yet completed.  
Target: 2026-12-18 (JST). Feature freeze: 2026-12-14 (JST).
The date is a target, not permission to ship a release blocker.

## Scope and milestones

| Date (JST) | Scope |
| --- | --- |
| Dec 4–6 | Freeze scope, establish acceptance criteria, archive ranking experiment evidence |
| Dec 7–8 | v0.6.8: storage safety, install guidance, backups and migration |
| Dec 9–10 | v0.6.9: search recovery UX, latency and cache improvements, queue validation |
| Dec 11–14 | Poster, onboarding, export/share, real-device iPhone acceptance; freeze features on Dec 14 |
| Dec 15–17 | Release candidate: regression and blocker fixes only |
| Dec 18 | v1.0.0 if release gates pass |
| January 2027 | Gradual ES module extraction, JSDoc/type checking, language and data-source evaluation |

Cut unfinished optional features at freeze rather than extending the feature schedule. Do not replace the production music ranking with PR #22's experimental variants before release. No new external data source, automatic expanded recall, search-query telemetry, or large-scale refactor in release scope.

## Release blockers (P0)

- Reproducible loss, corruption, silent overwrite, or irreversible incompatible migration of existing drafts.
- Exported backup cannot be restored, invalid backup replaces valid data, or storage failure silently reports success.
- Core editor, manual entry, Top N/awards, poster generation, or save/share flow cannot be used in supported iPhone Safari or installed web app.
- Security or privacy defect, including unintended disclosure of personal drafts, credentials, or newly collected search terms.
- Upstream failure or timeout prevents continuing with manual entry or damages existing edits.
- Required regression check fails, or required P0 acceptance evidence is missing.

Ordinary upstream ranking misses, cosmetic issues, optional installation or persistence denial (when editing and backup still work), and nonblocking feature omissions are not blockers by themselves. Document known issues and defer them where appropriate. A failed required test must be resolved or shown not to apply with recorded evidence; do not silently waive a P0.

## Ownership and go/no-go

- Product owner (repository owner / project maintainer): final go/no-go decision and scope tradeoffs.
- Implementation and QA: provide change review, automated results, manual acceptance evidence, unresolved defects, and rollback instructions.
- Independent reviewer: challenge risks and evidence; no unilateral release approval.

The product owner records a release decision in the RC PR or release notes, with tested commit SHA, environment/device and OS, acceptance results, known issues and rollback target. Any unresolved P0 or missing P0 evidence is NO-GO; postpone the release rather than waive it.

## Required acceptance checklist

Record pass/fail/not tested with date, commit, and evidence. Unchecked means unverified, not passed.

### P0 — data safety
- [ ] Refresh and reopen browser: draft remains complete.
- [ ] JSON export/import round trip restores all supported fields and user images.
- [ ] Invalid/corrupt JSON cannot overwrite existing data.
- [ ] Storage quota/write failures show actionable guidance, without false success.
- [ ] Existing drafts from supported older versions load correctly.
- [ ] Multiple tabs do not silently overwrite each other's changes.
- [ ] First iPhone Safari visit offers dismissible Add to Home Screen guidance before editing; normal browser use remains available.
- [ ] Persistent storage request is feature-detected; denial/error does not block editing and does not imply backup is unnecessary.
- [ ] On a real iPhone, make a Safari draft with distinctive text, ranking and image; export JSON; locate the actual exported file in Files (Downloads or the user's configured location); add app to Home Screen; launch it; select that JSON through the import file picker; compare all restored contents; reopen and verify persistence. Confirm the original Safari draft was not deleted. Record iOS version and observed behavior.
- [ ] Backup reminder is understandable, dismissible, and does not imply a poster image is a restorable backup.

### P0 — core product
- [ ] Add/edit/delete works for every supported media type; manual entry remains usable when providers fail.
- [ ] Top N and custom awards work; generated poster contains the expected content.
- [ ] Real iPhone Safari and installed web app can generate, save and share a poster using supported flows.

### P1 — search and mobile quality
- [ ] Explicit artist queries: Smooth Operator / Sade; Self Control / Laura Branigan; Creep / Radiohead; Stan / Eminem; Plastic Love / 竹内まりや; 晴天 / 周杰伦. Check intended work in top 3 using title and artist identity.
- [ ] Search failure/timeout offers artist refinement and manual entry.
- [ ] Latest search wins; stale requests cannot overwrite newer results.
- [ ] Optional popularity provider failure does not prevent base results within the chosen budget.
- [ ] Chinese, Japanese and English interface; switching language preserves draft.
- [ ] Light/dark appearance; no horizontal overflow or blocked primary controls on iPhone.
- [ ] Measure latency, success and coverage separately from ranking; report numerator/denominator and p50/p95, sample conditions and exclusions.

Required search regression fixtures should be deterministic offline tests. Live provider health is recorded separately; a temporary provider failure alone is not a blocker when manual recovery remains usable. Expanded stratified benchmark (60+ queries) is a quality target; do not delay release solely for optional ranking improvements.

## MusicBrainz queue validation (v0.6.9)

Current module-level Promise queue requires validation in local Workers runtime and preview deployment. This is a risk hypothesis, not a demonstrated defect. Start with controlled/mock upstream and ten concurrent distinct searches; inspect runtime errors, timeouts, cooldown and actual outgoing start times. Do not load-test the public MusicBrainz service.

If the existing implementation fails, evaluate request-local scheduling with shared scalar state only:
- Bound the maximum queue delay; rejected requests must not reserve a slot.
- Do not reclaim cancelled slots; each request owns its own waits and I/O.
- Recheck cooldown and the latest actual start time after waking; reschedule within the remaining budget or return a bounded busy response.
- Reserve/check/update actual start atomically before initiating upstream I/O, and assert adjacent actual start times are at least 1100 ms apart under concurrency.
- Apply Retry-After to cooldown; retry only when policy and remaining budget allow, at most once, using a new slot.
- Test cancellation, wake-up jitter, cooldown, queue capacity, Retry-After, and deadline exhaustion.

This is per-isolate best-effort scheduling, not global rate limiting. No distributed guarantee; consider global coordination only if evidence justifies it.

## Rights and privacy

Keep provider attributions, add a notice that artwork rights remain with respective rights holders, and review actual API/artwork terms consistently for every provider. A notice is not a license. Do not introduce new artwork storage/distribution or data providers without reviewing applicable terms. Keep existing local-first privacy commitment; no default search-term logging.

## Evidence

- [PR #21: search benchmark and rate-limit diagnostics](https://github.com/chaeyoung-lab/year-in-taste/pull/21)
- [Production benchmark](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47339369275): successful searches 14/16 → 16/16; end-to-end Hit@3 10/18 → 12/18; sampled covers 16/18 → 18/19. Limited observations, not causal proof.
- [PR #22: experimental recall probe](https://github.com/chaeyoung-lab/year-in-taste/pull/22)
- [Offline recall replay](https://github.com/chaeyoung-lab/year-in-taste/actions/runs/47348316032): 11 paired queries, 14 targets; union Hit@3 8/14 vs baseline 6/14, with six queries excluded. Experimental only, no production adoption.
