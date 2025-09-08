const path = require('path');
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const { _electron: electron } = require('playwright');

test.describe.configure({ mode: 'serial' });

test('app launches and shows header', async () => {
  test.setTimeout(20000);
  const app = await electron.launch({
    args: ['.'],
    env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1', NODE_ENV: 'test' }
  });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('[data-testid="title"]'));
  await expect(win.locator('[data-testid="title"]')).toHaveText('Structzilla');
  await app.close();
});

test('open demo.yaml via test hook creates a tab', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  // Wait for test hooks to be available
  await win.waitForFunction(() => !!window.__test && typeof window.__test.openFiles === 'function');
  // Ensure Monaco/editor is ready
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  const demoPath = path.resolve(__dirname, '../../resources/demo/demo.yaml');
  const demoContent = fs.readFileSync(demoPath, 'utf8');
  await win.evaluate(({ name, lang, content }) => window.__test.openContent(name, lang, content), { name: 'demo.yaml', lang: 'yaml', content: demoContent });
  await win.locator('.tab').first().waitFor({ state: 'visible', timeout: 10000 });
  await expect(win.locator('.tab')).toContainText('demo.yaml');
  await app.close();
});

test('context menu insert string (YAML)', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!window.__test && !!document.querySelector('.monaco-editor'));
  const demoPath = path.resolve(__dirname, '../../resources/demo/demo.yaml');
  const demoContent = fs.readFileSync(demoPath, 'utf8');
  await win.evaluate(({ name, lang, content }) => window.__test.openContent(name, lang, content), { name: 'demo.yaml', lang: 'yaml', content: demoContent });
  const editor = win.locator('[data-testid="editor"]');
  await editor.click();
  // Ensure context menu visible (force deterministic placement)
  await win.evaluate(() => {
    const m = document.getElementById('context-menu');
    m.style.left = '120px';
    m.style.top = '120px';
    m.classList.remove('hidden');
  });
  await win.locator('[data-testid="ctx-insert-string"]').click();
  const value = await win.evaluate(() => window.__test.getModelValue());
  expect(value.includes(': ""')).toBeTruthy();
  await app.close();
});

test('context menu insert array and scalar (YAML)', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  await win.evaluate(() => window.__test.openContent('arr.yaml', 'yaml', 'root:\n'));
  const editor = win.locator('[data-testid="editor"]');
  await editor.click();
  // Force menu visible
  await win.evaluate(() => { const m = document.getElementById('context-menu'); m.style.left='120px'; m.style.top='120px'; m.classList.remove('hidden'); });
  await win.locator('[data-testid="ctx-insert-array"]').click();
  let value = await win.evaluate(() => window.__test.getModelValue());
  expect(value.includes('- ')).toBeTruthy();
  // Scalar insert
  await win.evaluate(() => { const m = document.getElementById('context-menu'); m.classList.remove('hidden'); });
  await win.locator('[data-testid="ctx-insert-scalar"]').click();
  value = await win.evaluate(() => window.__test.getModelValue());
  expect(value.includes(': ')).toBeTruthy();
  await app.close();
});

test('zoom via hook changes editor font size', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  await win.evaluate(() => window.__test.setZoom(18));
  const size = await win.evaluate(() => {
    const e = window.monaco.editor.getEditors()[0];
    return e.getOption(window.monaco.editor.EditorOption.fontSize);
  });
  expect(size).toBe(18);
  await app.close();
});

test('tabs: open two files and switch', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  await win.evaluate(() => {
    window.__test.openContent('a.yaml', 'yaml', 'a: 1\n');
    window.__test.openContent('b.json', 'json', '{\n  "x": 1\n}\n');
  });
  await expect(win.locator('.tab')).toHaveCount(2);
  // Click second tab
  await win.locator('.tab').nth(1).click();
  const text = await win.evaluate(() => window.__test.getModelValue());
  expect(text.includes('"x": 1')).toBeTruthy();
  await app.close();
});

