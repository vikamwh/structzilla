// Pure logic helpers for unit tests and reuse

function detectLanguageByExt(filePath) {
  if (!filePath) return 'plaintext';
  const m = String(filePath).toLowerCase().match(/\.([a-z0-9]+)$/);
  const ext = m ? m[1] : '';
  if (ext === 'json') return 'json';
  if (ext === 'yaml' || ext === 'yml') return 'yaml';
  return 'plaintext';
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

// For unit tests: take lines array and return index token like "[2]" for a list item line
function indexForYamlArrayLineFromLines(lines, lineNumber) {
  const current = lines[lineNumber - 1] || '';
  const indent = (current.match(/^\s*/) || [''])[0].length;
  let idx = 0;
  for (let i = lineNumber - 1; i >= 1; i--) {
    const t = lines[i - 1] || '';
    const ind = (t.match(/^\s*/) || [''])[0].length;
    if (ind < indent) break;
    if (ind === indent && t.trim().startsWith('- ')) idx++;
  }
  return `[${idx}]`;
}

// Heuristic JSON line value type extraction from a single line
function jsonLineValueType(line) {
  const text = String(line || '').trim();
  if (!text) return '';
  if (text.endsWith('{') || text === '{' || /:\s*\{\s*$/.test(text)) return 'object';
  if (text.endsWith('[') || text === '[' || /:\s*\[\s*$/.test(text)) return 'array';
  const m = text.match(/:\s*(true|false|null|\d+(?:\.\d+)?|".*?")/);
  if (!m) return '';
  const v = m[1];
  if (v === 'true' || v === 'false') return 'boolean';
  if (v === 'null') return 'null';
  if (v.startsWith('"')) return 'string';
  return 'number';
}

module.exports = {
  detectLanguageByExt,
  guessYamlType,
  indexForYamlArrayLineFromLines,
  jsonLineValueType
};

