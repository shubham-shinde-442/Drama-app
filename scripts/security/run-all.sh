#!/bin/sh
# npm-free local security gate. Usage: scripts/security/run-all.sh [--release]
# Runs: bundle check, placeholder check, secret scan, web node tests, native tsc + jest. Exit non-zero on any failure.
cd "$(dirname "$0")/../.." || exit 2
rc=0
echo "== check-bundle"; node scripts/security/check-bundle.mjs "$@" || rc=1
echo "== check-placeholders"; node scripts/security/check-placeholders.mjs "$@" || rc=1
echo "== scan-secrets"; node scripts/security/scan-secrets.mjs || rc=1
echo "== node tests"
out=$(node --test app/tests/*.test.mjs 2>&1) || rc=1
echo "$out" | grep -E "^ℹ (tests|pass|fail)|^✖"
echo "== native typecheck"; (cd native && node_modules/.bin/tsc --noEmit) || rc=1
echo "== native tests"
nout=$(cd native && node_modules/.bin/jest --ci 2>&1) || rc=1
echo "$nout" | grep -E "^(Tests|Test Suites):|✕"
[ $rc -eq 0 ] && echo "ALL OK" || echo "FAILED"
exit $rc
