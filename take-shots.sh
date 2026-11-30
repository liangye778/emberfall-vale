#!/bin/bash
# Take Emberfall Vale's four screenshots with headless Chrome.
# Serves game/ on :8901, screenshots each ?shot= scene at 1280x720,
# converts to JPEG (<=256 KiB, long side 1280, short side >= 480).
set -e
REPO=~/workspace/makefun/survival-game-01
CHROME=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome
cd "$REPO"
node serve.ts --port 8901 > /tmp/emberfall-serve.log 2>&1 &
SERVE_PID=$!
trap 'kill $SERVE_PID 2>/dev/null || true' EXIT
sleep 1
for spec in "1-start.jpg:?shot=start&seed=7" "2-gather.jpg:?shot=gather&seed=7" "3-build.jpg:?shot=build&seed=7" "4-night.jpg:?shot=night&seed=7"; do
  name="${spec%%:*}"
  query="${spec#*:}"
  "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,720 --virtual-time-budget=8000 \
    --screenshot="/tmp/emberfall-$name.png" \
    "http://127.0.0.1:8901/index.html$query" > /dev/null 2>&1
  python3 - "$name" <<'EOF'
import sys
from PIL import Image
name = sys.argv[1]
img = Image.open(f"/tmp/emberfall-{name}.png").convert("RGB")
img.save(f"/home/hatch/workspace/makefun/survival-game-01/screenshots/{name}", quality=82)
print(name, img.size)
EOF
done
ls -la screenshots/
python3 -c "
import os
for f in sorted(os.listdir('screenshots')):
    print(f, os.path.getsize('screenshots/'+f), 'bytes')
"
