#!/bin/sh
# Renders the 5 four-second shots from the local, non-proprietary portfolio art,
# scored with the first 20 seconds of the original "On the Line" theme.
set -eu

cd "$(dirname "$0")/.."
encoder=${FFMPEG:-ffmpeg}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT HUP INT TERM

render() {
  art=$1
  name=$2
  motion=$3
  "$encoder" -hide_banner -loglevel error -y -i "$art" \
    -vf "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,zoompan=z='$motion':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=96:s=960x540:fps=24,setsar=1,format=yuv420p" \
    -frames:v 96 -c:v libx264 -threads 4 -preset fast -crf 18 "$work/$name.mp4"
  printf "file '%s/%s.mp4'\n" "$work" "$name" >> "$work/shots.txt"
}

render public/media/opening.jpg signal '1.02+0.12*on/95'
render public/media/ebay.jpg incident '1.05+0.09*on/95'
render public/media/cme.jpg market '1.14-0.11*on/95'
render public/media/intel.jpg lab '1.015+0.17*on/95'
render public/media/vit.jpg arcade '1.03+0.16*on/95'

"$encoder" -hide_banner -loglevel error -y -f concat -safe 0 -i "$work/shots.txt" \
  -i public/audio/on-the-line-theme.webm -af 'atrim=0:20,afade=t=in:d=0.2,afade=t=out:st=18.8:d=1.2' \
  -map 0:v -map 1:a -c:v copy -c:a aac -b:a 128k -movflags +faststart -shortest public/reel/showreel.mp4

"$encoder" -hide_banner -loglevel error -y -i public/reel/showreel.mp4 \
  -c:v libaom-av1 -crf 33 -b:v 0 -cpu-used 7 -row-mt 1 -threads 6 \
  -c:a libopus -b:a 80k public/reel/showreel.webm

"$encoder" -hide_banner -loglevel error -y -i public/reel/showreel.mp4 \
  -frames:v 1 -c:v libaom-av1 -cpu-used 6 -still-picture 1 -crf 24 public/reel/poster.avif
