'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

const b64url = (value) => Buffer.from(value, 'utf8').toString('base64url');

const HEADER = { alg: 'HS256', typ: 'JWT' };
const PAYLOAD = {
  sub: '1234567890',
  name: 'Ada Lovelace',
  role: 'admin',
  iat: 1706702400,
  exp: 1893456000
};

function makeToken(header, payload, signature) {
  return b64url(JSON.stringify(header)) + '.' +
    b64url(JSON.stringify(payload)) + '.' +
    (signature === undefined ? b64url('signature_not_checked') : signature);
}

test('jwtDecode: shows header and payload as pretty JSON', () => {
  const token = makeToken(HEADER, PAYLOAD);
  const result = core.jwtDecode(token);
  assert.equal(result.ok, true);
  assert.match(result.output, /DECODED, NOT VERIFIED/);
  assert.match(result.output, /"alg": "HS256"/);
  assert.match(result.output, /"typ": "JWT"/);
  assert.match(result.output, /"name": "Ada Lovelace"/);
  assert.match(result.output, /"role": "admin"/);
  assert.match(result.output, /HEADER\n\{\n {2}"alg": "HS256",/);
  assert.match(result.output, /PAYLOAD\n\{\n {2}"sub": "1234567890",/);
  assert.match(result.output, /SIGNATURE \(raw, not verified\)\n[A-Za-z0-9_-]+/);
});

test('jwtDecode: the example token from the page decodes', () => {
  const token =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
    'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTcwNjcwMjQwMCwiZXhwIjoxODkzNDU2MDAwfQ.' +
    'c2lnbmF0dXJlX25vdF9jaGVja2Vk';
  const result = core.jwtDecode(token);
  assert.equal(result.ok, true);
  assert.match(result.output, /"name": "Ada Lovelace"/);
});

test('jwtDecode: accepts a Bearer prefix and unicode claims', () => {
  const token = 'Bearer ' + makeToken({ alg: 'HS256' }, { name: 'José 世界' });
  const result = core.jwtDecode(token);
  assert.equal(result.ok, true);
  assert.match(result.output, /"name": "José 世界"/);
});

test('jwtDecode: an empty signature is allowed and shown as empty', () => {
  const token = makeToken({ alg: 'none' }, { sub: '1' }, '');
  const result = core.jwtDecode(token);
  assert.equal(result.ok, true);
  assert.match(result.output, /\(empty\)/);
});

test('jwtDecode: reports characters that are not allowed in base64url', () => {
  const header = b64url(JSON.stringify(HEADER));
  const payload = b64url(JSON.stringify(PAYLOAD));

  const badHeader = core.jwtDecode('eyJ!hbGciOiJIUzI1NiJ9.' + payload + '.sig');
  assert.equal(badHeader.ok, false);
  assert.match(badHeader.error, /header contains '!', which is not allowed in base64url/);

  const badPayload = core.jwtDecode(header + '.' + payload + '=.' + 'sig');
  assert.equal(badPayload.ok, false);
  assert.match(badPayload.error, /signature|payload/);

  const badSignature = core.jwtDecode(header + '.' + payload + '.sig!');
  assert.equal(badSignature.ok, false);
  assert.match(badSignature.error, /signature contains '!'/);
});

test('jwtDecode: reports a wrong number of parts', () => {
  const two = core.jwtDecode('abc.def');
  assert.equal(two.ok, false);
  assert.match(two.error, /3 parts separated by dots/);
  assert.match(two.error, /has 2 parts/);

  const one = core.jwtDecode('not-a-token');
  assert.equal(one.ok, false);
  assert.match(one.error, /has 1 part\./);
});

test('jwtDecode: reports parts that are not JSON or are empty', () => {
  const header = b64url(JSON.stringify(HEADER));
  const notJson = core.jwtDecode(header + '.' + b64url('this is not json') + '.sig');
  assert.equal(notJson.ok, false);
  assert.match(notJson.error, /payload is not valid JSON/);

  const noHeader = core.jwtDecode('.' + b64url('{}') + '.sig');
  assert.equal(noHeader.ok, false);
  assert.match(noHeader.error, /header is empty/);
});

test('jwtDecode: empty input asks for a token', () => {
  const result = core.jwtDecode('   ');
  assert.equal(result.ok, false);
  assert.match(result.error, /Paste a JWT first/);
});
