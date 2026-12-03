#!/bin/sh
set -eu
runtime="$1"
export SCENE_WIDTH="$2" SCENE_HEIGHT="$3" SCENE_FRAMES="$4"
shift 4
export HOME=/work TMPDIR=/tmp SCENE_FPS=30 SCENE_OUTPUT=/work/frames
cd /work
mkdir frames
case "$runtime" in
  python)
    cp /source/scene scene.py
    timeout 80 python3 -I scene.py >/dev/null
    ;;
  node)
    cp /opt/clicko/package.json /opt/clicko/package-lock.json ./
    npm ci --offline --ignore-scripts --no-audit --no-fund --cache /opt/clicko/cache --logs-max=0 >&2
    for package in three gsap; do
      case " $* " in
        *" $package "*) ;;
        *) rm -r "node_modules/$package" ;;
      esac
    done
    cp /source/scene scene.mjs
    timeout 80 node scene.mjs >/dev/null
    ;;
  *) exit 1 ;;
esac
ffmpeg -nostdin -v error -protocol_whitelist file,pipe -framerate 30 -start_number 0 -i 'frames/%06d.png' \
  -an -frames:v "$SCENE_FRAMES" -vf "scale=${SCENE_WIDTH}:${SCENE_HEIGHT},setsar=1" \
  -threads 2 -c:v libx264 -pix_fmt yuv420p -movflags +faststart /work/scene.mp4
cat /work/scene.mp4
