import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(root, 'lib', 'rename-copy.sh');
const cli = join(root, 'bin', 'mac-screenshot-copy.mjs');

test('renames screenshots to dated names, de-duplicates, leaves other files alone', () => {
  const d = mkdtempSync(join(tmpdir(), 'sc-'));
  try {
    for (const f of ['Screenshot.png', 'Screenshot 2.png', 'Screen Recording 1.mov', 'notes.txt']) writeFileSync(join(d, f), 'x');
    execFileSync('bash', [script, d], { env: { ...process.env, SCREENSHOT_COPY_NO_CLIPBOARD: '1' } });
    const files = readdirSync(d).sort();
    assert.equal(files.filter((f) => /^\d{4}-\d{2}-\d{2}-\d{6}(-\d+)?\.png$/.test(f)).length, 2);
    assert.equal(files.filter((f) => /^\d{4}-\d{2}-\d{2}-\d{6}(-\d+)?\.mov$/.test(f)).length, 1);
    assert.ok(files.includes('notes.txt'));
    assert.ok(!files.some((f) => f.startsWith('Screenshot') || f.startsWith('Screen Recording')));
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('keeps watching: a screenshot that lands after the run starts is still renamed', async () => {
  // launchd fires on macOS's temporary file, before the final "Screenshot ….png" exists, and
  // swallows the next event while the job is throttled; the script must pick up the late file itself.
  const d = mkdtempSync(join(tmpdir(), 'sc-'));
  try {
    const child = spawn('bash', [script, d], { env: { ...process.env, SCREENSHOT_COPY_NO_CLIPBOARD: '1' } });
    const exited = new Promise((r) => child.on('exit', r));
    await new Promise((r) => setTimeout(r, 1000));
    writeFileSync(join(d, 'Screenshot late.png'), 'x');
    const code = await exited;
    assert.equal(code, 0);
    const files = readdirSync(d);
    assert.equal(files.length, 1);
    assert.match(files[0], /^\d{4}-\d{2}-\d{2}-\d{6}\.png$/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('launch agent keeps the instant watcher alive, and the WatchPaths fallback is not throttled for 10 seconds', () => {
  const src = readFileSync(cli, 'utf8');
  assert.match(src, /<key>KeepAlive<\/key><true\/>/);
  assert.match(src, /<key>ThrottleInterval<\/key><integer>1<\/integer>/);
});

test('watcher builds and runs the script as soon as a screenshot lands', async () => {
  const d = mkdtempSync(join(tmpdir(), 'sc-'));
  const bin = join(d, '..', `watch-${process.pid}`);
  try {
    execFileSync('swiftc', ['-O', '-o', bin, join(root, 'lib', 'watch.swift')]);
    const child = spawn(bin, [d, script], { env: { ...process.env, SCREENSHOT_COPY_NO_CLIPBOARD: '1' } });
    await new Promise((r) => setTimeout(r, 3000)); // let the start-up pass finish and go quiet
    writeFileSync(join(d, 'Screenshot w.png'), 'x');
    const t0 = Date.now();
    while (readdirSync(d).includes('Screenshot w.png') && Date.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 100));
    child.kill();
    assert.ok(Date.now() - t0 < 2000, `renamed after ${Date.now() - t0}ms`);
  } finally { rmSync(d, { recursive: true, force: true }); rmSync(bin, { force: true }); }
});

test('installer makes screenshots save as files, or there is nothing to watch', () => {
  assert.match(readFileSync(cli, 'utf8'), /'target', 'file'/);
});

test('rename script refuses without a folder', () => {
  assert.equal(spawnSync('bash', [script]).status, 2);
});

test('cli prints help and refuses unknown commands', () => {
  assert.match(execFileSync('node', [cli, '--help'], { encoding: 'utf8' }), /mac-screenshot-copy install/);
  assert.equal(spawnSync('node', [cli, 'bogus']).status, 2);
});

test('cli refuses a privacy-locked folder before changing anything', () => {
  const r = spawnSync('node', [cli, 'install', '--folder', join(process.env.HOME, 'Desktop'), '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /blocks background scripts/);
});
