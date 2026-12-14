'use strict';

const UI = (() => {
  const paths = {
    book: 'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-5 5-5 15 0 20 5-5 5-15 0-20Z',
    upload: 'M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
    download: 'M12 3v13m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
    format: 'M4 5h16M9 10h11M9 15h11M4 20h16M3 10l2.5 2.5L3 15',
    swap: 'M3 8h17l-4-4M21 16H4l4 4',
    flask: 'M9 3h6M10 3v6L4 18q-1 3 2 3h12q3 0 2-3l-6-9V3M7 14h10',
    trash: 'M3 6h18M6 6l1 14a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-14M9 6V3h6v3m-5 4v7m4-7v7',
    down: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6', left: 'm15 6-6 6 6 6',
    compare: 'M9 3H5a2 2 0 0 0-2 2v4m12-6h4a2 2 0 0 1 2 2v4M9 21H5a2 2 0 0 1-2-2v-4m12 6h4a2 2 0 0 0 2-2v-4M7 12l3 3 7-7',
    shield: 'm12 2 8 3v6q0 7-8 11-8-4-8-11V5Zm-4 9 3 3 5-5',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8m-8 4h6',
    copy: 'M9 9h12v12H9ZM15 5V3H3v12h2',
    alert: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 7v6m0 4h.01',
    close: 'M6 6l12 12m0-12L6 18',
    check: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-15 0 3 3 7-7',
    terminal: 'm4 6 6 6-6 6m8 0h8',
    missing: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 12h8',
    extra: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 12h8m-4-4v8',
    placeholder: 'M9 3H8a2 2 0 0 0-2 2v5q0 2-3 2 3 0 3 2v5a2 2 0 0 0 2 2h1M15 3h1a2 2 0 0 1 2 2v5q0 2 3 2-3 0-3 2v5a2 2 0 0 1-2 2h-1',
    empty: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M5 19 19 5',
    type: 'm3 9 5-5 5 5M8 4v15m4-5 5 5 5-5M17 19V4'
  };

  function translate(lang) {
    const strings = localeText[lang];
    const count = (one, many) => n => strings[n === 1 ? one : many].replace('{count}', n);
    return {
      ...strings,
      valueCount: count('oneValue', 'valueCount'),
      lineCount: count('oneLine', 'lineCount'),
      issueCount: count('oneIssue', 'issueCount'),
      location: (line, column) => strings.location.replace('{line}', line).replace('{column}', column)
    };
  }

  function node(name, className, value) {
    const element = document.createElement(name);
    if (className) element.className = className;
    if (value != null) element.textContent = value;
    return element;
  }
  function draw(element) {
    const path = paths[element.dataset.icon];
    if (!path) throw new Error('Unknown icon');
    element.setAttribute('aria-hidden', 'true');
    element.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + path + '"/></svg>';
  }
  function icon(name) {
    const element = node('i');
    element.dataset.icon = name;
    draw(element);
    return element;
  }

  return {node, translate, icon, draw};
})();
