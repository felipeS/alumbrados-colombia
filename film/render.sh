#!/bin/bash
# film/render.sh <music wav> <output mp4> [workers]  — build, draw every frame, add the music. Stop and run again to resume.
set -e; cd "$(dirname "$0")/.."; W=${3:-4}; rm -rf build/page; mkdir -p build; node film/build.cjs build/page
P=(); for ((i = 0; i < W; i++)); do node film/frames.cjs build/page build/frames 1920 1080 30 $i $W & P+=($!); done; for p in "${P[@]}"; do wait $p; done
bash film/encode.sh build/frames "$1" "$2"
