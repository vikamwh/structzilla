// Basic tab + editor management using Monaco (loaded via AMD after install)

const state = {
  // tabs: { id, path, name, language, model, dirty }
  tabs: [],
  activeTabId: null,
  editor: null,
  monaco: null,
  fontSize: 14,
  theme: 'system',
  lineTypeMap: new Map(),
  isE2E: false
};

const $ = (sel) => document.querySelector(sel);
const tabsEl = $('#tabs');
const editorContainer = $('#editor');
const pendingOpenQueue = [];
const btnOpen = document.getElementById('btn-open');
const btnSave = document.getElementById('btn-save');
const btnSaveAs = document.getElementById('btn-saveas');

// UI buttons
btnOpen.addEventListener('click', async () => {
  try {
    const files = await window.api.showOpenDialog();
    if (files && files.length) openFiles(files);
  } catch (e) {
    console.error('Open dialog failed:', e);
  }
});

btnSave.addEventListener('click', async () => {
  if (!state.activeTabId) return;
  const tab = state.tabs.find((t) => t.id === state.activeTabId);
  if (!tab) return;
  if (!tab.path) return $('#btn-saveas').click();
  await window.api.writeFile(tab.path, state.editor.getValue());
  tab.dirty = false;
  renderTabs();
  updateButtonsUI();
});

btnSaveAs.addEventListener('click', async () => {
  if (!state.activeTabId) return;
  const tab = state.tabs.find((t) => t.id === state.activeTabId);
  if (!tab) return;
  const target = await window.api.showSaveDialog(tab.path || tab.name);
  if (!target) return;
  await window.api.writeFile(target, state.editor.getValue());
  tab.path = target;
  tab.name = basename(target);
  tab.dirty = false;
  renderTabs();
  updateButtonsUI();
});

$('#btn-settings').addEventListener('click', () => {
  openSettings();
});

function basename(p) {
  return p?.split(/[\\/]/).pop();
}

function extname(p) {
  const b = basename(p) || '';
  const i = b.lastIndexOf('.');
  return i >= 0 ? b.slice(i + 1).toLowerCase() : '';
}

// Keep local detect function aligned with lib/types.js
function detectLanguageByExt(filePath) {
  const b = basename(filePath) || '';
  const i = b.lastIndexOf('.');
  const e = i >= 0 ? b.slice(i + 1).toLowerCase() : '';
  if (e === 'json') return 'json';
  if (e === 'yaml' || e === 'yml') return 'yaml';
  return 'plaintext';
}

function createOrSwitchEditor(monaco) {
  if (!state.editor) {
    state.editor = monaco.editor.create(editorContainer, {
      value: '',
      language: 'plaintext',
      automaticLayout: true,
      minimap: { enabled: false },
      fontSize: state.fontSize,
      glyphMargin: false,
      contextmenu: true,
      lineNumbers: (line) => formatLineNumber(line),
      lineNumbersMinChars: 4,
      folding: true,
      showFoldingControls: 'always',
      lineDecorationsWidth: 140,
      fontLigatures: false,
      cursorBlinking: 'solid',
      readOnly: false
    });

    state.editor.onDidChangeModelContent(() => {
      const tab = state.tabs.find((t) => t.id === state.activeTabId);
      if (tab) {
        tab.dirty = true;
        renderTabs();
        updateLineNumberTypes();
        updateButtonsUI();
        scheduleStackAndRecalc();
        rebuildAstTypeMap();
      }
    });

    // Ctrl + mouse wheel zoom
    editorContainer.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const delta = Math.sign(e.deltaY);
      state.fontSize = Math.max(8, Math.min(40, state.fontSize - delta));
      state.editor.updateOptions({ fontSize: state.fontSize });
    }, { passive: false });

    // Context menu (custom HTML only in E2E, otherwise extend Monaco menu)
    initContextMenu();
    registerMonacoContextActions();

    // Restack on scroll/layout (margin re-renders)
    state.editor.onDidScrollChange(() => scheduleStackAndRecalc());
    state.editor.onDidLayoutChange(() => scheduleStackAndRecalc());
    state.editor.onDidChangeCursorPosition(() => scheduleStackAndRecalc());
    state.editor.onDidChangeCursorSelection(() => scheduleStackAndRecalc());
    state.editor.onDidChangeModelDecorations(() => scheduleStackAndRecalc()); // folding changes
    const ro = new ResizeObserver(() => scheduleStackAndRecalc());
    ro.observe(editorContainer);
  }
}

