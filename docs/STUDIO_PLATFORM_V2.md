# Anithix Studio · reusable product workspace

This release extends the existing owner-authenticated Studio; it does not replace V1 published configuration or update any product's account data.

## Workspace

- Canvas and Identity share the selected product, yet retain separate review, save, publication, and history workflows. Hiding Canvas tears down the actual preview connection; returning reconnects it.
- The Component Lab provides 15 finite component families, 118 interactive recipes, eight icon treatments, and three coordinated design bundles. Recipe and bundle exports are design-kit proposals; they are not published application settings.
- Projects includes the seven existing public product registrations and temporary owner-session project drafts. A new web, mobile, or desktop project can be identified, configured with 20 bounded appearance families, and exported/imported as validated V2 JSON with environment and service metadata. New draft IDs cannot overwrite the V1 products.
- Service metadata for existing and new projects supports development, staging, and production; Firebase, Supabase, and generic API origins; bounded public settings; and server-side secret references. Configured metadata never implies a working link or healthy database.
- Original SVG signature marks for the parent brand and seven public products are source-controlled. Identity can use tested compact PNG copies in a **draft** under the existing raster-only contract. SVG source and animation specimens can be downloaded/previewed; no arbitrary SVG uploads are enabled. The Studio's actual initial owner verification and connection placeholder use the signature loader. Product-side loading integrations remain separate releases.
- Visual design references: [Apple HIG Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Apple HIG Layout](https://developer.apple.com/design/human-interface-guidelines/layout), [VS Code workspace UI](https://code.visualstudio.com/docs/editing/getting-started/userinterface). Glass is reserved for chrome, control groupings and navigation; actual app content and iframe appearance remains independent.

## Runtime connection and trust boundaries

The generic V2 web SDK provides strict capabilities, source/origin/nonce checks, and latest-request acknowledgment. A real application must install the adapter in an independently authorized read-only route. Studio must separately approve the exact child origin and its deployment CSP. Native code requires a native validator and real build/device test. No arbitrary network health probes, imported runtime health claims, new live iframe origins, or automatic publication.

V1 Orbis remains the existing live publishing adapter (98 finite variants with its own verified gates). All additional product previews and publication routes must be independently deployed and verified. Do not present an illustration or fixture as a native runtime.

## Private data and encryption

Drafts deliberately remain session-only until protected persistence is ready. Export JSON includes design tokens and public service metadata only, never real secrets or credentials. This file can reveal product metadata; keep it private if it describes unpublished services.

The server-only vault candidate uses authenticated AES-256-GCM ciphertext, owner/project/environment/credential-name AAD, versioned keys, and a strict compare-and-swap service. See `STUDIO_PRIVATE_VAULT_REVIEW.md` for verification requirements. It is intentionally not an HTTP endpoint or enabled storage path until independently verified Firebase server authentication, host key management, server-only ciphertext persistence, limits, and an authorized credential retrieval policy are provisioned. No raw-key field exists in this release.

## Verification

Build and browser review should use a synthetic owner-preview build with external requests blocked; no real records or authentication writes. Production mode must remain owner-gated, with existing Firebase rules and V1 configuration unaffected. Run the existing V1 tests plus the component-catalog, compiled V2 project/SDK/integration tests and vault tests before a non-force production deployment.

## Monochrome Studio revision

Owner requested a black-and-white-only Studio from sign-in to every editor screen. The shell uses true neutral black, charcoal, silver and white instead of blue-tinted dark glass. Product previews, uploaded identity artwork and editable color swatches retain their original product colors.

Reference research (original implementation, no copied artwork):
- [Design Tool Interface — Editor & Inspector UI](https://dribbble.com/shots/27623730-Design-Tool-Interface-Editor-Inspector-UI): content-first editor with focused tools and inspector.
- [Inspector Widget — Light and Dark UI Concept](https://dribbble.com/shots/26550687-Inspector-Widget-Light-and-Dark-UI-Concept): neutral-black inspector hierarchy and grouped controls.
- [Login page UI Design](https://dribbble.com/shots/24696399-Login-page-UI-Design): compact dark authentication hierarchy; Studio retains its real Google-only entry, not fictitious credential fields.
- [SaaS Dashboard Redesign — Before & After](https://dribbble.com/shots/26218954-SaaS-Dashboard-Redesign-Before-After): grouped settings, spacing and alignment across configuration forms.
- [Acti Settings Dashboard](https://dribbble.com/shots/27888534-Acti-Modern-SaaS-App-Settings-Dashboard-UI-UX-Design): organized, distraction-free settings.

No branding publication, server connection, secret storage, or app data changes are part of this visual revision.
