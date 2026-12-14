'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const languages = ['zh-Hant', 'en'];
  const languageParam = new URLSearchParams(location.search).get('lang');
  let language = languages.includes(languageParam) ? languageParam :
    navigator.language.toLowerCase().startsWith('zh') ? 'zh-Hant' : 'en';
  let labels, notification, dirty = false;

  function toast(message) {
    const element = byId('toast');
    clearTimeout(notification);
    element.textContent = message;
    element.hidden = false;
    notification = setTimeout(() => { element.hidden = true; }, 3200);
  }

  const events = {
    toast,
    changed() {
      dirty = true;
      results.set('pending');
    },
    runIfReady() {
      if (source.input.value.trim() && target.input.value.trim()) check(false);
    }
  };
  const source = new Editor('source', events);
  const target = new Editor('target', events);
  const results = new Results({source, target});

  function localize() {
    labels = UI.translate(language);
    document.documentElement.lang = language;
    document.title = 'LocalePair · ' + labels.title;
    for (const el of document.querySelectorAll('[data-label]')) el.textContent = labels[el.dataset.label];
    for (const [id, title] of Object.entries({help: labels.guide, swap: labels.swap, 'close-guide': labels.close})) {
      byId(id).setAttribute('aria-label', title);
      byId(id).title = title;
    }
    const other = byId('other-language');
    other.lang = language === 'en' ? 'zh-Hant' : 'en';
    other.textContent = other.lang === 'en' ? 'English' : '繁體中文';
    byId('shortcut').textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ ↵' : 'Ctrl ↵';
    source.localize(labels);
    target.localize(labels);
    results.localize(labels);
    const instructions = byId('instructions');
    instructions.replaceChildren();
    for (const [heading, paragraph] of labels.help) {
      instructions.append(UI.node('h3', '', heading), UI.node('p', '', paragraph));
    }
    instructions.append(UI.node('pre', '', [
      'node bin/locale-pair.js examples/en.json examples/zh-Hant.json',
      'node bin/locale-pair.js --format json examples/en.json examples/zh-Hant.fixed.json'
    ].join('\n')));
  }
  byId('language').onclick = () => {
    language = language === 'zh-Hant' ? 'en' : 'zh-Hant';
    localize();
  };
  byId('help').onclick = () => {
    byId('guide').showModal();
    byId('guide').scrollTop = 0;
  };
  byId('cli').onclick = () => {
    byId('guide').showModal();
    byId('guide').scrollTop = byId('guide').scrollHeight;
  };
  byId('close-guide').onclick = () => byId('guide').close();

  function confirmReplacement(clear, perform) {
    if (!dirty || !(source.input.value || target.input.value)) { perform(); return; }
    const dialog = byId('confirm');
    byId('confirm-title').textContent = clear ? labels.clearTitle : labels.replaceTitle;
    byId('confirm-info').textContent = labels.confirmInfo;
    byId('confirm-action').textContent = clear ? labels.clear : labels.replace;
    dialog.returnValue = 'cancel';
    dialog.onclose = () => {
      if (dialog.returnValue === 'confirm') perform();
    };
    dialog.showModal();
  }

  function check(announce = true) {
    const left = source.validate();
    const right = target.validate();
    if (!left || !right) {
      results.set('invalid');
      if (announce) (left ? target : source).diagnostic.focus();
      return;
    }
    const report = LocalePair.compare(source.parsed, target.parsed);
    results.set('checked', report);
    if (announce) {
      toast(labels.checked + ' · ' + (report.total ? labels.issueCount(report.total) : labels.ok));
      if (byId('report').getBoundingClientRect().top > innerHeight - 180) {
        byId('report').scrollIntoView({block: 'start'});
      }
    }
  }
  byId('compare').onclick = () => check();
  byId('swap').onclick = () => {
    const original = source.data;
    source.set(...target.data);
    target.set(...original);
    results.set('pending');
    events.runIfReady();
  };
  byId('clear').onclick = () => confirmReplacement(true, () => {
    source.set('');
    target.set('');
    dirty = false;
    results.set('pending');
    source.input.focus();
  });
  function load(fixed) {
    const name = fixed ? 'zh-Hant.fixed' : 'zh-Hant';
    source.set(examples.en, 'en.json');
    target.set(examples[name], name + '.json');
    dirty = false;
    check(false);
  }
  byId('load-errors').onclick = () => confirmReplacement(false, () => load(false));
  byId('load-fixed').onclick = () => confirmReplacement(false, () => load(true));

  byId('load-app').onclick = () => confirmReplacement(false, () => {
    source.set(JSON.stringify(localeText.en, null, 2), 'locales/en.json');
    target.set(JSON.stringify(localeText['zh-Hant'], null, 2), 'locales/zh-Hant.json');
    dirty = false;
    check(false);
  });

  function menu(toggleId, listId) {
    const button = byId(toggleId), list = byId(listId);
    const open = value => {
      list.hidden = !value;
      button.setAttribute('aria-expanded', value);
    };
    button.onclick = () => open(list.hidden);
    document.addEventListener('click', e => {
      if (!button.contains(e.target)) open(false);
    });
    document.addEventListener('focusin', e => {
      if (!button.parentElement.contains(e.target)) open(false);
    });
    list.addEventListener('click', e => {
      if (e.target.closest('button') && !document.querySelector('dialog[open]')) button.focus();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !list.hidden) {
        open(false);
        button.focus();
      }
    });
  }
  menu('example', 'examples');
  menu('export', 'formats');

  function download(format) {
    const json = format === 'json';
    const data = LocalePair.formatReport(results.report, format);
    const blob = new Blob([data], {type: json ? 'application/json' : 'text/markdown;charset=utf-8'});
    const link = UI.node('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'locale-pair-report.' + (json ? 'json' : 'md');
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  byId('json').onclick = () => download('json');
  byId('markdown').onclick = () => download('markdown');
  byId('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(LocalePair.formatReport(results.report, 'markdown'));
      toast(labels.copied);
    } catch {
      toast(labels.copyError);
    }
  };

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.isComposing && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      check();
    }
  });
  for (const type of ['dragover', 'drop']) {
    window.addEventListener(type, e => {
      if (e.dataTransfer.types.includes('Files')) e.preventDefault();
    });
  }
  new ResizeObserver(() => {
    byId('swap').style.setProperty('--middle', (source.box.offsetHeight + 11.5) + 'px');
  }).observe(source.box);

  document.querySelectorAll('[data-icon]').forEach(UI.draw);
  localize();
  load(false);
})();