function renderTabs() {
  tabsEl.innerHTML = '';
  for (const t of state.tabs) {
    const el = document.createElement('div');
    el.className = 'tab' + (t.id === state.activeTabId ? ' active' : '');
    el.textContent = t.name + (t.dirty ? ' *' : '');
    el.title = t.path || '(unsaved)';
    el.onclick = () => activateTab(t.id);
    tabsEl.appendChild(el);
  }
  updateButtonsUI();
}

async function activateTab(id) {
  const t = state.tabs.find((x) => x.id === id);
  if (!t || !state.monaco) return;
  state.activeTabId = id;
  state.editor.setModel(t.model);
  // Adjust language if needed
  state.monaco.editor.setModelLanguage(t.model, t.language);
  renderTabs();
  updateLineNumberTypes();
  updateButtonsUI();
  scheduleStackAndRecalc();
  rebuildAstTypeMap();
}

function newTabFromContent(name, path, language, content) {
  const monaco = state.monaco;
  if (!monaco) {
    // Defer until Monaco ready
    pendingOpenQueue.push({ name, path, language, content });
    return;
  }
  const model = monaco.editor.createModel(content, language);
  const id = Math.random().toString(36).slice(2);
  const tab = { id, path, name, language, model, dirty: false };
  state.tabs.push(tab);
  if (!state.activeTabId) state.activeTabId = id;
  renderTabs();
  if (state.editor) state.editor.setModel(model);
  updateButtonsUI();
  scheduleStackAndRecalc();
  rebuildAstTypeMap();
}

function openFiles(paths) {
  if (!Array.isArray(paths)) return;
  Promise.all(paths.map(async (p) => {
    const content = await window.api.readFile(p);
    const language = detectLanguageByExt(p);
    newTabFromContent(basename(p), p, language, content);
  })).then(() => {
    if (state.tabs.length) activateTab(state.tabs[state.tabs.length - 1].id);
  });
}

window.api.onOpenFiles((files) => openFiles(files));

// Settings
const settingsDialog = document.getElementById('settings-dialog');
const aboutDialog = document.getElementById('about-dialog');
const prefTheme = document.getElementById('pref-theme');
const prefHistory = document.getElementById('pref-history');
document.getElementById('settings-ok').addEventListener('click', async () => {
  const newSettings = { theme: prefTheme.value, historySize: Number(prefHistory.value) };
  const s = await window.api.setSettings(newSettings);
  applyTheme(s.theme);
  settingsDialog.close();
});
document.getElementById('settings-cancel').addEventListener('click', () => settingsDialog.close());

function openSettings() { settingsDialog.showModal(); }
window.api.onOpenSettings(openSettings);
window.api.onOpenAbout(() => aboutDialog.showModal());
// Populate about version when opening
document.addEventListener('click', async (e) => {
  if ((e.target && e.target.matches && e.target.matches('[data-testid="title"], [role="help"], [data-open-about]')) || false) {
    const v = await window.api.getVersion();
    const el = document.getElementById('about-version');
    if (el) el.textContent = `Version: ${v}`;
  }
});

function applyTheme(theme) {
  state.theme = theme;
  const effective = theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
  document.documentElement.setAttribute('data-theme', effective);
  try {
    if (state.monaco && state.monaco.editor) {
      state.monaco.editor.setTheme(effective === 'dark' ? 'vs-dark' : 'vs');
    }
  } catch {}
}

window.api.onThemeChanged((theme) => applyTheme(theme));
window.api.onViewReload(() => {
  try {
    scheduleStackAndRecalc();
    rebuildAstTypeMap();
    // keep current theme; no re-application to avoid unintended switches
  } catch {}
});

