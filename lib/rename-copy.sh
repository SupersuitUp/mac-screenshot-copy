#!/bin/bash
# Rename new macOS screenshots to YYYY-MM-DD-HHMMSS.<ext>, copy the newest PNG to the clipboard,
# and show a toast. launchd runs this whenever the screenshot folder changes.
# Usage: rename-copy.sh <dir> [toast-binary]   (SCREENSHOT_COPY_NO_CLIPBOARD=1 skips copy and toast)
#
# launchd often fires on macOS's temporary file, before the final "Screenshot ….png" exists, and it
# will not start this job again while it runs or is throttled. So instead of one pass after a blind
# sleep, keep watching until the folder has been quiet for QUIET seconds, handling each file the
# moment it appears.
DIR="$1"; TOAST="$2"
[ -n "$DIR" ] || { echo "usage: rename-copy.sh <dir> [toast-binary]" >&2; exit 2; }
QUIET_TICKS="${SCREENSHOT_COPY_QUIET_TICKS:-10}"   # 0.2s ticks with nothing new before exiting (2s)
MAX_TICKS=300                                      # never run longer than about a minute
shopt -s nullglob
quiet=0; ticks=0
while [ "$quiet" -lt "$QUIET_TICKS" ] && [ "$ticks" -lt "$MAX_TICKS" ]; do
  newest=""; found=0
  for f in "$DIR"/Screenshot*.png "$DIR"/"Screen Recording"*.mov; do
    ext="${f##*.}"
    base="$(date -r "$(stat -f %B "$f")" +%Y-%m-%d-%H%M%S)"
    dest="$DIR/$base.$ext"; n=2
    while [ -e "$dest" ]; do dest="$DIR/$base-$n.$ext"; n=$((n+1)); done
    mv "$f" "$dest" && found=1
    [ "$ext" = png ] && newest="$dest"
  done
  if [ -n "$newest" ] && [ -z "$SCREENSHOT_COPY_NO_CLIPBOARD" ]; then
    osascript -e "set the clipboard to (read (POSIX file \"$newest\") as «class PNGf»)" \
      && [ -x "$TOAST" ] && { "$TOAST" "$newest" >/dev/null 2>&1 & }
  fi
  if [ "$found" = 1 ]; then quiet=0; else quiet=$((quiet+1)); fi
  ticks=$((ticks+1))
  sleep 0.2
done
wait
exit 0
