const { contextBridge, ipcRenderer } = require('electron');
let YAML;
try { YAML = require('yaml'); } catch { YAML = null; }

const isE2E = !!process.env.E2E_TEST;
const logLevel = process.env.STRUCTZILLA_LOG_LEVEL || 'silent';

contextBridge.exposeInMainWorld('api', {
  readFile: (path) => ipcRenderer.invoke('read-file', path),
  writeFile: (path, content) => ipcRenderer.invoke('write-file', path, content),
  showSaveDialog: (suggestedPath) => ipcRenderer.invoke('show-save-dialog', suggestedPath),
  showOpenDialog: () => ipcRenderer.invoke('show-open-dialog'),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  setSettings: (settings) => ipcRenderer.invoke('set-settings', settings),
  getRecentFiles: () => ipcRenderer.invoke('get-recent-files'),
  clearRecentFiles: () => ipcRenderer.invoke('clear-recent-files'),
  getVersion: () => ipcRenderer.invoke('get-version'),

  onOpenFiles: (cb) => ipcRenderer.on('open-files', (_e, files) => cb(files)),
  onThemeChanged: (cb) => ipcRenderer.on('theme-changed', (_e, theme) => cb(theme)),
  onOpenSettings: (cb) => ipcRenderer.on('open-settings', () => cb()),
  onOpenAbout: (cb) => ipcRenderer.on('open-about', () => cb()),

  // Env info for testing
  getEnv: async () => ({ E2E_TEST: isE2E })
  ,
  getEnvDetails: async () => ({ E2E_TEST: isE2E, LOG_LEVEL: logLevel })
  ,
  buildYamlTypeMap: (text) => {
    if (!YAML || typeof text !== 'string') return [];
    try {
      const doc = YAML.parseDocument(text, { version: '1.2', keepCstNodes: true, keepNodeTypes: true });
      const lines = text.split(/\r?\n/);
      const offsetToLine = (offset) => {
        let acc = 0;
        for (let i = 0; i < lines.length; i++) {
          const len = lines[i].length + 1; // +1 for newline (approx)
          if (acc + len > offset) return i + 1;
          acc += len;
        }
        return lines.length;
      };
      const res = new Map();
      const add = (offset, label) => {
        const ln = offsetToLine(offset);
        if (!res.has(ln)) res.set(ln, label);
      };
      const typeOfNode = (n) => {
        if (!n) return '';
        if (n instanceof YAML.Alias || n.type === 'ALIAS') return 'alias';
        if (n instanceof YAML.YAMLMap || n.type === 'MAP') return 'object';
        if (n instanceof YAML.YAMLSeq || n.type === 'SEQ') return 'array';
        // Scalars and tagged scalars
        if (n && typeof n === 'object' && 'value' in n) {
          const v = n.value;
          if (typeof v === 'boolean') return 'boolean';
          if (typeof v === 'number') return 'number';
          if (v === null) return 'null';
          return 'string';
        }
        return '';
      };
      const visitNode = (n) => {
        if (!n) return;
        if (n instanceof YAML.YAMLMap || n.type === 'MAP') {
          const pairs = Array.isArray(n.items) ? n.items : (Array.isArray(n.pairs) ? n.pairs : []);
          for (const pair of pairs) {
            if (!pair) continue;
            const val = pair.value;
            const lbl = typeOfNode(val);
            // place label on the key line (e.g., 'list:' -> 'array', 'window:' -> 'object')
            const keyRange = pair.key && (pair.key.range || (pair.key.cstNode && pair.key.cstNode.range));
            let keyStart = Array.isArray(keyRange) ? keyRange[0] : (keyRange && keyRange.start) || 0;
            if (!keyStart) {
              const vRange = val && (val.range || (val.cstNode && val.cstNode.range));
              keyStart = Array.isArray(vRange) ? vRange[0] : (vRange && vRange.start) || (pair.range && pair.range[0]) || 0;
            }
            if (lbl) add(keyStart, lbl);
            visitNode(val);
          }
        } else if (n instanceof YAML.YAMLSeq || n.type === 'SEQ') {
          const items = Array.isArray(n.items) ? n.items : [];
          items.forEach((it, idx) => {
            const node = it && (it.value ?? it);
            const itemRange = (it && (it.range || (it.cstNode && it.cstNode.range))) || (node && (node.range || (node.cstNode && node.cstNode.range)));
            const start = Array.isArray(itemRange) ? itemRange[0] : (itemRange && itemRange.start) || 0;
            const lbl = typeOfNode(node);
            if (lbl) add(start, `[${idx}] ${lbl}`);
            visitNode(node);
          });
        } else {
          // scalars / alias: label at node start
          const range = n.range || (n.cstNode && n.cstNode.range) || null;
          const start = Array.isArray(range) ? range[0] : (range && range.start) || 0;
          const lbl = typeOfNode(n);
          if (lbl) add(start, lbl);
        }
      };
      const root = doc && doc.contents;
      if (root) visitNode(root);
      return Array.from(res.entries());
    } catch {
      return [];
    }
  }
});