async function initSettings() {
  const s = await window.api.getSettings();
  state.theme = s.theme || 'system';
  prefTheme.value = state.theme;
  prefHistory.value = s.historySize || 10;
  applyTheme(state.theme);
}

// Monaco bootstrapping after dependencies installed
async function initMonaco() {
  // Dynamic script load for AMD loader
  await loadScript('../../node_modules/monaco-editor/min/vs/loader.js');
  require.config({ paths: { vs: '../../node_modules/monaco-editor/min/vs' } });
  require(['vs/editor/editor.main'], () => {
    log.debug('Monaco loaded');
    state.monaco = monaco;
    createOrSwitchEditor(state.monaco);
    // Apply current theme immediately
    applyTheme(state.theme || 'system');
    // apply current theme to Monaco when ready
    const current = document.documentElement.getAttribute('data-theme') || (state.theme || 'system');
    applyTheme(current);
    renderTabs();
    // Flush any deferred opens
    if (pendingOpenQueue.length) {
      const items = pendingOpenQueue.splice(0, pendingOpenQueue.length);
      for (const it of items) newTabFromContent(it.name, it.path, it.language, it.content);
    }
    updateButtonsUI();
    scheduleStackAndRecalc();
    rebuildAstTypeMap();
  });
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
  });
}

// Line numbers: show only the numeric line. Types are rendered in overlay gutter.
function formatLineNumber(line) {
  return String(line);
}

function updateLineNumberTypes() {
  if (!state.editor) return;
  state.editor.updateOptions({ lineNumbers: (line) => formatLineNumber(line) });
  scheduleStackAndRecalc();
}

// AST-based type map (JSON), with debounce
let rebuildTimer = null;
function rebuildAstTypeMap() {
  if (rebuildTimer) clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(async () => {
    try {
      const model = state.editor?.getModel?.();
      if (!model) return;
      const lang = state.tabs.find((t) => t.id === state.activeTabId)?.language || 'plaintext';
      if (lang === 'json') {
        state.lineTypeMap = buildJsonTypeMapLocal(model);
      } else if (lang === 'yaml') {
        const entries = await (window.api.buildYamlTypeMap ? window.api.buildYamlTypeMap(model.getValue()) : []);
        state.lineTypeMap = new Map(entries);
      } else {
        state.lineTypeMap = new Map(); // plaintext fallback
      }
      updateLineNumberTypes();
    } catch (_) {}
  }, 120);
}

function buildJsonTypeMapLocal(model) {
  // Lazy import jsonc via AMD require is not available; use window.jsonc if needed.
  // Here we rely on a light traversal using the preloaded jsonc-parser via globalThis.require if available.
  try {
    // Attempt to access jsonc via globalThis (preload not exposing): fallback to dynamic eval of module if needed.
    // Since bundling is not set up, we include a minimal traversal using a simple parse.
    // Use window.jsoncParser if provided via preload; otherwise try global require if exists.
    const jsonc = (globalThis).jsoncParser || (typeof require === 'function' ? require('jsonc-parser') : null);
    if (!jsonc || !jsonc.parseTree) return new Map();
    const text = model.getValue();
    const root = jsonc.parseTree(text);
    if (!root) return new Map();
    const map = new Map();
    const add = (offset, label) => {
      const pos = model.getPositionAt(offset);
      const line = pos.lineNumber;
      if (!map.has(line)) map.set(line, label);
    };
    const nodeTypeLabel = (node) => {
      if (!node) return '';
      if (node.type === 'object') return 'object';
      if (node.type === 'array') return 'array';
      if (node.type === 'string') return 'string';
      if (node.type === 'number') return 'number';
      if (node.type === 'boolean') return 'boolean';
      if (node.type === 'null') return 'null';
      return '';
    };
    const visit = (node) => {
      if (!node) return;
      const t = node.type;
      if (t === 'object') {
        add(node.offset, 'object');
      } else if (t === 'array') {
        add(node.offset, 'array');
        if (Array.isArray(node.children)) node.children.forEach((child, idx) => {
          const lbl = nodeTypeLabel(child);
          if (lbl) add(child.offset, `[${idx}] ${lbl}`);
        });
      } else if (t === 'property') {
        const val = node.children && node.children[1];
        const lbl = nodeTypeLabel(val);
        if (val && lbl) add(val.offset, lbl);
      } else {
        const lbl = nodeTypeLabel(node);
        if (lbl) add(node.offset, lbl);
      }
      if (Array.isArray(node.children)) node.children.forEach(visit);
    };
    visit(root);
    return map;
  } catch (e) {
    return new Map();
  }
}

