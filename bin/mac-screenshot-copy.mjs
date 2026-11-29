#!/usr/bin/env node
// mac-screenshot-copy: dated screenshot names, auto-copy to the clipboard, and a toast. macOS only.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const LABEL = 'co.supersuit.mac-screenshot-copy';
const PKG = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOME = homedir();
const SUPPORT = join(HOME, 'Library', 'Application Support', 'mac-screenshot-copy');
const PLIST = join(HOME, 'Library', 'LaunchAgents', `${LABEL}.plist`);
const LOG = join(HOME, 'Library', 'Logs', 'mac-screenshot-copy.log');

const HELP = `mac-screenshot-copy: dated screenshot names, auto-copy to clipboard, and a toast (macOS)

Usage:
  mac-screenshot-copy install [--folder <dir>] [--no-toast] [--keep-thumbnail]
  mac-screenshot-copy uninstall
  mac-screenshot-copy status
Options:
  --folder <dir>     where screenshots are saved (default ~/Screenshots)
  --no-toast         skip the "Copied to clipboard" toast (it needs Xcode command line tools)
  --keep-thumbnail   keep macOS's floating thumbnail (it delays each copy by about 5 seconds)
  --json             print the result as JSON
  -h, --help         show this help

After install, every screenshot (Cmd+Shift+3/4/5) is renamed to YYYY-MM-DD-HHMMSS.png,
copied to the clipboard, and confirmed with a toast that shows even in Do Not Disturb.`;

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const json = flag('--json');
const out = (obj, text) => { console.log(json ? JSON.stringify(obj, null, 2) : text); };
const fail = (msg, code = 1) => { if (json) console.log(JSON.stringify({ ok: false, error: msg })); else console.error(`mac-screenshot-copy: ${msg}`); process.exit(code); };
const sh = (cmd, a) => spawnSync(cmd, a, { encoding: 'utf8' });
const uid = () => execFileSync('id', ['-u'], { encoding: 'utf8' }).trim();
const defaults = (...a) => sh('defaults', a);

const cmd = args.find((a) => !a.startsWith('-') && a !== opt('--folder'));
if (!cmd || flag('-h') || flag('--help')) { console.log(HELP); process.exit(cmd || flag('-h') || flag('--help') ? 0 : 2); }
if (platform() !== 'darwin') fail('this tool works on macOS only', 3);

// With the watcher binary, launchd just keeps it alive (instant, nothing missed). Without Xcode
// command line tools there is no binary, so fall back to launchd's WatchPaths (slower, can lag).
function plist(script, folder, toast, watcher) {
  const x = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const argv = (watcher ? [watcher, folder, script] : ['/bin/bash', script, folder]).concat(toast ? [toast] : [])
    .map((s) => `<string>${x(s)}</string>`).join('');
  const trigger = watcher
    ? '<key>RunAtLoad</key><true/>\n  <key>KeepAlive</key><true/>'
    : `<key>WatchPaths</key><array><string>${x(folder)}</string></array>\n  <key>ThrottleInterval</key><integer>1</integer>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array>${argv}</array>
  ${trigger}
  <key>StandardErrorPath</key><string>${x(LOG)}</string>
</dict></plist>
`;
}

if (cmd === 'install') {
  const folder = resolve(opt('--folder') || join(HOME, 'Screenshots'));
  for (const p of ['Desktop', 'Documents', 'Downloads']) {
    if (folder === join(HOME, p)) fail(`macOS blocks background scripts from ~/${p}; pick another folder, like ~/Screenshots`);
  }
  mkdirSync(folder, { recursive: true }); mkdirSync(SUPPORT, { recursive: true }); mkdirSync(dirname(PLIST), { recursive: true });
  const script = join(SUPPORT, 'rename-copy.sh');
  copyFileSync(join(PKG, 'lib', 'rename-copy.sh'), script); chmodSync(script, 0o755);
  let toast = null, toastNote = 'toast off (--no-toast)';
  if (!flag('--no-toast')) {
    const bin = join(SUPPORT, 'toast');
    const r = sh('swiftc', ['-O', '-o', bin, join(PKG, 'lib', 'toast.swift')]);
    if (r.status === 0) { toast = bin; toastNote = 'toast on'; }
    else toastNote = 'toast off: could not build it (install Xcode command line tools with `xcode-select --install`, then run install again)';
  }
  const watcherBin = join(SUPPORT, 'watch');
  const w = sh('swiftc', ['-O', '-o', watcherBin, join(PKG, 'lib', 'watch.swift')]);
  const watcher = w.status === 0 ? watcherBin : null;
  defaults('write', 'com.apple.screencapture', 'location', folder);
  // A clipboard-only target never writes a file, so there would be nothing to watch.
  defaults('write', 'com.apple.screencapture', 'target', 'file');
  if (!flag('--keep-thumbnail')) defaults('write', 'com.apple.screencapture', 'show-thumbnail', '-bool', 'false');
  writeFileSync(PLIST, plist(script, folder, toast, watcher));
  sh('launchctl', ['bootout', `gui/${uid()}/${LABEL}`]);
  const b = sh('launchctl', ['bootstrap', `gui/${uid()}`, PLIST]);
  if (b.status !== 0) fail(`launchctl could not load the watcher: ${b.stderr.trim()}`);
  sh('killall', ['SystemUIServer']);
  out({ ok: true, folder, toast: !!toast, watcher: !!watcher, log: LOG },
    `Installed. Screenshots now save to ${folder}, get dated names, and copy to your clipboard (${toastNote}${watcher ? '' : '; instant watcher off, so copies can lag: install Xcode command line tools and run install again'}).\nUndo with: mac-screenshot-copy uninstall`);
} else if (cmd === 'uninstall') {
  sh('launchctl', ['bootout', `gui/${uid()}/${LABEL}`]);
  rmSync(PLIST, { force: true }); rmSync(SUPPORT, { recursive: true, force: true });
  defaults('delete', 'com.apple.screencapture', 'location');
  defaults('delete', 'com.apple.screencapture', 'show-thumbnail');
  sh('killall', ['SystemUIServer']);
  out({ ok: true }, 'Uninstalled. Screenshots save to the Desktop again with macOS default names. Files already renamed stay as they are.');
} else if (cmd === 'status') {
  const loaded = sh('launchctl', ['print', `gui/${uid()}/${LABEL}`]).status === 0;
  const folder = defaults('read', 'com.apple.screencapture', 'location').stdout.trim() || join(HOME, 'Desktop');
  const toast = existsSync(join(SUPPORT, 'toast'));
  out({ ok: true, installed: loaded, folder, toast, log: LOG },
    loaded ? `Installed. Folder: ${folder}. Toast: ${toast ? 'on' : 'off'}. Errors log: ${LOG}` : 'Not installed. Run: mac-screenshot-copy install');
} else {
  fail(`unknown command "${cmd}"; see mac-screenshot-copy --help`, 2);
}
