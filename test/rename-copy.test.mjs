import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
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
