#!/bin/bash
# checks/ways.sh "<cities 0-11>"  — the closest the camera comes to anything, for each route
cd "$(dirname "$0")"
for i in $1; do echo "== $i"; node way.mjs $i | awk '{f=$1; for(k=1;k<=NF;k++){ if($k=="plane")np=$(k+1); if($k=="gap"&&$(k-1)=="city")cg=$(k+1); if($k=="gap"&&$(k-1)=="room")rg=$(k+1); if($k=="turn")t=$(k+1); if($k=="speed")s=$(k+1)} at=t<0?-t:t; if(at>mt){mt=at;ft=f} if(s>ms){ms=s;fs=f} if(cg<2.2*np||cg<.05) print "  CITY CLOSE",$0; if(rg<2.2*np && f>.6) print "  ROOM CLOSE",$0; if(cg<mc||mc==""){mc=cg;fc=f}; if(f>.6&&(rg<mr||mr=="")){mr=rg;fr=f}} END{print "  min city gap",mc,"@"fc," min room gap",mr,"@"fr," max turn",mt,"@"ft," max speed",ms,"@"fs}'; done
