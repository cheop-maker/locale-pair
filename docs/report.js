'use strict';

class Results {
  constructor(editors) {
    this.editors = editors;
    this.size = 30;
    this.rows = document.getElementById('rows');
    this.summary = document.getElementById('summary');
    this.categories = document.getElementById('categories');
    this.search = document.getElementById('search');
    this.search.oninput = () => this.filter();
    this.previous = document.getElementById('previous');
    this.next = document.getElementById('next');
    this.previous.onclick = () => this.paginate(-1);
    this.next.onclick = () => this.paginate(1);
    this.mode = 'pending';
    this.kind = 'all';
  }

  set(mode, report) {
    if (this.mode === 'pending' && mode === 'pending') return;
    this.mode = mode;
    this.report = report;
    this.kind = 'all';
    this.search.value = '';
    this.page = 0;
    this.render();
  }

  localize(labels) {
    this.labels = labels;
    this.search.placeholder = labels.search;
    this.search.setAttribute('aria-label', labels.search);
    this.categories.setAttribute('aria-label', labels.filter);
    this.previous.setAttribute('aria-label', labels.previous);
    this.next.setAttribute('aria-label', labels.next);
    this.render();
  }

  state(icon, title, message) {
    const box = UI.node('div', 'state');
    box.append(UI.icon(icon), UI.node('strong', '', title), UI.node('p', '', message));
    this.rows.replaceChildren(box);
    document.getElementById('pagination').hidden = true;
  }

  render() {
    const {labels, report} = this;
    document.getElementById('export').disabled = !report;
    document.querySelector('.filters').hidden = !report?.total;
    this.summary.textContent = '';
    this.summary.classList.toggle('ok', report?.total === 0);
    if (!report) {
      this.state(this.mode === 'invalid' ? 'alert' : 'compare', labels[this.mode], labels[this.mode + 'Text']);
      return;
    }
    if (!report.total) {
      this.summary.textContent = labels.ok;
      this.state('check', labels.noIssues, labels.noIssuesText);
      return;
    }
    this.summary.textContent = labels.issueCount(report.total);
    this.categories.replaceChildren();
    for (const kind of ['all', ...LocalePair.CATEGORIES]) {
      const count = kind === 'all' ? report.total : report.counts[kind];
      if (!count) continue;
      const button = UI.node('button', 'filter', labels[kind]);
      button.dataset.kind = kind;
      button.append(UI.node('span', '', count));
      button.onclick = () => {
        this.kind = kind;
        this.filter();
      };
      this.categories.append(button);
    }
    this.filter(this.page);
  }

  filter(page = 0) {
    for (const button of this.categories.children) {
      button.setAttribute('aria-pressed', this.kind === button.dataset.kind);
    }
    const query = this.search.value.trim().toLowerCase();
    this.filtered = this.report.issues.filter(issue => (this.kind === 'all' || issue.kind === this.kind) &&
      (!query || issue.path.toLowerCase().includes(query) || this.displayPath(issue).toLowerCase().includes(query)));
    this.page = page;
    this.list();
  }

  paginate(step) {
    this.page += step;
    this.list();
    document.getElementById('report').scrollIntoView({block: 'start'});
  }

  list() {
    const {labels, filtered} = this;
    if (!filtered.length) {
      this.state('search', labels.noMatch, labels.noMatchText);
      return;
    }
    const columns = UI.node('div', 'column-head');
    columns.setAttribute('aria-hidden', 'true');
    for (const key of ['issue', 'path', 'source', 'target']) columns.append(UI.node('span', '', labels[key]));
    this.rows.replaceChildren(columns);
    const start = this.page * this.size;
    const end = Math.min(start + this.size, filtered.length);
    for (let i = start; i < end; i++) this.addRow(filtered[i], i);
    document.getElementById('pagination').hidden = filtered.length <= this.size;
    document.getElementById('range').textContent = (start + 1) + '–' + end + ' / ' + filtered.length;
    this.previous.disabled = !start;
    this.next.disabled = end >= filtered.length;
  }

  // Dot notation for simple names. JSON Pointer keeps literal dots distinct.
  displayPath(issue) {
    const keys = issue.path.slice(1).split('/');
    if (keys.every(k => /^[\p{L}\p{N}_-]+$/u.test(k))) return keys.join('.');
    return issue.path;
  }

  snippet(side, issue, limit) {
    const parsed = this.editors[side].parsed;
    const item = parsed.index.get(issue.path);
    if (!item) return this.labels.absent;
    if (item.type === 'string' && !item.value.trim()) return this.labels.blankValue;
    const value = item.type === 'string' ? item.value : parsed.text.slice(item.start, item.end);
    return value.length > limit ? value.slice(0, limit) + '…' : value;
  }

  addRow(issue, index) {
    const labels = this.labels;
    const button = UI.node('button', 'result-row');
    const info = UI.node('div', 'detail');
    info.id = 'issue-' + index;
    info.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', info.id);
    const badge = UI.node('span', 'kind ' + issue.kind);
    badge.append(UI.icon(issue.kind), labels[issue.kind]);
    const path = UI.node('code', '', this.displayPath(issue));
    path.dir = 'ltr';
    button.append(badge, path);
    for (const side of ['source', 'target']) {
      const preview = UI.node('span', 'snippet' + (!issue[side] ? ' muted' : ''), this.snippet(side, issue, 150));
      preview.dir = 'auto';
      button.append(preview);
    }
    button.append(UI.icon('right'));
    button.onclick = () => {
      if (!info.childElementCount) this.describe(info, issue);
      info.hidden = !info.hidden;
      button.setAttribute('aria-expanded', !info.hidden);
    };
    this.rows.append(button, info);
  }

  describe(info, issue) {
    const {labels} = this;
    info.append(UI.node('p', '', labels.tips[issue.kind]), UI.node('pre', '', issue.path));
    if (issue.kind === 'placeholder') {
      const expected = issue.expected.join(', ') || labels.none;
      const actual = issue.actual.join(', ') || labels.none;
      info.append(UI.node('p', '', labels.expected + '  ' + expected + '    ·    ' + labels.actual + '  ' + actual));
    }
    const actions = UI.node('div', 'group');
    for (const side of ['source', 'target']) {
      if (!issue[side]) continue;
      const type = issue.kind === 'type' ? ' (' + issue[side].type + ')' : '';
      const text = this.snippet(side, issue, 1000);
      info.append(UI.node('pre', '', labels[side] + type + '  ·  ' + text));
      const title = side === 'source' ? labels.showSource : labels.showTarget;
      const jump = UI.node('button', 'btn', title + '  ·  L' + issue[side].line);
      jump.onclick = () => this.editors[side].jump(issue.path);
      actions.append(jump);
    }
    info.append(actions);
  }
}
