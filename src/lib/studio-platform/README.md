# Studio platform V2 (isolated candidate, independent of V1)
- registry.ts: project draft and capability enum validators; status is always draft. Suggested values are proposals only. Browser origins must be normalized HTTPS DNS host names, no port/path/query/userinfo or IP literals. DNS names can still resolve to nonpublic IPs: this SDK performs no fetch or resolution. Use only owner-verified product deployments; do not enable arbitrary server requests or an automatic universal frame-src.
- parent.ts: call before navigating a dedicated iframe; use a fresh cryptographically random 16-byte nonce for each connection and close before changing project/device. Owner-controlled Studio must add an exact, reviewed child CSP frame-src for each known integration. Display readiness only after READY, and applied only after matching latest APPLIED. A timeout should show disconnected, never success. The controller does not store or publish.
- web-sdk.ts: product-specific mount code must independently enforce auth and a read-only dedicated preview route. Configure exact known Studio origin in source/deployment config. Allow that Studio only through route-specific frame-ancestors; normal routes remain protected. Do not accept a Studio origin from the URL. No cookies/tokens/private records/messages travel over bridge. The bridge uses synchronous atomic binding, not a fake preview. Apps can reject any callback result by returning false, and must roll back partial application before returning false.
- export.ts: strict native token proposal JSON only, not a web iframe or runtime application; native app must install its own local validator/consumer.
- Published V1 formats and Firebase untouched. No capabilities inferred from design suggestion; negotiate only what the real app binds. A V2 app cannot publish automatically.

```ts
import { registerStudioAdapter } from "./web-sdk";
// Call only after actual authenticated read-only screen mounted.
// These local CSS mappings are the app's explicitly supported options.
const nonce = new URLSearchParams(location.search).get("nonce") ?? "";
const root = document.getElementById("actual-app");
if (root) {
  const previous = root.dataset.density;
  const bridge = registerStudioAdapter({
    projectId: "my-app", studioOrigin: "https://studio.anithix.com", nonce,
    capabilities: { density: ["compact", "comfortable"] },
    apply(selection) {
      if (selection.density) root.dataset.density = selection.density;
      else delete root.dataset.density;
      return true;
    },
    reset() { if (previous === undefined) delete root.dataset.density; else root.dataset.density = previous; },
  });
  addEventListener("pagehide", bridge.close, { once: true });
}
```

Test by compiling four TS source files into an isolated temp folder with strict TS, then copying platform.test.mjs and running node --test platform.test.mjs from output directory (ESM compile with package.json type module, extension resolution via bundler or use CommonJS compile). The included fixture tests the bidirectional runtime with synthetic browser messages; real hosted app route, CSP, auth, and browser test are separate required release gates.
