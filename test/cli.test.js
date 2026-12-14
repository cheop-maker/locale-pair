'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {mkdtempSync, writeFileSync, rmSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {resolve, join} = require('node:path');

const root = resolve(__dirname, '..');
const source = 'examples/en.json';
const translation = 'examples/zh-Hant.json';
function cli(...args) {
  const child = spawnSync(process.execPath, ['bin/locale-pair.js', ...args], {
    cwd: root, encoding: 'utf8', timeout: 10000
  });
  if (child.error) throw child.error;
  return child;
}

test('clean comparisons exit 0 with a machine-readable empty report', () => {
  const run = cli('--format', 'json', source, 'examples/zh-Hant.fixed.json');
  assert.equal(run.status, 0);
  assert.equal(run.stderr, '');
  assert.deepEqual(JSON.parse(run.stdout).issues, []);
});

test('comparison issues exit 1 and remain machine-readable', () => {
  const run = cli(source, translation, '--format', 'json');
  assert.equal(run.status, 1);
  assert.equal(run.stderr, '');
  const report = JSON.parse(run.stdout);
  assert.equal(report.total, 4);
  assert.equal(report.counts.placeholder, 1);
});

test('plain text and Markdown use paths and line numbers', () => {
  const run = cli(source, translation);
  assert.equal(run.status, 1);
  assert.match(run.stdout, /home\/settings.*target L5/);
  const md = cli('--format', 'markdown', '--', source, translation);
  assert.equal(md.status, 1);
  assert.match(md.stdout, /^### LocalePair · 4 issues/);
  assert.match(md.stdout, /- missing .*home\/signOut/);
});

test('bad command lines and inaccessible files exit 2 with diagnostics on stderr', () => {
  for (const args of [[], ['--format', 'xml', source, translation], ['--unknown'],
    ['no-such-file.json', translation], [source, 'examples'], [source, translation, source]]) {
    const run = cli(...args);
    assert.equal(run.status, 2);
    assert.equal(run.stdout, '');
    assert.ok(run.stderr.length > 0);
  }
});

test('invalid JSON is distinguished from a translation issue', t => {
  const dir = mkdtempSync(join(tmpdir(), 'locale-pair-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const file = join(dir, 'file with spaces.json');
  writeFileSync(file, '{\n "x":1,\n "x":2}');
  const run = cli('--format', 'json', source, file);
  assert.equal(run.status, 2);
  assert.equal(run.stdout, '');
  assert.match(run.stderr, /:3:2 Duplicate object key/);
});

test('help is usable without input files', () => {
  const run = cli('--help');
  assert.equal(run.status, 0);
  assert.match(run.stdout, /SOURCE\.json TARGET\.json/);
});
