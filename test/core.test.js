'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parse, decode, compare, placeholders, formatReport, MAX_BYTES, InputError} = require('../docs/core.js');
const {buildData} = require('../scripts/data.js');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const inspect = (source, target) => compare(parse(JSON.stringify(source)), parse(JSON.stringify(target)));
const invalid = (text, code) =>
  assert.throws(() => parse(text), error => error instanceof InputError && error.code === code);

test('the demo has four distinct problems and the corrected translation passes', () => {
  const en = parse(read('examples/en.json'));
  const zh = parse(read('examples/zh-Hant.json'));
  const report = compare(en, zh);
  assert.deepEqual(report.counts, {missing: 1, extra: 1, placeholder: 1, empty: 1, type: 0});
  assert.equal(report.total, 4);
  assert.equal(report.sourceValues, 5);
  assert.equal(report.targetValues, 5);
  assert.deepEqual(report.issues.map(i => i.path), ['/home/inbox', '/home/settings', '/home/signOut', '/home/profile']);
  assert.equal(report.issues[0].target.line, 4);
  assert.equal(report.issues[2].target, null);
  assert.equal(report.issues[3].source, null);
  assert.equal(compare(en, parse(read('examples/zh-Hant.fixed.json'))).total, 0);
});

test('the English and Traditional Chinese interfaces agree', () => {
  const report = compare(parse(read('locales/en.json')), parse(read('locales/zh-Hant.json')));
  assert.deepEqual(report.issues, []);
  assert.ok(report.sourceValues > 0);
});

test('browser data matches checked-in JSON files', () => {
  assert.equal(read('docs/data.js'), buildData());
});

test('missing and extra subtrees are reported exactly once', () => {
  const r = inspect({a: {x: 'red', y: 'blue'}}, {b: ['紫色', '藍色']});
  assert.deepEqual(r.issues.map(i => [i.kind, i.path]), [['missing', '/a'], ['extra', '/b']]);
});

test('array indices and nested value types are compared', () => {
  const r = inspect({a: ['a', false, 7, null, {}]}, {a: ['字', true, '7', {}, [], []]});
  assert.deepEqual(r.issues.map(i => [i.kind, i.path]), [
    ['type', '/a/2'], ['type', '/a/3'], ['type', '/a/4'], ['extra', '/a/5']
  ]);
  assert.equal(r.issues[0].source.type, 'number');
  assert.equal(r.issues[0].target.type, 'string');
});

test('empty translations outrank placeholder errors and blank source values are allowed', () => {
  const r = inspect({a: 'Hey {who}', b: '', c: '  '}, {a: '\n　 ', b: '', c: ''});
  assert.deepEqual(r.issues.map(i => i.kind), ['empty']);
});

test('the placeholder multiset permits reorder and inner padding', () => {
  const src = '{{ name }} {2} ${user.name} %{label-id} {項目}';
  const tgt = '{項目} %{ label-id } { 2 } {{name}} ${ user.name }';
  assert.deepEqual(placeholders(src), placeholders(tgt));
  assert.equal(inspect({label: src}, {label: tgt}).total, 0);
});

test('placeholder case, spelling, delimiters and repeated occurrences matter', () => {
  for (const target of ['{NAME}', '{nom}', '{{name}}', '${name}', '%{name}', '{name} {name}', 'name']) {
    const r = inspect({a: '{name}'}, {a: target});
    assert.equal(r.counts.placeholder, 1);
    assert.deepEqual(r.issues[0].expected, ['{name}']);
  }
});

test('all object keys remain distinct, even path separators or reserved JS names', () => {
  const a = parse('{"a.b":1,"a":{"b":2},"a/b":3,"a~b":4,"":5,"__proto__":6,"constructor":7}');
  const b = parse('{"a":{"b":1}}');
  assert.deepEqual(compare(a,b).issues.map(i => i.path), ['/a.b', '/a~1b', '/a~0b', '/', '/__proto__', '/constructor']);
  assert.equal(a.index.get('/a/b').type, 'number');
});

test('BOM, CRLF, escaped JSON text and source positions are preserved', () => {
  const text = '\ufeff{\r\n  "key": "a\\nb",\r  "n": 12345678901234567890\n}';
  const data = parse(text);
  const item = data.index.get('/n');
  assert.equal(item.line, 3);
  assert.equal(item.column, 3);
  assert.equal(text.slice(item.start, item.end), '12345678901234567890');
  assert.equal(data.index.get('/key').value, 'a\nb');
  assert.equal(decode(new TextEncoder().encode(text)), text);
});

test('duplicate keys are diagnosed after escape decoding in their own object', () => {
  assert.throws(() => parse('{\n "a":0,\n "\\u0061":1}'), {code: 'duplicate', line: 3, column: 2});
  invalid('{"z":{"n":1,"n":2}}', 'duplicate');
  assert.equal(parse('{"z":{"n":1},"y":{"n":2}}').leaves, 2);
});

test('only strict JSON objects are accepted', () => {
  for (const bad of ['{foo:"x"}', '{"a":01}', '{"a":"\n"}', '{"a":}', '{"a":[1,]}',
    '{"a":"\\uFF0"}', '{"a":1,}', '{"a":+2}', '{"a":"\\q"}', '{}{}', '{} //', '{])', '{"x":NaN}', '{"a":truee}']) {
    invalid(bad, 'syntax');
  }
  for (const bad of ['[]', 'null', 'false', '"{}"', '0.2']) invalid(bad, 'root');
  invalid(' \n  ', 'blank');
  assert.equal(parse('{}').leaves, 0);
});

test('depth, entry, path, byte and UTF-8 limits fail with specific diagnostics', () => {
  invalid('{"a":' + '['.repeat(64) + '1' + ']'.repeat(64) + '}', 'depth');
  invalid('{"a":[' + '0,'.repeat(50000) + '0]}', 'nodes');
  invalid('{"' + 'k'.repeat(4096) + '":0}', 'path');
  invalid('{"a":"' + '字'.repeat(Math.ceil(MAX_BYTES / 3)) + '"}', 'size');
  assert.throws(() => decode(Uint8Array.of(0xc3, 0x28)), {code: 'utf8'});
  assert.throws(() => decode(new Uint8Array(MAX_BYTES + 1)), {code: 'size'});
});

test('reports omit translations and protect multiline keys in human-readable output', () => {
  const r = inspect({'a\nb': 'secret text {count}', 'unusual~key': 9}, {'a\nb': 'private {total}', 'unusual~key': null});
  for (const format of ['json', 'text', 'markdown']) {
    const output = formatReport(r, format);
    assert.ok(!output.includes('secret') && !output.includes('private'));
    assert.ok(output.includes('count'));
    assert.ok(output.includes('total'));
    assert.ok(output.includes('a\\nb'));
  }
  assert.deepEqual(JSON.parse(formatReport(r, 'json')), r);
  assert.ok(formatReport(r,'markdown').includes('number → null'));
});

test('reports handle embedded backticks in Markdown paths', () => {
  const tick = String.fromCharCode(96);
  const r = inspect({['x' + tick + 'z']: 0}, {});
  assert.ok(formatReport(r, 'markdown').includes('x\\u0060z'));
});
