/* This file runs unchanged in the browser and the Node.js CLI. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LocalePair = api;
})(globalThis, function () {
  'use strict';

  const MAX_BYTES = 2 * 1024 * 1024;
  const MAX_NODES = 50000;
  const MAX_DEPTH = 64;
  const MAX_PATH_CHARS = 4096;
  const CATEGORIES = Object.freeze(['missing', 'extra', 'placeholder', 'empty', 'type']);

  const messages = {
    size: 'Input exceeds 2 MiB.',
    utf8: 'Input must be valid UTF-8.',
    depth: 'Nesting exceeds 64 levels.',
    nodes: 'Input exceeds 50,000 JSON values.',
    path: 'Key path exceeds 4,096 characters.',
    duplicate: 'Duplicate object key.',
    root: 'Expected a JSON object at the top level.',
    syntax: 'Invalid JSON.',
    blank: 'Enter a JSON object.'
  };

  class InputError extends Error {
    constructor(code, line = 1, column = 1, offset = 0) {
      super(messages[code]);
      this.name = 'InputError';
      Object.assign(this, {code, line, column, offset});
    }
  }

  function decode(bytes) {
    if (bytes.byteLength > MAX_BYTES) throw new InputError('size');
    try { return new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(bytes); }
    catch { throw new InputError('utf8'); }
  }

  function escapeKey(key) {
    return key.replaceAll('~', '~0').replaceAll('/', '~1');
  }

  // Retain source locations, duplicate keys and exact numeric text. JSON.parse
  // alone would silently replace duplicate keys and round very large integers.
  function parse(text) {
    if (text.length > MAX_BYTES || new TextEncoder().encode(text).length > MAX_BYTES) {
      throw new InputError('size');
    }
    let pos = text.charCodeAt(0) === 0xfeff ? 1 : 0;
    let line = 1, lineStart = pos, nodes = 0, leaves = 0;
    const index = new Map();
    const literal = /true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    const quoted = /"(?:[^"\\\x00-\x1f]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y;
    const here = () => ({line, column: pos - lineStart + 1, offset: pos});
    function fail(code = 'syntax', at = here()) {
      throw new InputError(code, at.line, at.column, at.offset);
    }
    function skip() {
      while (pos < text.length) {
        const char = text[pos];
        if (char === '\n' || char === '\r') {
          if (char === '\r' && text[pos + 1] === '\n') pos++;
          line++;
          lineStart = ++pos;
        } else if (char === ' ' || char === '\t') pos++;
        else break;
      }
    }
    function read(pattern) {
      pattern.lastIndex = pos;
      const match = pattern.exec(text);
      if (!match) fail();
      pos = pattern.lastIndex;
      return match[0];
    }

    function value(path, depth, location) {
      if (depth > MAX_DEPTH) fail('depth');
      if (++nodes > MAX_NODES) fail('nodes');
      if (path.length > MAX_PATH_CHARS) fail('path', location);
      const node = {...location, start: pos};
      index.set(path, node);
      const first = text[pos];
      if (first === '{' || first === '[') {
        const object = first === '{';
        const closer = object ? '}' : ']';
        node.type = object ? 'object' : 'array';
        node.keys = [];
        pos++;
        skip();
        if (text[pos] !== closer) {
          while (true) {
            const at = here();
            const key = object ? JSON.parse(read(quoted)) : String(node.keys.length);
            const childPath = path + '/' + escapeKey(key);
            if (object) {
              if (index.has(childPath)) fail('duplicate', at);
              skip();
              if (text[pos] !== ':') fail();
              pos++;
              skip();
            }
            node.keys.push(key);
            value(childPath, depth + 1, at);
            skip();
            if (text[pos] === closer) break;
            if (text[pos] !== ',') fail();
            pos++;
            skip();
          }
        }
        pos++;
      } else if (first === '"') {
        node.type = 'string';
        node.value = JSON.parse(read(quoted));
      } else {
        const token = read(literal);
        node.type = token === 'null' ? 'null' : typeof JSON.parse(token);
      }
      node.end = pos;
      if (!node.keys && path) leaves++;
    }
    skip();
    if (pos === text.length) fail('blank');
    const start = here();
    value('', 0, start);
    skip();
    if (pos !== text.length) fail();
    if (index.get('').type !== 'object') fail('root', start);
    return {text, index, leaves};
  }

  // Keep the delimiter style and the number of occurrences. Translators can
  // reorder tokens and add internal whitespace, but cannot change their names.
  function placeholders(value) {
    const pattern = /\{\{\s*[\p{L}\p{N}_][\p{L}\p{N}_.-]*\s*\}\}|[$%]?\{\s*[\p{L}\p{N}_][\p{L}\p{N}_.-]*\s*\}/gu;
    return (value.match(pattern) || []).map(token => token.replace(/\s/g, '')).sort();
  }

  function position(node) {
    if (!node) return null;
    return {line: node.line, column: node.column, type: node.type};
  }

  function compare(source, target) {
    const counts = Object.fromEntries(CATEGORIES.map(type => [type, 0]));
    const issues = [];
    function visit(path) {
      const left = source.index.get(path);
      const right = target.index.get(path);
      function report(kind, detail) {
        issues.push({kind, path, source: position(left), target: position(right), ...detail});
        counts[kind]++;
      }
      if (!left) return report('extra');
      if (!right) return report('missing');
      if (left.type !== right.type) return report('type');
      if (left.keys) {
        for (const key of new Set([...left.keys, ...right.keys])) {
          visit(path + '/' + escapeKey(key));
        }
      } else if (left.type === 'string') {
        if (left.value.trim() && !right.value.trim()) return report('empty');
        const expected = placeholders(left.value);
        const actual = placeholders(right.value);
        if (expected.length !== actual.length || expected.some((token, i) => token !== actual[i])) {
          report('placeholder', {expected, actual});
        }
      }
    }
    visit('');
    return {
      sourceValues: source.leaves, targetValues: target.leaves,
      total: issues.length, counts, issues
    };
  }

  // Quote control characters in arbitrary paths before printing diagnostics.
  function safePath(path) {
    return JSON.stringify(path).replace(/[\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g,
      ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
  }

  function formatReport(report, format) {
    if (format === 'json') return JSON.stringify(report, null, 2) + '\n';
    const markdown = format === 'markdown';
    const header = 'LocalePair · ' + report.total + (report.total === 1 ? ' issue' : ' issues');
    const lines = [markdown ? '### ' + header + '\n' : header];
    const tick = String.fromCharCode(96);
    for (const issue of report.issues) {
      let path = safePath(issue.path);
      if (markdown) path = tick + path.replaceAll(tick, '\\u0060') + tick;
      const where = [];
      for (const side of ['source', 'target']) {
        if (issue[side]) where.push(side + ' L' + issue[side].line);
      }
      let detail = '';
      if (issue.kind === 'placeholder') {
        detail = ' · ' + (issue.expected.join(', ') || '∅') + ' → ' + (issue.actual.join(', ') || '∅');
      } else if (issue.kind === 'type') {
        detail = ' · ' + issue.source.type + ' → ' + issue.target.type;
      }
      lines.push((markdown ? '- ' : '') + issue.kind + '  ' + path + ' (' + where.join(', ') + ')' + detail);
    }
    return lines.join('\n') + '\n';
  }

  return Object.freeze({parse, decode, compare, placeholders, formatReport, InputError, CATEGORIES, MAX_BYTES});
});
