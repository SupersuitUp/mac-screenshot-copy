# Changelog

## 0.1.1 (2026-11-28)

- Fix: screenshots were often not copied in time, or at all. launchd's folder watch took 5 to 50 seconds to notice a new file, fired on macOS's temporary file before the real one existed, and dropped events while throttled, so pasting right after a screenshot pasted the old clipboard. A small always-on watcher (built with Swift, like the toast) now gets told by the kernel the moment the folder changes, and the script keeps looking until the folder has been quiet for 2 seconds. Measured on macOS 26: on the clipboard in about 0.5 seconds, first shot and back-to-back alike. Without Xcode command line tools it falls back to launchd's watch with a 1-second throttle. (#1)
- Fix: install sets screenshots to save as files. With the clipboard-only target nothing was ever written, so nothing happened. (#1)

## 0.1.0 (2026-11-28)

- First release. `mac-screenshot-copy install` makes every macOS screenshot save to ~/Screenshots with a dated name (YYYY-MM-DD-HHMMSS.png), copy itself to the clipboard, and show a short "Copied to clipboard" toast that also shows in Do Not Disturb. `uninstall` puts the macOS defaults back, and `status` reports what is set.
