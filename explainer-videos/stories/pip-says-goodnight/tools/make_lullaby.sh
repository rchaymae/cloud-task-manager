#!/bin/bash
# Blends the generated lullaby pieces into one long track that slowly gets quieter.
# Usage: bash tools/make_lullaby.sh <seconds> piece1.wav piece2.wav piece3.wav ...
# Output: assets/bgm/lullaby.mp3
set -e
TOTAL=$1; shift
PIECES=("$@")
XF=4   # seconds of crossfade between pieces
inputs=(); filter=""; n=0; len=0
while (( $(echo "$len < $TOTAL + 8" | bc) )); do
  f=${PIECES[$((n % ${#PIECES[@]}))]}
  inputs+=(-i "$f")
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  if (( n == 0 )); then len=$d; else len=$(echo "$len + $d - $XF" | bc); fi
  n=$((n + 1))
done
prev="[0:a]"
for ((i = 1; i < n; i++)); do
  filter+="${prev}[$i:a]acrossfade=d=$XF:c1=tri:c2=tri[x$i];"; prev="[x$i]"
done
FADE_OUT_START=$(echo "$TOTAL - 25" | bc)
filter+="${prev}loudnorm=I=-20:TP=-2,volume='1-0.5*t/$TOTAL':eval=frame,afade=t=in:d=6,afade=t=out:st=$FADE_OUT_START:d=25,atrim=0:$TOTAL[out]"
ffmpeg -v error -y "${inputs[@]}" -filter_complex "$filter" -map "[out]" -ac 1 -ar 44100 -b:a 128k assets/bgm/lullaby.mp3
echo "lullaby: $n pieces → assets/bgm/lullaby.mp3 ($(ffprobe -v error -show_entries format=duration -of csv=p=0 assets/bgm/lullaby.mp3)s)"
