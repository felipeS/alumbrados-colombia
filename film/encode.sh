#!/bin/bash
# encode.sh <frames folder> <music wav> <output mp4> [first frame] [number of frames]
S=${4:-0}; N=${5:+-frames:v $5}
ffmpeg -y -loglevel error -framerate 30 -start_number $S -i "$1/%05d.jpg" -i "$2" -map 0:v -map 1:a $N \
 -vf "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos,format=yuv420p" \
 -c:v libx264 -preset medium -crf ${CRF:-23} -maxrate 16M -bufsize 32M -g 60 -profile:v high -x264-params "aq-mode=3:deblock=-1,-1:psy-rd=0.9,0.05" -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
 -c:a aac -b:a 256k -movflags +faststart -shortest "$3"
