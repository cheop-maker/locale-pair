'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {buildData} = require('./data.js');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, 'docs', name), 'utf8');
const data = buildData();
if (data !== read('data.js')) throw new Error('Run node scripts/data.js to update browser data first.');
const scripts = [];
const html = read('index.html')
  .replace(/<script defer src="([\w.-]+)"><\/script>/g, (_, file) => {
    scripts.push(read(file).replace(/<\/script/gi, '<\\/script'));
    return '';
  })
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + read('style.css') + '</style>')
  .replace(/(href|src)="([\w.-]+\.svg)"/g, (_, attr, file) =>
    attr + '="data:image/svg+xml;base64,' + Buffer.from(read(file)).toString('base64') + '"')
  .replace('</body>', () => '<script>\n' + scripts.join('\n') + '</script>\n</body>');

fs.mkdirSync(path.join(root, 'dist'), {recursive: true});
fs.writeFileSync(path.join(root, 'dist/LocalePair.html'), html);
console.log('Built dist/LocalePair.html');
