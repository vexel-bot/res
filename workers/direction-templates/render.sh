#!/bin/sh
set -eu
export HOME=/work TMPDIR=/tmp CHROMIUM_PATH=/usr/bin/chromium
export FFMPEG_PATH=/usr/bin/ffmpeg FFPROBE_PATH=/usr/bin/ffprobe DISABLE_TELEMETRY=true
cd /work
ln -s /opt/templates/node_modules node_modules
cp /opt/templates/project.ts /opt/templates/brand-card.ts /opt/templates/render.mjs ./
timeout 90 node render.mjs /source/template.json >&2
cat scene.mp4
