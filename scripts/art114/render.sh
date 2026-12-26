#!/usr/bin/env bash
set -euo pipefail
mkdir -p art114-media
g++ -std=c++17 -O3 scripts/art114/paint.cpp -o /tmp/art114 $(pkg-config --cflags --libs cairo)
names=(mina courtyard lantern harbor palms terraces peaks forest aurora garden village coast)
for ((i=0; i<12; i++)); do
  [[ -z ${1:-} || $((i%4)) == "$1" ]] || continue
  s=art114-media/${names[$i]}
  /tmp/art114 "$i" | ffmpeg -loglevel error -y -f rawvideo -pixel_format bgra -video_size 720x1280 -framerate 24 -i pipe: -an -c:v libx264 -threads 3 -preset medium -pix_fmt yuv420p -crf 21 -g 240 -movflags +faststart "$s.mp4"
  ffmpeg -loglevel error -y -i "$s.mp4" -frames:v 1 -q:v 2 "$s.jpg"
  test "$(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 "$s.mp4")" = 240
  ffmpeg -v error -xerror -i "$s.mp4" -f null -
  ls -lh "$s".*
done