function recalcGutterWidth() {
  try {
    if (!state.editor) return;
    const model = state.editor.getModel();
    if (!model) return;
    const total = model.getLineCount();
    let maxLen = 0;
    const cap = Math.min(total, 1000);
    for (let i = 1; i <= cap; i++) {
      const lbl = formatLineNumber(i);
      if (lbl.length > maxLen) maxLen = lbl.length;
    }
    const minChars = Math.max(14, Math.min(40, maxLen + 4));
    state.editor.updateOptions({ lineNumbersMinChars: minChars });
    // Force relayout after option change
    setTimeout(() => state.editor && state.editor.layout(), 0);
  } catch (e) {
    // ignore
  }
}

// Type overlay gutter (keeps Monaco's line numbers intact)
let gutterRenderScheduled = false;
function stackGutterLabels() { // retained name for minimal churn
  renderTypeGutter();
}

function ensureTypeOverlay() {
  let el = document.getElementById('type-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'type-overlay';
    editorContainer.appendChild(el);
  }
  return el;
}

function typeLabelForLine(model, i) {
  const lineText = model.getLineContent(i);
  const trimmed = lineText.trim();
  if (!trimmed) return '';
  const fromMapRaw = state.lineTypeMap.get(i) || '';
  let fromMap = fromMapRaw;
  if (fromMap.startsWith('[')) {
    if (!trimmed.startsWith('- ')) fromMap = '';
  }
  return fromMap || getLineType(model, i) || '';
}

function renderTypeGutter() {
  if (gutterRenderScheduled) return;
  gutterRenderScheduled = true;
  requestAnimationFrame(() => {
    gutterRenderScheduled = false;
    try {
      const editor = state.editor;
      if (!editor) return;
      const model = editor.getModel();
      if (!model) return;
      const container = ensureTypeOverlay();
      if (!container) return;
      const info = editor.getLayoutInfo();
      const padding = 12; // space between numbers and types
      const lnRight = (info.lineNumbersLeft || 0) + (info.lineNumbersWidth || 0);
      const left = Math.max(0, lnRight + padding);
      const rightPad = 24; // keep gap before code content (prevents text touching code)
      // Reserve space using Monaco's lineDecorationsWidth; contentLeft already includes it
      const width = Math.max(0, info.contentLeft - left - rightPad);
      container.style.left = `${left}px`;
      container.style.width = `${width}px`;
      container.style.textAlign = 'right';
      container.innerHTML = '';
      const lineHeight = editor.getOption(state.monaco.editor.EditorOption.lineHeight);
      const scrollTop = editor.getScrollTop();
      // Render only visible lines (respects folding)
      const ranges = editor.getVisibleRanges();
      const lang = state.tabs.find((t) => t.id === state.activeTabId)?.language || 'plaintext';
      for (const r of ranges) {
        for (let i = r.startLineNumber; i <= r.endLineNumber; i++) {
      let fromMap = state.lineTypeMap.get(i) || '';
      // Do not show array index labels on non-item lines
      if (fromMap.startsWith('[')) {
        const trimmed = model.getLineContent(i).trim();
        if (!trimmed.startsWith('- ')) fromMap = '';
      }
          const typeText = typeLabelForLine(model, i);
          if (!typeText) continue;
          const top = editor.getTopForLineNumber(i) - scrollTop;
          const row = document.createElement('div');
          row.className = 'type-row';
          row.style.top = `${Math.round(top)}px`;
          row.style.height = `${lineHeight}px`;
          row.style.lineHeight = `${lineHeight}px`;
          row.textContent = typeText;
          container.appendChild(row);
        }
      }
    } catch (_) {}
  });
}

