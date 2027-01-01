# Atom hosted Studio + private local emulator Canvas

This candidate is for the hosted HTTPS Studio page on the SAME Windows
computer where its dedicated Android emulator runs. There is no paid
remote emulator, USB connection, public tunnel, WebSocket relay, browser
extension, or server-side ADB. Android/remote phone browsers cannot reach a
laptop's 127.0.0.1; hosted remote viewing requires a different architecture
and is not enabled.

## Launch after hosted candidate deployment

1. On the authorized Windows desktop use the existing isolated runtime
   D:\AtomNativeCanvas-0101. Its official Android 35 AOSP emulator and
   x86_64 synthetic preview APK were verified earlier. The APK package is
   com.finsol.portfolio_mobile.review.canvas, not the user's real Atom or
   earlier real-data review package; it has no INTERNET permission.
2. Open PowerShell and run the local candidate launcher:
   pwsh -NoProfile -File "D:\AtomNativeCanvas-0101\hosted-studio\scripts\start-atom-hosted-canvas.ps1"
   It starts only AtomStudioCanvas on serial emulator-5570, isolated local
   ADB port 5048, preflights the APK SHA256, and installs only that synthetic
   package on the confirmed emulator. Emulator runs headless and uses
   1.5 GB memory. First boot may take up to three minutes. Keep its terminal open.
3. Open https://studio.anithix.com/admin/ui?tab=canvas&product=atom&mode=design
   in Chrome on that SAME Windows desktop, sign in with the verified
   Google owner account and enrolled multifactor method. Click Connect
   local emulator. Chrome may prompt for Loopback Network Access. Choose
   Allow if you want to connect. We never silently grant or bypass this
   permission. If blocked, change the site permission yourself or use
   local Studio fallback.
4. The local iframe opens after a harmless /ready handshake. Paste the
   terminal's one-time code INSIDE that private local frame. A real frame
   changes the header state to Live dedicated emulator. Use native taps,
   swipes, back, and the six local geometry controls; exact native renderer
   acknowledgment appears after a local design draft was actually applied.
5. Disconnect in the local frame or close it. Stop the terminal when
   finished (Ctrl+C), and if needed run:
   pwsh -NoProfile -File "D:\AtomNativeCanvas-0101\hosted-studio\scripts\stop-atom-hosted-canvas.ps1"
   The stopper verifies the exact AVD and never targets a personal phone.

## Security / scope

- Option appears only in Atom Canvas Design on the existing native-design
  cloud activation and verified owner session; owner MFA is independently
  checked via the existing ownerTotpStatus service. No new cloud feature
  flags, permissions or product controls for other applications.
- Explicit user click triggers loopback access. Browser native permission
  is required. The current Chromium guidance recommends targetAddressSpace
  'loopback', permission checks, and explicit user gesture:
  https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access
- Hosted Studio can read only a fixed readiness marker from
  http://127.0.0.1:18784/ready. There are no credentials, device metadata,
  or screen bytes in this response. The frame, JS and CSS are served from
  the loopback service. CSP uses frame-ancestors https://studio.anithix.com,
  no remote script, connect-src self, no forms, no remote frame. The
  browser sandbox allows scripts and its own origin but no forms, popups,
  top navigation or other device permissions.
- Parent's origin cannot invoke or read /pair, /frame, /input, /draft,
  /draft-status, /close even with a known token; all are localhost-origin
  only. Code is typed into sandboxed loopback-origin iframe; parent
  Same-Origin Policy prevents reading it, the DOM or the PNG. Frame posts
  only a strict protocol + coarse state. No uploaded screenshots, cloud
  credential, Firebase token, or real portfolio data. No browser user
  authentication is inspected by the companion.
- One-time code expires after five minutes; session expires after twenty
  minutes or two minutes idle. Frame captures and commands verify exact
  dedicated AVD and exact synthetic package foreground every time.
  Only bounded taps, swipes, Android back and six validated native geometry
  values. A transfer is not acknowledged until the actual Flutter frame
  applies that exact revision.
- Existing published Atom native design is separate; this preview uses
  the earlier real-widget synthetic fixture with its approved exported
  Studio defaults. Six geometry fields are live local preview only.
  It does NOT claim that every new published element mapping is loaded
  into this older synthetic fixture, or that authentication/business data,
  release APK and production publication are now remotely connected.

## Verification

node --test src/lib/preview-contract/atom-native-canvas.test.mjs src/lib/preview-contract/atom-hosted-local-canvas.test.mjs

A separate clean Playwright/Chrome 159 fixture intercepts all requests to
the exact HTTPS Studio origin; no deployed page or actual owner session is
loaded. It verifies browser Loopback Network Access permission denied and
explicitly granted in that disposable context only, then confirms local
iframe pairing, real-browser Same-Origin Policy denial of parent DOM
access, refusal of parent requests to sensitive endpoints, bounded local
input and disconnect. This test does not grant permission in a user's
actual Chrome profile.

Set ATOM_CANVAS_HOSTED_BROWSER_TEST=1 and ATOM_CANVAS_CHROME to an absolute
Chrome executable; run node scripts/verify-hosted-local-canvas-browser.mjs.
Use ATOM_CANVAS_ACTUAL_EMULATOR=1 plus ATOM_CANVAS_EMULATOR_ADB after the
dedicated emulator and synthetic APK are ready for actual Android proof.
The standalone fixture is not a representation of deployed Studio UI.
## Candidate: on-the-fly six-field Studio mirror

Synthetic QA only. After pairing, expand **Local QA controls** inside the local frame and click **Mirror six Studio draft controls**. The hosted Atom inspector sends only card radius, card padding, gallery gap, dock height, toolbar icon size, and card height. Subsequent changes are debounced and coalesced. The local frame applies those fields through the existing dedicated synthetic APK transfer and reports success only when the native adapter acknowledges the exact revision. Stop the mirror inside the frame to revoke its nonce and discard queued changes. Existing in-flight local transfer may finish. The mirror never publishes or alters the real account. This requires the updated local companion script plus Studio candidate; older companions do not advertise capability.

The parent gets only coarse mirror opt-in/acknowledgement metadata, never pairing token, native frames, account data or direct access to local protected HTTP routes. Exact fixed parent origin, parent window, synthetic frame origin, current session nonce and increasing request ID are validated. Private app mode does not accept mirror configuration. Other element positions, card shapes, typography, palette, workflow controls and APIs are not mirrored by this older six-field synthetic APK. Those require a separately reviewed, bounded synthetic native adapter.

Verification: `node --test src/lib/preview-contract/atom-draft-mirror.test.mjs src/lib/preview-contract/atom-native-canvas.test.mjs src/lib/preview-contract/atom-hosted-local-canvas.test.mjs`; `ATOM_MIRROR_BROWSER_TEST=1 node scripts/verify-atom-draft-mirror-browser.mjs` (PowerShell set env separately). The disposable browser uses a synthetic device adapter on isolated port 18786; it does not connect to production or an actual emulator. Physical dedicated synthetic renderer verification remains a separate gate.
