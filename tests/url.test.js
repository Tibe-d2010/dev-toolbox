'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('urlEncode: encodes spaces, reserved characters and unicode', () => {
  assert.equal(core.urlEncode('a b&c=d/e?f').output, 'a%20b%26c%3Dd%2Fe%3Ff');
  assert.equal(core.urlEncode('Café 世界').output, 'Caf%C3%A9%20%E4%B8%96%E7%95%8C');
  assert.equal(core.urlEncode('hello-world_1.2~3').output, 'hello-world_1.2~3');
});

test('urlEncode: empty text gives empty output', () => {
  const result = core.urlEncode('');
  assert.equal(result.ok, true);
  assert.equal(result.output, '');
});

test('urlDecode: decodes an encoded URL back to the original text', () => {
  const original = 'https://example.com/search?q=json to csv&page=2';
  const encoded = core.urlEncode(original);
  assert.equal(encoded.ok, true);
  assert.equal(encoded.output, 'https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Djson%20to%20csv%26page%3D2');
  const decoded = core.urlDecode(encoded.output);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.output, original);
});

test('urlDecode: decodes unicode and leaves a plus sign alone', () => {
  assert.equal(core.urlDecode('Caf%C3%A9%20%E4%B8%96%E7%95%8C').output, 'Café 世界');
  assert.equal(core.urlDecode('a+b%20c').output, 'a+b c');
});

test('urlDecode: plain text passes through unchanged', () => {
  assert.equal(core.urlDecode('plain text').output, 'plain text');
});

test('urlDecode: reports a broken percent escape', () => {
  const result = core.urlDecode('%ZZ');
  assert.equal(result.ok, false);
  assert.match(result.error, /Invalid URL encoding/);
});

test('urlDecode: reports a cut-off escape and invalid UTF-8', () => {
  assert.equal(core.urlDecode('100%').ok, false);
  const badUtf8 = core.urlDecode('%E0%A4%A');
  assert.equal(badUtf8.ok, false);
  assert.match(badUtf8.error, /Invalid URL encoding/);
});

test('urlEncode: reports an incomplete Unicode character instead of crashing', () => {
  const result = core.urlEncode('bad \uD800 surrogate');
  assert.equal(result.ok, false);
  assert.match(result.error, /incomplete Unicode character/);
});
