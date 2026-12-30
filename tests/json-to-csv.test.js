'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('jsonToCsv: turns an array of objects into CSV with a header row', () => {
  const input = JSON.stringify([
    { name: 'Ada', role: 'Engineer' },
    { name: 'Grace', role: 'Admiral' }
  ]);
  const result = core.jsonToCsv(input);
  assert.equal(result.ok, true);
  assert.equal(result.output, 'name,role\nAda,Engineer\nGrace,Admiral');
});

test('jsonToCsv: flattens nested objects with dot keys and keeps a union of columns', () => {
  const input = JSON.stringify([
    { name: 'Ada', contact: { email: 'ada@example.com', phone: '123' }, tags: ['math', 'code'], active: true },
    { name: 'Grace', contact: { email: 'grace@example.com' }, tags: [], active: false, note: null }
  ]);
  const result = core.jsonToCsv(input);
  assert.equal(result.ok, true);
  const lines = result.output.split('\n');
  assert.equal(lines[0], 'name,contact.email,contact.phone,tags,active,note');
  assert.equal(lines[1], 'Ada,ada@example.com,123,"[""math"",""code""]",true,');
  assert.equal(lines[2], 'Grace,grace@example.com,,[]' + ',false,');
});

test('jsonToCsv: quotes cells that contain the delimiter, quotes or newlines', () => {
  const input = JSON.stringify([{ a: 'x,y', b: 'say "hi"', c: 'line1\nline2' }]);
  const result = core.jsonToCsv(input);
  assert.equal(result.ok, true);
  assert.equal(result.output, 'a,b,c\n"x,y","say ""hi""","line1\nline2"');
});

test('jsonToCsv: supports a single object at the top level', () => {
  const result = core.jsonToCsv('{"name":"Ada","age":36}');
  assert.equal(result.ok, true);
  assert.equal(result.output, 'name,age\nAda,36');
});

test('jsonToCsv: respects the delimiter and header options', () => {
  const input = JSON.stringify([{ a: 1, b: 2 }, { a: 3, b: 4 }]);
  assert.equal(core.jsonToCsv(input, { delimiter: ';' }).output, 'a;b\n1;2\n3;4');
  assert.equal(core.jsonToCsv(input, { delimiter: '\t' }).output, 'a\tb\n1\t2\n3\t4');
  assert.equal(core.jsonToCsv(input, { header: false }).output, '1,2\n3,4');
});

test('jsonToCsv: an empty nested object becomes {} and a nested array stays JSON', () => {
  const input = JSON.stringify([{ id: 1, meta: {}, items: [{ sku: 'A' }] }]);
  const result = core.jsonToCsv(input);
  assert.equal(result.ok, true);
  assert.equal(result.output, 'id,meta,items\n1,{},"[{""sku"":""A""}]"');
});

test('jsonToCsv: reports bad JSON with the line number', () => {
  const result = core.jsonToCsv('[\n  {"a": 1},\n  {"a": }\n]');
  assert.equal(result.ok, false);
  assert.match(result.error, /Invalid JSON on line 3/);
});

test('jsonToCsv: rejects empty arrays, non-object items and empty input', () => {
  assert.equal(core.jsonToCsv('[]').ok, false);
  assert.match(core.jsonToCsv('[]').error, /empty/i);

  const mixed = core.jsonToCsv('[{"a":1}, "oops"]');
  assert.equal(mixed.ok, false);
  assert.match(mixed.error, /Item 2 in the array is not an object/);

  assert.equal(core.jsonToCsv('   ').ok, false);
  assert.match(core.jsonToCsv('').error, /Paste some JSON/);

  assert.equal(core.jsonToCsv('42').ok, false);
  assert.equal(core.jsonToCsv('{}').ok, false);
});

test('jsonToCsv: rejects an invalid delimiter', () => {
  const result = core.jsonToCsv('[{"a":1}]', { delimiter: '""' });
  assert.equal(result.ok, false);
  assert.match(result.error, /Delimiter must be one character/);
});
