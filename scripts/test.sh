#!/usr/bin/env bash
# Runs every Gno test. Copies the packages into the Gno examples tree first,
# because `gno test` on Windows cannot resolve workspace packages yet.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GNOSRC="${GNOSRC:-$HOME/tools/gno-src}"
export PATH="$HOME/tools/go/bin:$HOME/tools/bin:$PATH" GNOROOT="$GNOSRC"
ADDR=g1m7yapmpyz7qe6yvwpxjks4nfuhu7fx52s82787
EX="$GNOSRC/examples/gno.land"
lintall() { cd "$GNOSRC/examples"; gno lint "./gno.land/p/$ADDR/renderkit/v0" "./gno.land/r/$ADDR/apprentice/v0"; }
sync() { rm -rf "$2"; mkdir -p "$2"; cp "$1"/*.gno "$1"/gnomod.toml "$2"/; }
sync "$ROOT/p/renderkit"  "$EX/p/$ADDR/renderkit/v0"
sync "$ROOT/r/apprentice" "$EX/r/$ADDR/apprentice/v0"

lintall
gno test "$@" "./gno.land/p/$ADDR/renderkit/v0" "./gno.land/r/$ADDR/apprentice/v0"
