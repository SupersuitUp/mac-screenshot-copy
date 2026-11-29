# mac-screenshot-copy

macOS screenshots that name themselves by date and copy themselves to your clipboard.

After you install it, every screenshot (Cmd+Shift+3, Cmd+Shift+4, Cmd+Shift+5):

- [x] gets a dated name, like `2026-11-28-143005.png`
- [x] is copied to the clipboard, so you can paste it right away
- [x] shows a small "Copied to clipboard" toast with a preview for 2 seconds, even in Do Not Disturb
- [x] is still saved as a file

macOS cannot do this by itself. It saves a screenshot to a file or copies it to the clipboard, never both, and it does not let you pick the name format.

## Install

Needs macOS and Node 18 or later.

```bash
npx @supersuit/mac-screenshot-copy install
```

The toast and the folder watcher are built on your Mac with Swift. If you do not have Xcode command line tools, the install still works without the toast, falls back to a slower folder watch, and tells you how to add them (`xcode-select --install`).

## What install changes

- Screenshots save to `~/Screenshots`. The Desktop, Documents and Downloads folders are blocked for background scripts by macOS privacy rules, so the tool refuses them. Pick another folder with `--folder <dir>`.
- The floating thumbnail is turned off, because it holds each file back about 5 seconds. Keep it with `--keep-thumbnail`.
- A login item named `co.supersuit.mac-screenshot-copy` watches the folder. macOS may show a one-time "can run in the background" notice for it.

Files are renamed from the time they were created. Two in the same second get `-2`, `-3`. Screen recordings get dated names too, but only images go to the clipboard.

## Commands

```bash
npx @supersuit/mac-screenshot-copy status
```

```bash
npx @supersuit/mac-screenshot-copy uninstall
```

`uninstall` removes the login item and puts the macOS screenshot settings back. Files already renamed stay as they are. Every command takes `--json`. Errors go to `~/Library/Logs/mac-screenshot-copy.log`.

## License

MIT
