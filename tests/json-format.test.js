'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('jsonFormat: pretty prints with two spaces by default', () => {
  const result = core.jsonFormat('{"a":1,"b":[true,null]}');
  assert.equal(result.ok, true);
  assert.equal(result.output, '{\n  "a": 1,\n  "b": [\n    true,\n    null\n  ]\n}');
});

test('jsonFormat: supports another indent width', () => {
  const result = core.jsonFormat('{"a":1}', { indent: 4 });
  assert.equal(result.ok, true);
  assert.equal(result.output, '{\n    "a": 1\n}');
});

test('jsonFormat: minify removes all extra whitespace', () => {
  const input = '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}\n';
  const result = core.jsonFormat(input, { minify: true });
  assert.equal(result.ok, true);
  assert.equal(result.output, '{"a":1,"b":[2,3]}');
});

test('jsonFormat: accepts any valid JSON value, including null and a bare string', () => {
  assert.equal(core.jsonFormat('null').output, 'null');
  assert.equal(core.jsonFormat('"hi"').output, '"hi"');
  assert.equal(core.jsonFormat('0').output, '0');
});

test('jsonFormat: bad JSON gives an error with the line and column', () => {
  const result = core.jsonFormat('{\n  "a": 1,\n  "b": }\n}');
  assert.equal(result.ok, false);
  assert.match(result.error, /^Invalid JSON on line 3, column 8: /);
  assert.match(result.error, /Invalid JSON/);
});

test('jsonFormat: a trailing comma points at its line', () => {
  const result = core.jsonFormat('[1, 2,\n]');
  assert.equal(result.ok, false);
  assert.match(result.error, /line 2/);
});

test('jsonFormat: an error on line 1 still names the line', () => {
  const result = core.jsonFormat('{bad}');
  assert.equal(result.ok, false);
  assert.match(result.error, /line 1/);
});

test('jsonFormat: empty input asks for JSON', () => {
  const result = core.jsonFormat('   ');
  assert.equal(result.ok, false);
  assert.match(result.error, /Paste some JSON first/);
});
