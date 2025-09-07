import { describe, it, expect } from 'vitest';
import types from '../../src/renderer/lib/types.js';
const {
  detectLanguageByExt,
  guessYamlType,
  indexForYamlArrayLineFromLines,
  jsonLineValueType
} = types;

describe('detectLanguageByExt', () => {
  it('detects json', () => {
    expect(detectLanguageByExt('file.json')).toBe('json');
  });
  it('detects yaml/yml', () => {
    expect(detectLanguageByExt('file.yaml')).toBe('yaml');
    expect(detectLanguageByExt('file.yml')).toBe('yaml');
  });
  it('fallback plaintext', () => {
    expect(detectLanguageByExt('file.txt')).toBe('plaintext');
  });
});

describe('guessYamlType', () => {
  it('booleans', () => {
    expect(guessYamlType('true')).toBe('boolean');
    expect(guessYamlType('false')).toBe('boolean');
  });
  it('numbers', () => {
    expect(guessYamlType('42')).toBe('number');
    expect(guessYamlType('3.14')).toBe('number');
  });
  it('structures', () => {
    expect(guessYamlType('[1,2]')).toBe('array');
    expect(guessYamlType('{a:1}')).toBe('object');
  });
  it('anchors, aliases, include', () => {
    expect(guessYamlType('&name obj')).toBe('anchor');
    expect(guessYamlType('*name')).toBe('alias');
    expect(guessYamlType('!include ./a.yaml')).toBe('include');
  });
  it('strings', () => {
    expect(guessYamlType('"x"')).toBe('string');
    expect(guessYamlType('|')).toBe('string');
    expect(guessYamlType('>')).toBe('string');
  });
});

describe('indexForYamlArrayLineFromLines', () => {
  it('counts siblings with same indent', () => {
    const lines = [
      'list:',
      '  - a',
      '  - b',
      '  - c'
    ];
    expect(indexForYamlArrayLineFromLines(lines, 2)).toBe('[0]');
    expect(indexForYamlArrayLineFromLines(lines, 3)).toBe('[1]');
    expect(indexForYamlArrayLineFromLines(lines, 4)).toBe('[2]');
  });
});

describe('jsonLineValueType', () => {
  it('detects basic types on line', () => {
    expect(jsonLineValueType('  "a": 1,')).toBe('number');
    expect(jsonLineValueType('  "a": "x"')).toBe('string');
    expect(jsonLineValueType('  "a": true')).toBe('boolean');
    expect(jsonLineValueType('  "a": null')).toBe('null');
    expect(jsonLineValueType('  "a": {')).toBe('object');
    expect(jsonLineValueType('  "a": [')).toBe('array');
  });
});