test('file history records written files', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  const tmp = require('path').resolve(__dirname, '../.tmp/test-history.yaml');
  require('fs').mkdirSync(require('path').dirname(tmp), { recursive: true });
  const list = await win.evaluate(async (p) => {
    await window.api.writeFile(p, 'a: 1\n');
    const arr = await window.api.getRecentFiles();
    return arr;
  }, tmp);
  expect(Array.isArray(list)).toBeTruthy();
  expect(list.some(x => x.endsWith('test-history.yaml'))).toBeTruthy();
  await app.close();
});

test('settings dialog and theme switch to dark', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.locator('[data-testid="btn-settings"]').click();
  await expect(win.locator('[data-testid="settings-dialog"]')).toBeVisible();
  // Use hook for determinism
  await win.evaluate(() => window.__test.setTheme('dark'));
  const theme = await win.evaluate(() => document.documentElement.getAttribute('data-theme'));
  expect(theme).toBe('dark');
  const bg = await win.evaluate(() => {
    const el = document.querySelector('.monaco-editor .monaco-editor-background') || document.querySelector('.monaco-editor');
    return el ? getComputedStyle(el).backgroundColor : '';
  });
  // Expect dark-ish background (not white)
  expect(bg).not.toMatch(/rgb\(255,\s*255,\s*255\)/);
  await app.close();
});

test.describe('visual', () => {
  test('initial light', async ({}, testInfo) => {
    test.setTimeout(20000);
    const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', STRUCTZILLA_LOG_LEVEL: 'info', ELECTRON_DISABLE_GPU: '1' } });
    const win = await app.firstWindow();
    await win.waitForFunction(() => !!window.__test);
    // Force light theme
    await win.evaluate(() => window.__test.setTheme('light'));
    await win.waitForTimeout(300);
    await expect(win).toHaveScreenshot('light-initial.png', { maxDiffPixelRatio: 0.02 });
    await app.close();
  });

  test('initial dark', async () => {
    test.setTimeout(30000);
    const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', STRUCTZILLA_LOG_LEVEL: 'info', ELECTRON_DISABLE_GPU: '1' } });
    const win = await app.firstWindow();
    await win.waitForFunction(() => !!window.__test);
    await win.evaluate(() => window.__test.setTheme('dark'));
    await win.waitForTimeout(600);
    await expect(win).toHaveScreenshot('dark-initial.png', { maxDiffPixelRatio: 0.02 });
    await app.close();
  });
});

test('folding collapsed and expanded screenshots (YAML)', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', STRUCTZILLA_LOG_LEVEL: 'info', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  const content = 'root:\n  section:\n    a: 1\n    b: 2\n  arr:\n    - 1\n    - 2\n';
  await win.evaluate((txt) => window.__test.openContent('fold.yaml', 'yaml', txt), content);
  await win.evaluate(() => window.__test.foldAll());
  await expect(win).toHaveScreenshot('folding-collapsed.png', { maxDiffPixelRatio: 0.02 });
  await win.evaluate(() => window.__test.unfoldAll());
  await expect(win).toHaveScreenshot('folding-expanded.png', { maxDiffPixelRatio: 0.02 });
  await app.close();
});

test('buttons disabled/enabled states respond to editor activity', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));

  // Initially: save disabled, saveas disabled (no tab)
  await expect(win.locator('#btn-save')).toBeDisabled();
  await expect(win.locator('#btn-saveas')).toBeDisabled();

  // Open content via hook (creates a tab)
  await win.evaluate(() => window.__test.openContent('tmp.yaml', 'yaml', 'root:\n  key: "x"\n'));
  await expect(win.locator('#btn-saveas')).toBeEnabled();
  await expect(win.locator('#btn-save')).toBeDisabled();

  // Modify editor content to set dirty=true
  await win.evaluate(() => {
    const ed = document.querySelector('.monaco-editor');
    // change via API
    const e = window.monaco.editor.getEditors()[0];
    const m = e.getModel();
    m.setValue(m.getValue() + '\n');
  });
  // Save still disabled because there is no path yet
  await expect(win.locator('#btn-save')).toBeDisabled();
  await app.close();
});

