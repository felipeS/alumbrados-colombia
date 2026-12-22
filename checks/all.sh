#!/bin/bash
# every check; the page ones run two at a time so that slow machines keep up
cd "$(dirname "$0")/.."; R=0
node checks/rooms.mjs | grep -E "FAIL|nan [1-9]|nanBulb [1-9]" && R=1
for pair in "nav tour" "drag still" "wrap far" "all"; do P=(); for p in $pair; do node checks/page.cjs $p & P+=($!); done; for p in "${P[@]}"; do wait $p || R=1; done; done
[ $R = 0 ] && echo "All checks passed" || echo "Some checks failed"; exit $R
