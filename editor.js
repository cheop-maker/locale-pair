'use strict';

const Editor = (() => {
  // Only constant markup and HTML-escaped JSON are inserted into the syntax layer.
  const escapeHtml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  function highlight(text) {
    const json = /"(?:[^"\\\n]|\\.)*"?|true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
    const token = /\{\{\s*[\p{L}\p{N}_][\p{L}\p{N}_.-]*\s*\}\}|[$%]?\{\s*[\p{L}\p{N}_][\p{L}\p{N}_.-]*\s*\}/gu;
    let result = '', start = 0;
    for (const item of text.matchAll(json)) {
      const end = item.index + item[0].length;
      const quoted = item[0][0] === '"';
      const key = quoted && /^\s*:/.test(text.slice(end));
      const type = key ? 'key' : quoted ? 'string' : 'number';
      let value = escapeHtml(item[0]);
      if (type === 'string') value = value.replace(token, '<span class="token">$&</span>');
      result += escapeHtml(text.slice(start, item.index)) + '<span class="' + type + '">' + value + '</span>';
      start = end;
    }
    return result + escapeHtml(text.slice(start)) + '\n';
  }

  // Re-indent the already validated document without converting large numbers
  // to doubles, sorting its keys or changing escape sequences inside strings.
  function format(text) {
    const pieces = [];
    let depth = 0, previous = '';
    const newline = () => pieces.push('\n', '  '.repeat(depth));
    const tokens = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g;
    for (const [token] of text.matchAll(tokens)) {
      if (token === '}' || token === ']') {
        depth--;
        if (previous !== '{' && previous !== '[') newline();
      } else if (previous === '{' || previous === '[' || previous === ',') {
        newline();
      }
      pieces.push(token === ':' ? ': ' : token);
      if (token === '{' || token === '[') depth++;
      previous = token;
    }
    return pieces.join('');
  }

  return class Editor {
    constructor(side, events) {
      this.side = side;
      this.events = events;
      this.box = document.getElementById(side);
      this.box.append(document.getElementById('editor').content.cloneNode(true));
      const get = selector => this.box.querySelector(selector);
      this.input = get('textarea');
      this.input.id = side + '-text';
      get('label').htmlFor = this.input.id;
      get('.tag-letter').textContent = side === 'source' ? 'A' : '文';
      this.painted = get('.paint');
      this.lines = get('.gutter pre');
      this.diagnostic = get('.diagnostic');
      this.diagnostic.id = side + '-error';
      this.input.setAttribute('aria-describedby', this.diagnostic.id);
      this.choose = get('.choose');
      this.format = get('.format');
      this.revision = 0;
      const picker = get('[type=file]');
      this.choose.onclick = () => picker.click();
      picker.onchange = () => {
        if (picker.files.length === 1) this.load(picker.files[0]);
        picker.value = '';
      };
      this.input.oninput = () => this.edited();
      this.input.onscroll = () => this.sync();
      this.format.onclick = () => {
        if (!this.validate()) { this.diagnostic.click(); return; }
        const result = format(this.input.value);
        if (new TextEncoder().encode(result).length > LocalePair.MAX_BYTES) {
          events.toast(this.labels.errors.size);
        } else if (result !== this.input.value) {
          this.set(result, this.filename);
          events.changed();
          events.runIfReady();
        }
      };
      const overlay = get('.drop');
      this.box.ondragover = e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        overlay.hidden = false;
        e.dataTransfer.dropEffect = 'copy';
      };
      this.box.ondragleave = e => {
        if (!this.box.contains(e.relatedTarget)) overlay.hidden = true;
      };
      this.box.ondrop = e => {
        overlay.hidden = true;
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        if (e.dataTransfer.files.length !== 1) events.toast(this.labels.selectFile);
        else this.load(e.dataTransfer.files[0]);
      };
    }

    localize(labels) {
      this.labels = labels;
      this.box.querySelector('.role').textContent = labels[this.side];
      this.input.placeholder = labels.paste;
      this.choose.setAttribute('aria-label', labels.open + ' · ' + labels[this.side]);
      this.format.setAttribute('aria-label', labels.format + ' · ' + labels[this.side]);
      this.updateFoot();
    }

    async load(file) {
      const revision = ++this.revision;
      try {
        if (file.size > LocalePair.MAX_BYTES) throw new LocalePair.InputError('size');
        const text = LocalePair.decode(await file.arrayBuffer());
        if (revision !== this.revision) return;
        this.set(text, file.name);
        this.events.changed();
        this.validate();
        this.events.runIfReady();
      } catch (error) {
        if (revision === this.revision) this.events.toast(this.labels.errors[error.code] || this.labels.readError);
      }
    }

    get data() { return [this.input.value, this.filename]; }
    set(text, filename = '') {
      this.input.value = text;
      this.filename = filename;
      this.input.scrollTo(0, 0);
      this.edited(false);
    }
    edited(notify = true) {
      this.revision++;
      this.parsed = null;
      this.error = null;
      if (notify) {
        this.filename = '';
        this.events.changed();
      }
      const name = this.box.querySelector('.name');
      name.textContent = this.filename;
      name.title = this.filename;
      const text = this.input.value;
      this.lineCount = (text.match(/\n/g) || []).length + 1;
      const plain = text.length > 100000 || this.lineCount > 3000;
      this.box.querySelector('.code').classList.toggle('plain', plain);
      this.painted.innerHTML = plain ? '' : highlight(text);
      this.lines.textContent = plain ? '' : Array.from({length: this.lineCount}, (_, i) => i + 1).join('\n');
      this.box.querySelector('.gutter').hidden = plain;
      this.sync();
      this.updateFoot();
    }
    sync() {
      const x = this.input.scrollLeft, y = this.input.scrollTop;
      this.painted.style.transform = 'translate(' + -x + 'px,' + -y + 'px)';
      this.lines.style.transform = 'translateY(' + -y + 'px)';
    }
    validate() {
      try {
        this.parsed = LocalePair.parse(this.input.value);
        this.error = null;
      } catch (error) {
        if (!(error instanceof LocalePair.InputError)) throw error;
        this.error = error;
        this.parsed = null;
      }
      this.updateFoot();
      return !!this.parsed;
    }
    updateFoot() {
      const labels = this.labels;
      const counter = this.box.querySelector('.counter');
      counter.textContent = this.parsed ? labels.valueCount(this.parsed.leaves) + '  ·  ' + labels.lineCount(this.lineCount) : labels.lineCount(this.lineCount || 1);
      this.format.disabled = !this.input.value;
      this.diagnostic.hidden = !this.error;
      this.input.setAttribute('aria-invalid', !!this.error);
      if (this.error) {
        const {line, column, code, offset} = this.error;
        this.diagnostic.textContent = labels.location(line, column) + ' · ' + labels.errors[code];
        this.diagnostic.onclick = () => this.go(offset, offset + 1, line);
      } else {
        this.diagnostic.textContent = '';
        this.diagnostic.onclick = null;
      }
    }
    go(start, end, line) {
      this.input.focus({preventScroll: true});
      this.input.setSelectionRange(start, end);
      const height = parseFloat(getComputedStyle(this.input).lineHeight);
      this.input.scrollTop = (line - 1) * height - this.input.clientHeight / 2;
      this.input.scrollIntoView({block: 'center', inline: 'nearest'});
    }
    jump(path) {
      const item = this.parsed.index.get(path);
      this.go(item.start, item.end, item.line);
    }
  };
})();
