# Atom-only production activation (2027-01-01)

This branch starts at production `7b5f9da`. Web source changes are limited to Atom native authoring, an independent native public metadata endpoint, approved collection artwork and the permanently fail-closed icon-review endpoint. The general Design API, seven-product catalogue, UI/brand APIs, public website and Orbis source remain unchanged. Local synthetic Android Canvas is not included in this hosted release.

**Do not deploy `firebase/firestore.rules` to the live project.** The repository file contains prior non-live features. The live Firebase console on Jan 1 was verified by exact bytes against historical `a0f553742e16eca526b447fdac34ce7bd5667332`. Use only **`firebase/firestore.atom-live.rules`**, a single insertion immediately before the historical final deny rule. Removing that exact native block restores historical bytes.

- Historical live 15,307 bytes SHA-256 `da5f0b10088e836ac2660e2295b1f3584bbcec5585b6c67c087e12a352f5c54d`.
- Atom-only graft 35,516 bytes SHA-256 `458cb6c043f84d4131d7be13db71da2cd5836260fa2638c7d6a5c8d989d52b35`.
- Verify live rule hash again just before publishing; if changed, stop instead of overwriting. Keep a copy of prior live rules for rollback.
- Set only `NEXT_PUBLIC_ANITHIX_NATIVE_DESIGN_CLOUD=1` at build and `ANITHIX_COLLECTION_ARTWORK_CLOUD=1` at runtime. Preserve existing Studio mode, brand cloud/Firebase settings and Orbis flags. Keep `NEXT_PUBLIC_ANITHIX_BRAND_PREVIEW=0`. Do not enable the general design or low-code flags as part of this task.
- Deploy scoped rules, then Studio build. Before publishing, verify actual MFA owner account, current revision and no stale draft. Under Atom > Design system > Shape & motion studio, initial default draft includes approved Object Gallery policy, explicit 5 element groups and 42 control groups. Save privately, review and publish via UI. No admin credential or bypass.
- Verify `GET /api/design/native/v1` exact Atom-only JSON and revision, and `GET /api/design/collection-assets/v1` manifest v3 with each WebP hash. Icon-review POST must remain 503 until trusted review service is provisioned. Verify previously recorded Orbis UI and brand revision/hash unchanged, no new general design publication. Then verify actual standalone phone consuming the live snapshot without USB. Never claim authenticated or physical-device verification from local tests.
- Roll back a native profile via immutable revision history; do not roll back unrelated Orbis/brand state. Disable native flag or revert frontend if needed. Only restore the exact prior rules if no intervening rule changes, and with explicit release operator review.

Local QA: strict lint, TypeScript, complete unit suite and actual route tests passed; scoped Turbopack production build passed. Emulator tests validate native exact stage equality, non-MFA/other/anon rejection, reviewed atomic publication, stale or missing stages and invalid permutations. Historical live graft emulator tested separately from repository candidate. No production write, sign-in or deployment by this preparation.