test('view reload does not clear editor content', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  await win.evaluate(() => window.__test.openContent('tmp.yaml', 'yaml', 'root:\n  a: 1\n'));
  await win.evaluate(() => {
    const e = window.monaco.editor.getEditors()[0];
    const m = e.getModel();
    m.setValue(m.getValue() + '  b: 2\n');
  });
  const before = await win.evaluate(() => window.__test.getModelValue());
  await win.evaluate(() => window.__test.reloadUI());
  const after = await win.evaluate(() => window.__test.getModelValue());
  expect(after).toBe(before);
  await app.close();
});

test('gutter shows YAML types and indices', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  const yaml = 'root:\n  arr:\n    - 1\n    - 2\n  key: "x"\n';
  await win.evaluate((content) => window.__test.openContent('sample.yaml', 'yaml', content), yaml);
  await win.evaluate(() => window.__test.reloadUI());
  // Check types via overlay rows (not in number gutter)
  await win.waitForFunction(() => document.querySelectorAll('#type-overlay .type-row').length > 0);
  const overlayTexts = await win.evaluate(() => Array.from(document.querySelectorAll('#type-overlay .type-row')).slice(0, 20).map(e => e.textContent.trim()));
  const hasObject = overlayTexts.some(t => t.includes('object'));
  const hasIndex0Number = overlayTexts.some(t => t.includes('[0] number'));
  const hasIndex1Number = overlayTexts.some(t => t.includes('[1] number'));
  const hasString = overlayTexts.some(t => t.includes('string'));
  expect(hasObject && hasIndex0Number && hasIndex1Number && hasString).toBeTruthy();
  // Layout: margin right edge must be left of code area
  const [mRight, vLeft] = await win.evaluate(() => {
    const margin = document.querySelector('.monaco-editor .margin');
    const view = document.querySelector('.monaco-editor .view-lines');
    const mb = margin.getBoundingClientRect();
    const vb = view.getBoundingClientRect();
    return [mb.right, vb.left];
  });
  console.log('layout mRight=', mRight, ' vLeft=', vLeft);
  // No overlap: margin right must be <= code view left
  expect(mRight <= vLeft).toBeTruthy();
  // Nummern-Spaltenbreite konsistent (mehrere Zeilen) und rechte Kante gleich
  const widths = await win.evaluate(() => {
    const cells = Array.from(document.querySelectorAll('.monaco-editor .margin .line-numbers .ln-num'));
    return cells.slice(0, 8).map(el => Math.round(el.getBoundingClientRect().width));
  });
  const minW = Math.min(...widths), maxW = Math.max(...widths);
  expect(maxW - minW <= 1).toBeTruthy();
  // Typ-Overlay ist rechts der Nummernspalte (dekorationsLeft)
  const overlayLeftOK = await win.evaluate(() => {
    const overlay = document.getElementById('type-overlay');
    const ln = document.querySelector('.monaco-editor .margin .line-numbers');
    if (!overlay || !ln) return false;
    const o = overlay.getBoundingClientRect();
    const r = ln.getBoundingClientRect();
    return Math.round(o.left) >= Math.round(r.right + 10); // mindestens 10px Abstand
  });
  expect(overlayLeftOK).toBeTruthy();
  // Typ-Gutter vorhanden (Overlay-Container)
  const typeRowsBefore = await win.evaluate(() => document.querySelectorAll('#type-overlay .type-row').length);
  expect(typeRowsBefore).toBeGreaterThan(0);
  // Nach mehrfacher Cursorbewegung weiterhin gestapelt
  await win.evaluate(() => {
    const e = window.monaco.editor.getEditors()[0];
    for (let i = 1; i <= 5; i++) e.setPosition({ lineNumber: i, column: 1 });
  });
  const typeRowsAfter = await win.evaluate(() => document.querySelectorAll('#type-overlay .type-row').length);
  expect(typeRowsAfter).toBeGreaterThan(0);
  // Es gibt einen sichtbaren Abstand zwischen Typ-Overlay (rechts) und Codebereich (links)
  const spacingOK = await win.evaluate(() => {
    const overlay = document.getElementById('type-overlay');
    const view = document.querySelector('.monaco-editor .view-lines');
    if (!overlay || !view) return false;
    const o = overlay.getBoundingClientRect();
    const v = view.getBoundingClientRect();
    return Math.round(v.left - o.right) >= 8; // mindestens 8px Abstand
  });
  expect(spacingOK).toBeTruthy();
  await app.close();
});

