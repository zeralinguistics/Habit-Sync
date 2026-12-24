#!/bin/bash
# every check, in parallel. Usage: PLAYWRIGHT_PATH=... CHROME=... prototype/test/all.sh [outDir]
cd "$(dirname "$0")/.." || exit 1
out=${1:-/tmp/hs-tests/}; mkdir -p "$out"; bad=0
for t in insight predict mood sound brand calories world mobility coach verdict move foodlink next loop battery sleep chance remind loopplus css static hunter; do
  [ -f test/$t.js ] || continue
  if node test/$t.js > "$out/$t.log" 2>&1; then echo "ok    $t: $(tail -1 "$out/$t.log")"; else echo "FAIL  $t"; grep -a FAIL "$out/$t.log" | head -20; tail -3 "$out/$t.log"; bad=1; fi
done
[ -n "$QUICK" ] && exit $bad
pids=(); names=()
for n in 1 2 3 4; do mkdir -p "$out/e$n"; E2E_PART=$n/4 node test/e2e.js "$out/e$n/" > "$out/e2e$n.log" 2>&1 & pids+=($!); names+=("e2e$n"); done
for i in "${!pids[@]}"; do if wait "${pids[$i]}"; then echo "ok    ${names[$i]}: $(tail -1 "$out/${names[$i]}.log")"; else echo "FAIL  ${names[$i]}: $(tail -1 "$out/${names[$i]}.log")"; grep -a '^FAIL\|Error' "$out/${names[$i]}.log" | head -40; bad=1; fi; done
pids=(); names=()
for t in pwa stress alive; do [ -f test/$t.js ] || continue; node test/$t.js "$out/" > "$out/$t.log" 2>&1 & pids+=($!); names+=($t); done
for i in "${!pids[@]}"; do if wait "${pids[$i]}"; then echo "ok    ${names[$i]}: $(tail -1 "$out/${names[$i]}.log")"; else echo "FAIL  ${names[$i]}"; grep -a FAIL "$out/${names[$i]}.log" | head -20; tail -3 "$out/${names[$i]}.log"; bad=1; fi; done
exit $bad
