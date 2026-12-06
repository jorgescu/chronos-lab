#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .ci-output
case "${1:-core}" in
  core)
    npm ci --no-audit --no-fund
    while IFS= read -r -d '' src; do node --check "$src"; done < <(git ls-files -z '*.js' '*.mjs' '*.cjs' ':!dist/**' ':!**/runtime.js')
    npm run typecheck
    npm test
    npx --no-install tsc --strict --noEmit --target es2022 --lib es2022,dom inspectable-ui/lib/index.d.ts
    node --test inspectable-ui/tests/*.test.mjs
    npm run build
    ;;
  integration)
    if [[ -z "${BROWSER_EXECUTABLE:-}" ]]; then npx --no-install playwright install --with-deps chromium; fi
    npx --no-install playwright test
    npm run test:design
    ;;
  *) echo "Unknown verification lane" >&2; exit 64 ;;
esac
