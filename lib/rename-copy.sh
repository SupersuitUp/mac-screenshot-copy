#!/bin/bash
# Rename new macOS screenshots to YYYY-MM-DD-HHMMSS.<ext>, copy the newest PNG to the clipboard,
# and show a toast. launchd runs this whenever the screenshot folder changes.
# Usage: rename-copy.sh <dir> [toast-binary]   (SCREENSHOT_COPY_NO_CLIPBOARD=1 skips copy and toast)
DIR="$1"; TOAST="$2"
[ -n "$DIR" ] || { echo "usage: rename-copy.sh <dir> [toast-binary]" >&2; exit 2; }
[ -z "$SCREENSHOT_COPY_NO_CLIPBOARD" ] && sleep 1   # let macOS finish writing the file
shopt -s nullglob
newest=""
for f in "$DIR"/Screenshot*.png "$DIR"/"Screen Recording"*.mov; do
  ext="${f##*.}"
  base="$(date -r "$(stat -f %B "$f")" +%Y-%m-%d-%H%M%S)"
  dest="$DIR/$base.$ext"; n=2
  while [ -e "$dest" ]; do dest="$DIR/$base-$n.$ext"; n=$((n+1)); done
  mv "$f" "$dest"
  [ "$ext" = png ] && newest="$dest"
done
if [ -n "$newest" ] && [ -z "$SCREENSHOT_COPY_NO_CLIPBOARD" ]; then
  osascript -e "set the clipboard to (read (POSIX file \"$newest\") as «class PNGf»)" \
    && [ -x "$TOAST" ] && "$TOAST" "$newest" >/dev/null 2>&1
fi
exit 0
