#!/usr/bin/env bash
# Isolated same-service QA only; run under firebase emulators:exec.
set -euo pipefail
[[ "${ANITHIX_NATIVE_INTEGRATION_TEST:-}" == 1 ]]
[[ "${FIRESTORE_EMULATOR_HOST:-}" =~ ^127\.0\.0\.1:[0-9]+$ ]]
test -n "${QA_ATOM_CHECKOUT:-}" && test -d "$QA_ATOM_CHECKOUT"
test "$(git -C "$QA_ATOM_CHECKOUT" rev-parse HEAD)" = 'c24024961ed6f213099fcb2b7a7502ab4e27bdc5'
export ANITHIX_NATIVE_QA_OUTPUT="$RUNNER_TEMP/atom-native-live-snapshots.json"
node --import tsx scripts/native-design-integration-service.mjs --serve >"$RUNNER_TEMP/native-design-integration-service.log" 2>&1 &
service_pid=$!
cleanup() { kill "$service_pid" 2>/dev/null || true; wait "$service_pid" 2>/dev/null || true; cat "$RUNNER_TEMP/native-design-integration-service.log"; }
trap cleanup EXIT
for ((attempt=0; attempt<60; attempt++)); do
  if curl --fail --silent 'http://127.0.0.1:18781/qa/native/status' > "$RUNNER_TEMP/native-qa-status.json"; then break; fi
  kill -0 "$service_pid" 2>/dev/null || { echo 'Isolated service exited'; exit 1; }
  sleep 1
done
node -e 'const x=require(process.argv[1]); if(x.phase!=="default"||x.revision!==1)process.exit(1)' "$RUNNER_TEMP/native-qa-status.json"
(
 cd "$QA_ATOM_CHECKOUT"
 flutter test --no-pub test/native_studio_live_link_test.dart --dart-define=ANITHIX_NATIVE_UI_ENABLED=true --dart-define=ANITHIX_NATIVE_QA_LOOPBACK=true
)
curl --fail --silent 'http://127.0.0.1:18781/qa/native/status' > "$RUNNER_TEMP/native-qa-status.json"
node -e 'const x=require(process.argv[1]); if(x.phase!=="online"||x.revision!==3)process.exit(1)' "$RUNNER_TEMP/native-qa-status.json"
node -e 'const assert=require("node:assert/strict");const x=require(process.argv[1]);assert.deepEqual(x.snapshots.map(v=>v.revision),[1,2,3]);assert.deepEqual(x.snapshots[0].products,x.snapshots[2].products);assert.equal(x.snapshots[1].products.atom.navStyle,"pill");assert.equal(x.appearanceSnapshot.products.atom.tokens.primary,"#3448C5");assert(x.checks.some(s=>s.includes("restored revision 3")));console.log("PASS same-service Flutter engine consumed actual Studio GET and completed all isolated publish/rollback phases")' "$ANITHIX_NATIVE_QA_OUTPUT"
for name in live-01-published-default live-02-alternate live-03-rollback live-04-offline-cache; do
 test -s "$QA_ATOM_CHECKOUT/build/native-live-review/$name.png"
done
git -C "$QA_ATOM_CHECKOUT" diff --exit-code -- lib test android
