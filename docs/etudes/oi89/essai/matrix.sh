#!/bin/bash
export PATH=$HOME/.cargo/bin:$HOME/.local/bin:$PATH
cd ~/.cache/tmp/oi89-essai/work
: > ../matrix.log
for m in u2netp modnet modnet16 slimsam isnet; do
 for th in 1 4; do
  for sz in 1155x866 2000x1500 4000x3000; do
   P=6
   if [ $m = isnet ] && [ $th = 1 ]; then P=3; fi
   if [ $m = slimsam ] && [ $th = 1 ]; then P=4; fi
   PASSES=$P /usr/bin/time -v node bench.mjs $m $sz $th > ../run.out 2> ../run.err
   rss=$(grep 'Maximum resident' ../run.err | awk '{print $NF}')
   echo "$(grep RESULT ../run.out | sed 's/RESULT //') MAXRSS_KB=$rss PASSES=$P" >> ../matrix.log
  done
 done
done
echo DONE >> ../matrix.log
