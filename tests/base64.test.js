'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

// Node's Buffer is used only as an independent reference in these tests.
const reference = (text) => Buffer.from(text, 'utf8').toString('base64');

test('base64Encode: plain ASCII matches the standard encoding', () => {
  assert.equal(core.base64Encode('hello').output, 'aGVsbG8=');
  assert.equal(core.base64Encode('a').output, 'YQ==');
  assert.equal(core.base64Encode('ab').output, 'YWI=');
  assert.equal(core.base64Encode('abc').output, 'YWJj');
});

test('base64Encode: empty text gives empty output', () => {
  const result = core.base64Encode('');
  assert.equal(result.ok, true);
  assert.equal(result.output, '');
});

test('base64Encode: unicode text matches the UTF-8 reference', () => {
  const samples = ['Café', '世界', '€100', 'Café, 世界, €100 — UTF-8 safe', '🚀 rocket', 'naïve résumé'];
  for (const sample of samples) {
    const result = core.base64Encode(sample);
    assert.equal(result.ok, true);
    assert.equal(result.output, reference(sample), `failed for ${sample}`);
  }
});

test('base64Decode: decodes ASCII and unicode', () => {
  assert.equal(core.base64Decode('aGVsbG8=').output, 'hello');
  assert.equal(core.base64Decode('5LiW55WM').output, '世界');
  assert.equal(core.base64Decode(reference('Café, 世界, €100 — UTF-8 safe')).output, 'Café, 世界, €100 — UTF-8 safe');
});

test('base64Decode: UTF-8 round trip for accents, CJK and emoji', () => {
  const samples = ['Café', '世界', '€100', 'Café, 世界, €100 — UTF-8 safe', '🚀 rocket', 'naïve résumé', 'line1\nline2\ttab'];
  for (const sample of samples) {
    const encoded = core.base64Encode(sample);
    assert.equal(encoded.ok, true);
    const decoded = core.base64Decode(encoded.output);
    assert.equal(decoded.ok, true);
    assert.equal(decoded.output, sample, `round trip failed for ${sample}`);
  }
});

test('base64Decode: accepts URL-safe characters, missing padding and whitespace', () => {
  assert.equal(core.base64Decode('Pz4_').output, '?>?');
  assert.equal(core.base64Decode('Pz4/').output, '?>?');
  assert.equal(core.base64Decode('aGVsbG8').output, 'hello');
  assert.equal(core.base64Decode('aGVs\nbG8=').output, 'hello');
});

test('base64Decode: empty input gives empty output', () => {
  const result = core.base64Decode('');
  assert.equal(result.ok, true);
  assert.equal(result.output, '');
});

test('base64Decode: reports characters that are not base64', () => {
  const result = core.base64Decode('aGVs!bG8=');
  assert.equal(result.ok, false);
  assert.match(result.error, /'!' is not a base64 character/);
});

test('base64Decode: reports bad padding and bad length', () => {
  const badPadding = core.base64Decode('aGVsbG8==');
  assert.equal(badPadding.ok, false);
  assert.match(badPadding.error, /padding is in the wrong place/);

  const paddingInMiddle = core.base64Decode('aG=sbG8');
  assert.equal(paddingInMiddle.ok, false);
  assert.match(paddingInMiddle.error, /padding is only allowed at the end/);

  const badLength = core.base64Decode('a');
  assert.equal(badLength.ok, false);
  assert.match(badLength.error, /number of characters is wrong/);
});

test('base64Decode: valid base64 that is not UTF-8 text gives a clear error', () => {
  const result = core.base64Decode('/w==');
  assert.equal(result.ok, false);
  assert.match(result.error, /not valid UTF-8 text/);
});