test('gutter shows JSON types', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  const json = '{\n  "a": 1,\n  "b": [\n    1,\n    2\n  ],\n  "c": {\n    "d": "x"\n  }\n}\n';
  await win.evaluate((content) => window.__test.openContent('sample.json', 'json', content), json);
  const labels = await win.evaluate(() => window.__test.getLineLabels(12));
  console.log('JSON labels:', labels);
  const hasObject = labels.some(x => x.includes('object'));
  const hasArray = labels.some(x => x.includes('array'));
  const hasNumber = labels.some(x => x.includes('number'));
  const hasString = labels.some(x => x.includes('string'));
  expect(hasObject && hasArray && hasNumber && hasString).toBeTruthy();
  await app.close();
});

test('demo.yaml: no array index on nested mapping keys', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  const demoPath = path.resolve(__dirname, '../../resources/demo/demo.yaml');
  const demoContent = fs.readFileSync(demoPath, 'utf8');
  await win.evaluate(({ name, lang, content }) => window.__test.openContent(name, lang, content), { name: 'demo.yaml', lang: 'yaml', content: demoContent });
  // Find the line number for the key: name: "Alternate"
  const lineInfo = await win.evaluate(() => {
    const e = window.monaco.editor.getEditors()[0];
    const m = e.getModel();
    for (let i = 1; i <= m.getLineCount(); i++) {
      const t = m.getLineContent(i);
      if (/^\s*name:\s*"Alternate"/.test(t)) return i;
    }
    return -1;
  });
  expect(lineInfo).toBeGreaterThan(0);
  const label = await win.evaluate((ln) => window.__test.getLineLabel(ln), lineInfo);
  // Should be a plain type (string), not an indexed array item
  expect(label.includes('[')).toBeFalsy();
  expect(label).toBe('string');
  await app.close();
});

test('fold controls render in code area (right of types)', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  await win.evaluate(() => window.__test.openContent('fold.yaml', 'yaml', 'root:\n  obj:\n    a: 1\n    b: 2\n'));
  await win.waitForFunction(() => document.querySelectorAll('#fold-overlay .fold-btn').length > 0);
  // Measure positions
  const [overlayRight, viewLeft, iconMinLeft] = await win.evaluate(() => {
    const overlay = document.getElementById('type-overlay');
    const view = document.querySelector('.monaco-editor .view-lines');
    const o = overlay.getBoundingClientRect();
    const v = view.getBoundingClientRect();
    // use custom fold overlay icons
    const icons = Array.from(document.querySelectorAll('#fold-overlay .fold-btn'));
    const lefts = icons.map(el => el.getBoundingClientRect().left);
    const minLeft = lefts.length ? Math.min(...lefts) : v.left; // if not found, assume at view left
    return [Math.round(o.right), Math.round(v.left), Math.round(minLeft)];
  });
  // Fold icons should be to the right of the type overlay and not overlap it
  expect(iconMinLeft >= overlayRight).toBeTruthy();
  await app.close();
});

test('fold icons presence/absence on demo.yaml lines', async () => {
  const app = await electron.launch({ args: ['.'], env: { ...process.env, E2E_TEST: '1', ELECTRON_DISABLE_GPU: '1' } });
  const win = await app.firstWindow();
  await win.waitForFunction(() => !!document.querySelector('.monaco-editor'));
  const demoPath = path.resolve(__dirname, '../../resources/demo/demo.yaml');
  const demoContent = fs.readFileSync(demoPath, 'utf8');
  await win.evaluate(({ name, lang, content }) => window.__test.openContent(name, lang, content), { name: 'demo.yaml', lang: 'yaml', content: demoContent });
  const linesWithIcons = await win.evaluate(() => window.__test.getFoldableLines());
  // Fold on defaults (3), profiles (11), alt item (13), include_examples (20), list (24)
  expect(linesWithIcons).toEqual(expect.arrayContaining([3, 11, 13, 20, 24]));
  // No fold on simple items (12 '*defaults', 21/22 includes, 25/26 strings)
  expect(linesWithIcons).toEqual(expect.not.arrayContaining([12, 21, 22, 25, 26]));
  await app.close();
});
