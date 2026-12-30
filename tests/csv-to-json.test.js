'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('csvToJson: uses the header row and keeps values as strings', () => {
  const result = core.csvToJson('name,role\nAda,Engineer\nGrace,Admiral');
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(result.output), [
    { name: 'Ada', role: 'Engineer' },
    { name: 'Grace', role: 'Admiral' }
  ]);
});

test('csvToJson: handles commas and doubled quotes inside quoted fields', () => {
  const csv = [
    'name,note,price',
    'Ada,"Loves math, code and CSV",10',
    'Grace,"Said ""hello, world""",20'
  ].join('\n');
  const result = core.csvToJson(csv);
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(result.output), [
    { name: 'Ada', note: 'Loves math, code and CSV', price: '10' },
    { name: 'Grace', note: 'Said "hello, world"', price: '20' }
  ]);
});

test('csvToJson: keeps line breaks inside quoted fields', () => {
  const result = core.csvToJson('a,b\n"line one\nline two",2\n');
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(result.output), [
    { a: 'line one\nline two', b: '2' }
  ]);
});

test('csvToJson: handles CRLF line endings, a byte order mark and trailing blank lines', () => {
  const result = core.csvToJson('\uFEFFa,b\r\n1,2\r\n\r\n');
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(result.output), [{ a: '1', b: '2' }]);
});

test('csvToJson: fills missing cells and gives extra cells their own column on every row', () => {
  const result = core.csvToJson('a,b\n1\n2,3,4');
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(result.output), [
    { a: '1', b: '', column_3: '' },
    { a: '2', b: '3', column_3: '4' }
  ]);
});

test('csvToJson: renames empty and duplicate column names', () => {
  const result = core.csvToJson('a,,a\n1,2,3');
  assert.equal(result.ok, true);
  assert.deepEqual(JSON.parse(result.output), [
    { a: '1', 'column_2': '2', a_2: '3' }
  ]);
});

test('csvToJson: works with a semicolon or tab delimiter', () => {
  const semi = core.csvToJson('a;b\n"x;y";2', { delimiter: ';' });
  assert.equal(semi.ok, true);
  assert.deepEqual(JSON.parse(semi.output), [{ a: 'x;y', b: '2' }]);

  const tab = core.csvToJson('a\tb\n1\t2', { delimiter: '\t' });
  assert.equal(tab.ok, true);
  assert.deepEqual(JSON.parse(tab.output), [{ a: '1', b: '2' }]);
});

test('csvToJson: a header with no data rows gives an empty array', () => {
  const result = core.csvToJson('name,role');
  assert.equal(result.ok, true);
  assert.equal(result.output, '[]');
});

test('csvToJson: reports an unclosed quote', () => {
  const result = core.csvToJson('a,b\n"oops,2');
  assert.equal(result.ok, false);
  assert.match(result.error, /not closed/);
});

test('csvToJson: rejects empty input', () => {
  const result = core.csvToJson('  \n ');
  assert.equal(result.ok, false);
  assert.match(result.error, /Paste some CSV/);
  assert.match(core.csvToJson('').error, /Paste some CSV/);
});

test('csvToJson: JSON to CSV to JSON round trip keeps simple data', () => {
  const csv = 'name,role\nAda,Engineer\nBob,"Sales, EMEA"';
  const asJson = core.csvToJson(csv);
  assert.equal(asJson.ok, true);
  const back = core.jsonToCsv(asJson.output);
  assert.equal(back.ok, true);
  assert.equal(back.output, csv);
});