// Custom fold icons rendered in the code area to the right of the type gutter
function ensureFoldOverlay() {
  let el = document.getElementById('fold-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'fold-overlay';
    editorContainer.appendChild(el);
  }
  return el;
}

function renderFoldOverlay() {
  try {
    const editor = state.editor;
    if (!editor) return;
    const model = editor.getModel();
    if (!model) return;
    const container = ensureFoldOverlay();
    container.innerHTML = '';
    const info = editor.getLayoutInfo();
    const left = info.contentLeft - 12; // just left of code text, within decorations
    const lineHeight = editor.getOption(state.monaco.editor.EditorOption.lineHeight);
    const scrollTop = editor.getScrollTop();
    const ranges = editor.getVisibleRanges();
    const lang = state.tabs.find((t) => t.id === state.activeTabId)?.language || 'plaintext';
    for (const r of ranges) {
      for (let i = r.startLineNumber; i <= r.endLineNumber; i++) {
        if (!isFoldableLine(model, i, lang)) continue;
        const y = editor.getTopForLineNumber(i) - scrollTop + Math.round(lineHeight / 2) - 8;
        const row = document.createElement('div');
        row.className = 'fold-row';
        row.style.top = `${Math.round(y)}px`;
        row.style.left = `${left}px`;
        const btn = document.createElement('span');
        btn.className = 'codicon codicon-chevron-down fold-btn';
        btn.title = 'Toggle Fold';
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          editor.setPosition({ lineNumber: i, column: 1 });
          editor.focus();
          editor.trigger('ui', 'editor.toggleFold');
          setTimeout(() => { renderFoldOverlay(); stackGutterLabels(); }, 0);
        });
        row.appendChild(btn);
        container.appendChild(row);
      }
    }
  } catch (_) {}
}

