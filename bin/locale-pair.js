#!/usr/bin/env node
'use strict';

const {readFileSync, statSync} = require('node:fs');
const {MAX_BYTES, InputError, decode, parse, compare, formatReport} = require('../docs/core.js');

const usage = [
  'Usage: locale-pair [--format text|json|markdown] SOURCE.json TARGET.json',
  'Check the translation in TARGET against SOURCE. Both must be UTF-8 JSON objects.',
  'Exit status 0 = clean, 1 = differences, 2 = invalid input or command.'
].join('\n');

function readLocale(file) {
  const info = statSync(file);
  if (!info.isFile()) throw new Error('Expected a regular file.');
  if (info.size > MAX_BYTES) throw new InputError('size');
  return parse(decode(readFileSync(file)));
}

function main(args) {
  if (args.includes('--help') || args.includes('-h')) {
    console.log(usage);
    return 0;
  }
  let format = 'text';
  const files = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--') { files.push(...args.slice(i + 1)); break; }
    if (args[i] === '--format') format = args[++i];
    else if (args[i].startsWith('-')) { console.error(usage); return 2; }
    else files.push(args[i]);
  }
  if (files.length !== 2 || !['text', 'json', 'markdown'].includes(format)) {
    console.error(usage);
    return 2;
  }
  const locales = [];
  for (const file of files) {
    try { locales.push(readLocale(file)); }
    catch (error) {
      const position = error instanceof InputError ? ':' + error.line + ':' + error.column : '';
      const message = error.code && !(error instanceof InputError) ? error.code : error.message;
      console.error(JSON.stringify(file) + position + ' ' + message);
      return 2;
    }
  }
  const report = compare(...locales);
  process.stdout.write(formatReport(report, format));
  return report.total ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
