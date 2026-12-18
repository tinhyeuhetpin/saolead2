# SAOBEO LEAD V2 — implementation log

Date: 2026-12-18 (ICT)
Upstream production repository: saomailuong-maker/saolead2
Development fork: tinhyeuhetpin/saolead2 (owner-confirmed, GitHub permissions pull/push/admin verified).
Production baseline: main @ 2801b2671053670c3c5d078f016b73881f255168, confirmed against owner-provided Vercel deployment source.
Feature branch: codex/lead-v2-discovery-crm, based on the exact upstream production commit. Previous direct upstream writes were denied HTTP 403; the newly created fork has verified write access and matches the baseline. The tested changes are being submitted to the fork as a draft PR; inspect GitHub for the actual commit and PR state. Do not merge before acceptance; production is still linked to upstream and is not being changed by this checkpoint.

## Implemented (001A / initial 001B / initial 001C)

- Read the remote AGENTS.md and installed Next 16.3.5 guides for actions, forms, page props, data fetching and request-scoped memoization. Downloaded 162 text files at the pinned baseline and verified their Git blob SHA individually. GitHub Git objects preserve all unchanged assets/docs.
- Baseline npm ci failed because @emnapi/core and @emnapi/runtime were missing from the lock. Regenerated package-lock only with npm 11.21.3, no version changes to existing dependencies; npm ci and Prisma generate then passed.
- Reduced authenticated navigation to five primary sections. Dashboard shows saved customers, available phone, not-contacted stage and due tasks. DB list limits fields, paginates 25 rows server-side and filters name/phone, area, industry, stage and phone presence. The list no longer computes opportunity scores or loads scans.
- Detail screen prioritizes contact info, manual activities, stage and reminders. Copy and explicit tel links; no one-click outbound or automated follow-up. Old outreach route redirects to leads; legacy mutation entry points for outreach logging and phone changes are suspended. Existing public reports/demos remain accessible and revocable without generating new branded material in the primary UI. Existing published content and CRM data are not deleted.
- Discovery page offers search of the saved directory and authorized TSV intake (copy from Excel, up to 100 rows per batch), with Vietnamese region/industry suggestions, preview, permission attestation, source and date in notes, server validation, transaction-scoped dedupe by normalized name+location. Existing records are skipped, not overwritten. A serializable transaction retries conflict; separate businesses at different addresses may share a phone. Source label is self-declared, not verification.
- Both existing Places transports persist Google-derived fields. The new branch hard-disables legacy search/add/import/server actions (no production switch) pending provider permission and safe source redesign; historical sessions/inbox retained and no new provider calls. Existing legacy provider internals are retained for later redesign, not safe to reactivate. Tests mock legacy policy only to keep regression coverage while production gate is closed.
- Manual lead entry requires source/permission; safe HTTP(S) website protocols, length validation. No Google API key, payment settings or migration necessary for this PR.
- Fixed baseline IPv6 literal classification in website audit validation; baseline 4 tests previously failed with DNS_ERROR rather than UNSAFE_TARGET. This is not a complete SSRF audit.
- Display authenticated Git repo/ref/SHA/runtime region in system status. Reuse actor lookup within one React render, reduced Prisma payloads, Vietnam timezone for new reminders.
- Existing score/pipeline/audit/draft code and historical records remain in the repository; default contact-centric UI no longer exposes score generation/demo creation. Do not infer real measured speed gains from code-level changes.

## Validation

- Node 24.24.0, npm 11.21.3. No production DB or provider calls; all test DB calls mocked, build uses a loopback fixture URL (not a running database).
- Baseline: npm ci initially FAIL, fixed lock npm ci PASS; typecheck PASS, lint PASS, Vitest 207/211 (4 IPv6 failures).
- Current: typecheck PASS, eslint PASS, Vitest 220/220 (47 files). Final npm run build PASS (Next 16.3.5, 12 generated pages, dynamic routes). Final typecheck/lint/Vitest rerun PASS after build.
- No staging database or browser end-to-end provided. Live concurrent import, full data restoration, responsive visual check and Vercel Preview deployment still need testing. Do not merge yet.
- No schema change. Source metadata is currently notes + sourceType; future migration should make source, verification, permission and do-not-contact first-class fields; manual single-entry duplicate warning and full concurrency/migration test still required.

## Next (002 / 003)

1. Choose an authorized discovery source. RapidAPI Basic limit in README is historical, not verified subscription. Google Places (New) billing/free tiers differ by field mask; phone/website use higher tier. Official policy restrictions prohibit treating Google Maps as a bulk marketing directory or storing/exporting restricted content. Do not enable legacy gate by environment variable. Review actual license and paid quota before building allowed API modes. See https://developers.google.com/maps/documentation/places/web-service/policies and https://cloud.google.com/maps-platform/terms.
2. Preferred no-Google route: source inventory for local trade associations and business-owned public contact directories with reuse permission, OSM regional extract pilot (ODbL attribution/derived dataset separation, https://www.openstreetmap.org/copyright). For ongoing commercial service, self-host or contract Overpass rather than rely on congested shared instances (https://dev.overpass-api.de/overpass-doc/en/preface/commons.html). Test real coverage for Đức Trọng/Đà Lạt and requested groups (agriculture, F&B, cafe, dentistry, small retail); start with licensed files via intake. Add source-aware pagination and persistent server-side atomic budgets only after these gates.
3. Provision isolated staging DB/fixtures, verify actual DB region and production backup. Check Vercel preview variables are isolated. Run desktop/mobile E2E, import duplicates/concurrency/auth scope and failure recovery. Compare p50/p95 TTFB, DB timing, LCP to main. No auto paid API or plan change; Vercel commercial plan compliance needs owner decision. Inspect Vercel commit/status, merge only after acceptance.
4. Rollback: feature branch is additive, no migration. Do not overwrite main; if future merge/deploy fails, revert PR or use previous Vercel deployment 2801b26. DB backup and rollback are independent of Git.

## Deployment checkpoint — 2026-12-18

- Verified the fork `tinhyeuhetpin/saolead2` and draft PR #1; tested application changes are commit `a4236df25dc8c7530111a638da05a1379a880c25` on `codex/lead-v2-discovery-crm`. Keep the upstream repository and fork main unchanged until acceptance.
- Authenticated Vercel read access succeeded for team `saobeo`, project `saolead`. The production deployment is READY, from `saomailuong-maker/saolead2` / `main` / `2801b2671053670c3c5d078f016b73881f255168`; aliases include `saolead.vercel.app` and `www.saobeo.com`.
- Vercel Git namespace discovery currently exposes the upstream GitHub account, not the fork owner. Creating isolated Next.js project `saolead-v2-preview` linked to the fork returned HTTP 403 (no project-create permission). No CLI credentials available; re-listed projects and confirmed no preview project was created. No V2 Vercel build or runtime validation has occurred.
- Owner action: import the fork in Vercel using the appropriate authorized GitHub connection and select the V2 branch for an isolated preview. Configure a separate test database and preview-specific secrets through Vercel directly. Never copy production secrets or data into this preview. Check plan/usage before any paid change; no production migration, deployment, alias change, API activation or spending was performed.
- After preview access is ready: verify deployed commit, build and runtime, run authentication/import/duplicate/pagination/mobile tests on staging fixtures, measure latency, and only then request production acceptance. Automatic provider discovery remains disabled in V2 pending licensed source design.
