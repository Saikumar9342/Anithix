# Studio quality gates

Use Node.js 22 and the checked-in npm lockfile. Run npm ci before verification.

## Release and local checks

- npm run lint: repository-wide ESLint, with zero errors or warnings.
- npm run typecheck: TypeScript without emitting files or relying on incremental state.
- npm test: full source unit/contract suite using the TypeScript-compatible tsx test runner. The Git patch fixture configures its own temporary repository so the workstation's global EOL settings cannot change the result.
- npm run verify: all the above, followed by a normal production-mode build. The CI workflow disables the mock preview flag. Production credentials must never be copied into test environments.

## Mock-only UI regression

Install the development Chromium with npx playwright install chromium, or set CHROMIUM_PATH to a local Chromium executable. Start the Studio preview bound to loopback with the environment values:

- NEXT_PUBLIC_ANITHIX_SITE_MODE=studio
- NEXT_PUBLIC_ANITHIX_BRAND_PREVIEW=1
- NEXT_PUBLIC_ANITHIX_BRAND_CLOUD=0

Run npm run dev -- --hostname 127.0.0.1 --port 4267 in a separate terminal, then npm run test:browser. The browser script refuses non-loopback hosts, aborts every external request, and checks export action geometry and keyboard access, recipe popup, clipboard and downloaded JSON at 320, 390, 768, 1024 and 1536 pixels in both Studio themes. No account, publication or production data is used.

Set CHROMIUM_PATH before running npm test to include the isolated browser crypto test as well; otherwise that one test is explicitly skipped.

## Firestore permission rules

The separate emulator instructions are in firebase/README.md. They require Firebase CLI and rules-unit-testing tools and use the dedicated local demo project. Never run these tests against live Firebase. The npm quality gate does not claim to verify deployed Firestore rules. Execute these tests as a separate release prerequisite before changing rules or declaring the production freeze.

The CI workflow validates a normal build on Windows and Linux and the mock browser workflow on Linux. It does not deploy anything.

## Extended desktop positions (separate activation)

The optional five-field Orbis position contract retains schema version 1. The production activation flag NEXT_PUBLIC_ANITHIX_UI_EXTENDED_POSITIONS_ENABLED is off by default; enable it only after coordinated Orbis adapter and reviewed Firestore rule publication. Studio mock mode permits synthetic verification without cloud writes.

For the local synthetic browser fixture also set NEXT_PUBLIC_ANITHIX_ORBIS_EMBED_READY=1 and NEXT_PUBLIC_ANITHIX_UI_EXTENDED_POSITIONS_ENABLED=1. Run npm run test:positions against the loopback preview. The fixture intercepts the exact Orbis iframe URL and blocks all other external requests. It checks legacy adapters, malformed/stale capability and acknowledgement messages, selected mounted layers, all bounded fields, mobile fallback, reconnect, and explicit save/review simulation. The older READY and APPLIED envelopes are unchanged. Production flags and rules are not activated by this test.

### Registered Orbis element inspector (staged only)

The optional schema-1 `elementOverrides` map stores allowlisted property/layer pairs, not CSS selectors, arbitrary code, private row identifiers or data. The `orbis-elements-v1` registry uses `<page>:<layer.id>` for each declared layer, including page-scoped shared shell layers. Repeated elements are edited as their registered group. The 13 bounded property maps support up to 4,000 assignments in a 262,144-byte normalized snapshot. Missing fields restore app defaults. Desktop geometry is bounded at actual widths of 1024 px or greater; narrow layout defaults remain protected. Non-geometric palette/weight may apply across breakpoints. Icon size and gap are meaningful only for appropriate elements.

The production `NEXT_PUBLIC_ANITHIX_UI_ELEMENT_OVERRIDES_ENABLED` and Orbis `VITE_ANITHIX_UI_ELEMENT_OVERRIDES_ENABLED` flags default off. Activation requires a coordinated, verified runtime adapter and separately reviewed rules rollout. The exact trusted iframe capability `ANITHIX_UI_PREVIEW_ELEMENT_OVERRIDES` advertises the registry and canonical property list only after a real configuration acknowledgement. An absent/older capability does not unlock publication of unconfirmed fields. The editor requires a selected mounted real layer before changing each value, then fresh app confirmation before save/review. Import never silently applies unsolicited element maps; reset per property restores the app default. The existing atomic revision and owner authorization flows remain unchanged.

Check generated Firestore allowlists with `node firebase/generate-element-rules.mjs --check`; run the demo emulator tests against an isolated demo project. Never use the production Firebase project or real post/account data for synthetic tests. Compose remains a private concept tool, not a deployed screen or arbitrary API/action editor.