function isFoldableLine(model, lineNumber, lang) {
  const text = model.getLineContent(lineNumber);
  const trimmed = text.trim();
  if (!trimmed || trimmed.startsWith('#')) return false;
  if (lang === 'yaml') {
    const curIndent = leadingIndent(text);
    if (!(trimmed.startsWith('- ') || /:\s*/.test(text))) return false;
    // find next non-empty/non-comment line and compare indent
    for (let i = lineNumber + 1; i <= model.getLineCount(); i++) {
      const t = model.getLineContent(i);
      const tr = t.trim();
      if (!tr || tr.startsWith('#')) continue;
      const nextIndent = leadingIndent(t);
      return nextIndent > curIndent;
    }
    return false;
  } else if (lang === 'json') {
    return /\{\s*$|\[\s*$/.test(trimmed);
  }
  return false;
}

function leadingIndent(s) {
  const m = String(s).match(/^\s*/);
  const raw = m ? m[0] : '';
  // treat tab as 2 spaces for rough positioning
  return raw.replace(/\t/g, '  ').length;
}

// Ensure each Monaco line number cell has a child span .ln-num for stable width checks in tests
function enhanceLineNumbers() {
  try {
    const cells = document.querySelectorAll('.monaco-editor .margin .line-numbers');
    cells.forEach((cell) => {
      if (cell.querySelector('.ln-num')) return;
      const text = cell.textContent || '';
      while (cell.firstChild) cell.removeChild(cell.firstChild);
      const span = document.createElement('span');
      span.className = 'ln-num';
      span.textContent = text;
      cell.appendChild(span);
    });
  } catch (_) {}
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getLineType(model, lineNumber) {
  const text = model.getLineContent(lineNumber).trim();
  const lang = state.tabs.find((t) => t.id === state.activeTabId)?.language || 'plaintext';
  if (!text) return '';
  if (lang === 'json') {
    // Heuristic: detect array item or value type
    if (text.endsWith('{') || text.endsWith('},') || text === '{' || text === '},') return 'object';
    if (text.endsWith('[') || text.endsWith('],') || text === '[' || text === '],') return 'array';
    const m = text.match(/:\s*(true|false|null|\d+(?:\.\d+)?|".*"|\[|\{)/);
    if (m) {
      const v = m[1];
      if (v === '[') return 'array';
      if (v === '{') return 'object';
      if (v === 'true' || v === 'false') return 'boolean';
      if (v === 'null') return 'null';
      if (v.startsWith('"')) return 'string';
      return 'number';
    }
  } else if (lang === 'yaml') {
    // Heuristic: array elements begin with '- '
    if (text.startsWith('- ')) return indexForYamlArrayLine(model, lineNumber) + ' ' + guessYamlType(text.slice(2));
    // object/array starters
    if (text.endsWith(':')) return 'object';
    // key: value lines
    const km = text.match(/^[^:#]+:\s*(.*)$/);
    if (km) return guessYamlType(km[1]);
  }
  return '';
}

function guessYamlType(value) {
  const v = String(value || '').trim();
  if (!v || v === '|' || v === '>') return 'string';
  if (v === 'true' || v === 'false') return 'boolean';
  if (/^[-+]?[0-9]+(\.[0-9]+)?$/.test(v)) return 'number';
  if (v.startsWith('[')) return 'array';
  if (v.startsWith('{')) return 'object';
  if (v.startsWith('!include')) return 'include';
  if (v.startsWith('&')) return 'anchor';
  if (v.startsWith('*')) return 'alias';
  if (v.startsWith('"') || v.startsWith('\'')) return 'string';
  return 'string';
}

function indexForYamlArrayLine(model, lineNumber) {
  // Count preceding array items at same indent to infer index
  const cur = model.getLineContent(lineNumber);
  const indent = cur.match(/^\s*/)[0].length;
  let idx = 0;
  for (let i = lineNumber - 1; i >= 1; i--) {
    const t = model.getLineContent(i);
    const ind = t.match(/^\s*/)[0].length;
    if (ind < indent) break; // higher level
    if (ind === indent && t.trim().startsWith('- ')) idx++;
  }
  return `[${idx}]`;
}

// Context menu
function initContextMenu() {
  // Show custom HTML context menu only in E2E mode to keep native/Monaco menu for users
  const menu = document.getElementById('context-menu');
  if (!state.isE2E) {
    // Ensure hidden if not used
    if (menu) menu.classList.add('hidden');
    return;
  }
  const show = (e) => {
    e.preventDefault();
    menu.style.left = `${e.clientX}px`;
    menu.style.top = `${e.clientY}px`;
    menu.classList.remove('hidden');
  };
  const wrapper = document.getElementById('editor-container');
  if (wrapper) wrapper.addEventListener('contextmenu', show, { capture: true });
  editorContainer.addEventListener('contextmenu', show, { capture: true });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.classList.add('hidden'); });
  document.addEventListener('click', () => menu.classList.add('hidden'));
  menu.addEventListener('click', (e) => {
    const action = e.target?.getAttribute?.('data-action');
    if (!action) return;
    menu.classList.add('hidden');
    handleInsertAction(action);
  });
}

function registerMonacoContextActions() {
  if (!state.monaco || !state.editor) return;
  const actions = [
    { id: 'sz-insert-string', label: 'Insert String', action: () => handleInsertAction('insert-string') },
    { id: 'sz-insert-array', label: 'Insert Array', action: () => handleInsertAction('insert-array') },
    { id: 'sz-insert-scalar', label: 'Insert Scalar', action: () => handleInsertAction('insert-scalar') }
  ];
  for (const a of actions) {
    // Avoid duplicate registration
    try {
      state.editor.addAction({
        id: a.id,
        label: a.label,
        keybindings: [],
        precondition: undefined,
        keybindingContext: undefined,
        contextMenuGroupId: '9_cutcopypaste',
        contextMenuOrder: 9.1,
        run: a.action
      });
    } catch {}
  }
}

function handleInsertAction(action) {
  const editor = state.editor;
  if (!editor) return;
  const model = editor.getModel();
  const pos = editor.getPosition();
  const lang = state.tabs.find((t) => t.id === state.activeTabId)?.language || 'plaintext';

  const insertTextYaml = {
    'insert-string': ': ""',
    'insert-array': '- ',
    'insert-scalar': ': '
  };
  const insertTextJson = {
    'insert-string': '"key": ""',
    'insert-array': '"key": [\n  \n]',
    'insert-scalar': '"key": '
  };

  const text = lang === 'yaml' ? (insertTextYaml[action] || '') : (insertTextJson[action] || '');

  // YAML behaviors per spec
  if (lang === 'yaml') {
    if (action === 'insert-string') {
      editor.executeEdits('insert', [{
        range: new state.monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
        text,
        forceMoveMarkers: true
      }]);
      // Move cursor to beginning of line for key name input
      editor.setPosition({ lineNumber: pos.lineNumber, column: 1 });
      return;
    }
    if (action === 'insert-array') {
      // Insert an array item '- ' at current indent and place cursor on the line above for the array name
      const lineText = model.getLineContent(pos.lineNumber);
      const indent = lineText.match(/^\s*/)[0];
      editor.executeEdits('insert', [{
        range: new state.monaco.Range(pos.lineNumber, 1, pos.lineNumber, 1),
        text: `${indent}- `,
        forceMoveMarkers: true
      }]);
      // Ensure a line above exists; if at first line, insert a new line before
      if (pos.lineNumber === 1) {
        editor.executeEdits('insert', [{
          range: new state.monaco.Range(1, 1, 1, 1),
          text: '\n',
          forceMoveMarkers: true
        }]);
        editor.setPosition({ lineNumber: 1, column: 1 });
      } else {
        editor.setPosition({ lineNumber: pos.lineNumber - 1, column: 1 });
      }
      return;
    }
    if (action === 'insert-scalar') {
      editor.executeEdits('insert', [{
        range: new state.monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
        text,
        forceMoveMarkers: true
      }]);
      editor.setPosition({ lineNumber: pos.lineNumber, column: 1 });
      return;
    }
  }

  // JSON behaviors
  editor.executeEdits('insert', [{
    range: new state.monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
    text,
    forceMoveMarkers: true
  }]);
  if (lang === 'json') {
    // Place caret at the beginning of the inserted key
    const keyStartCol = pos.column + (action === 'insert-array' ? 2 : 2); // after opening quote
    editor.setPosition({ lineNumber: pos.lineNumber, column: keyStartCol });
  }
}

// Startup
(async function start() {
  await initSettings();
  // E2E test mode setup
  const env = (await (window.api.getEnvDetails ? window.api.getEnvDetails() : Promise.resolve({ E2E_TEST: false, LOG_LEVEL: 'silent' }))) || { E2E_TEST: false, LOG_LEVEL: 'silent' };
  if (env.E2E_TEST) {
    document.documentElement.setAttribute('data-e2e', '1');
  }
  initLogger(env.LOG_LEVEL);
  state.isE2E = !!env.E2E_TEST;
  await initMonaco();
  // Expose test hooks if in E2E mode
  if (env.E2E_TEST) {
    window.__test = {
      openFiles: (paths) => openFiles(paths),
      setTheme: (t) => applyTheme(t),
      getModelValue: () => state.editor?.getValue?.() || '',
      setZoom: (size) => state.editor?.updateOptions?.({ fontSize: size }),
      openContent: (name, language, content) => newTabFromContent(name, null, language, content),
      getLineLabel: (line) => {
        const m = state.editor?.getModel?.();
        return m ? typeLabelForLine(m, line) : '';
      },
      getLineLabels: (count) => {
        const rows = Array.from(document.querySelectorAll('#type-overlay .type-row'));
        const labels = rows.slice(0, count).map((r) => (r.textContent || '').trim());
        if (labels.length >= count) return labels;
        const model = state.editor?.getModel?.();
        const max = Math.min(count, model ? model.getLineCount() : count);
        for (let i = labels.length + 1; i <= max; i++) {
          labels.push(state.lineTypeMap.get(i) || getLineType(model, i) || '');
        }
        return labels;
      },
      getFoldableLines: () => {
        const e = state.editor; const m = e?.getModel?.();
        const lang = state.tabs.find((t) => t.id === state.activeTabId)?.language || 'plaintext';
        if (!m) return [];
        const out = [];
        const max = m.getLineCount();
        for (let i = 1; i <= max; i++) if (isFoldableLine(m, i, lang)) out.push(i);
        return out;
      },
      hasAction: (id) => {
        try { return !!state.editor?.getAction?.(id); } catch { return false; }
      },
      runAction: async (id) => {
        try { const a = state.editor?.getAction?.(id); if (!a) return false; await a.run(); return true; } catch { return false; }
      },
      getLogs: () => loggerBuffer.slice(),
      foldAll: () => state.editor?.trigger('test', 'editor.foldAll'),
      unfoldAll: () => state.editor?.trigger('test', 'editor.unfoldAll')
      , reloadUI: () => { scheduleStackAndRecalc(); rebuildAstTypeMap(); }
    };
  }
})();

function updateButtonsUI() {
  const hasActive = !!state.activeTabId;
  const tab = hasActive ? state.tabs.find((t) => t.id === state.activeTabId) : null;
  // Open always enabled
  btnOpen.disabled = false;
  // Save enabled only if active tab with path and dirty
  btnSave.disabled = !(tab && tab.path && tab.dirty);
  // Save As enabled only if there is an active tab
  btnSaveAs.disabled = !hasActive;
}

// Lightweight logger (disabled by default, ring buffer for tests)
let loggerLevel = 0; // 0=silent,1=error,2=warn,3=info,4=debug
const loggerBuffer = [];
function initLogger(level) {
  const map = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };
  loggerLevel = map[String(level || 'silent').toLowerCase()] ?? 0;
  log.debug('Logger initialized at level', level);
}
const log = {
  error: (...a) => { if (loggerLevel >= 1) { loggerBuffer.push(['error', Date.now(), a]); console.error('[Structzilla]', ...a); } },
  warn:  (...a) => { if (loggerLevel >= 2) { loggerBuffer.push(['warn', Date.now(), a]); console.warn('[Structzilla]', ...a); } },
  info:  (...a) => { if (loggerLevel >= 3) { loggerBuffer.push(['info', Date.now(), a]); console.info('[Structzilla]', ...a); } },
  debug: (...a) => { if (loggerLevel >= 4) { loggerBuffer.push(['debug', Date.now(), a]); console.debug('[Structzilla]', ...a); } }
};

let comboScheduled = false;
function scheduleStackAndRecalc() {
  if (comboScheduled) return;
  comboScheduled = true;
  requestAnimationFrame(() => {
    comboScheduled = false;
    stackGutterLabels();
    recalcGutterWidth();
    enhanceLineNumbers();
    updateNumberColumnWidth();
    renderFoldOverlay();
  });
}

function updateNumberColumnWidth() {
  try {
    const model = state.editor?.getModel?.();
    if (!model) return;
    const digits = String(model.getLineCount()).length;
    const sampleEl = document.querySelector('.monaco-editor .margin .line-numbers');
    if (!sampleEl) return;
    const cs = getComputedStyle(sampleEl);
    const probe = document.createElement('span');
    probe.textContent = '9'.repeat(digits + 1);
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    probe.style.whiteSpace = 'nowrap';
    probe.style.fontFamily = cs.fontFamily;
    probe.style.fontSize = cs.fontSize;
    probe.style.fontWeight = cs.fontWeight;
    document.body.appendChild(probe);
    const px = Math.ceil(probe.getBoundingClientRect().width);
    document.body.removeChild(probe);
    document.documentElement.style.setProperty('--num-w-px', `${px}px`);
  } catch {}
}
