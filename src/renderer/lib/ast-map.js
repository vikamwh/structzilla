const jsonc = require('jsonc-parser');

function buildJsonTypeMap(model) {
  const text = model.getValue();
  let root;
  try {
    root = jsonc.parseTree(text);
  } catch (_) {
    return new Map();
  }
  if (!root) return new Map();

  const map = new Map();

  const add = (offset, label) => {
    try {
      const pos = model.getPositionAt(offset);
      const line = pos.lineNumber;
      // prefer first label; don't overwrite specific array index labels
      if (!map.has(line)) map.set(line, label);
    } catch (_) {}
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
      if (Array.isArray(node.children)) {
        node.children.forEach((child, idx) => {
          const lbl = nodeTypeLabel(child);
          if (lbl) add(child.offset, `[${idx}] ${lbl}`);
        });
      }
    } else if (t === 'property') {
      // label value node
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
}

module.exports = { buildJsonTypeMap };

