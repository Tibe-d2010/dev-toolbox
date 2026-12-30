'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core.js');

test('timestampToDate: timestamp 0 is the Unix epoch', () => {
  const result = core.timestampToDate('0');
  assert.equal(result.ok, true);
  assert.match(result.output, /^UTC: +1970-01-01T00:00:00\.000Z$/m);
  assert.match(result.output, /^Local: /m);
});

test('timestampToDate: reads 10-digit numbers as seconds', () => {
  const result = core.timestampToDate('1706702400');
  assert.equal(result.ok, true);
  assert.match(result.output, /^UTC: +2024-01-31T12:00:00\.000Z$/m);
});

test('timestampToDate: reads 13-digit numbers as milliseconds', () => {
  const result = core.timestampToDate('1706702400000');
  assert.equal(result.ok, true);
  assert.match(result.output, /^UTC: +2024-01-31T12:00:00\.000Z$/m);
});

test('timestampToDate: handles negative and fractional timestamps', () => {
  assert.match(core.timestampToDate('-1').output, /^UTC: +1969-12-31T23:59:59\.000Z$/m);
  assert.match(core.timestampToDate('0.5').output, /^UTC: +1970-01-01T00:00:00\.500Z$/m);
});

test('timestampToDate: ignores surrounding spaces', () => {
  assert.match(core.timestampToDate('  1706702400  ').output, /^UTC: +2024-01-31T12:00:00\.000Z$/m);
});

test('timestampToDate: rejects empty input, text and out-of-range numbers', () => {
  const empty = core.timestampToDate('  ');
  assert.equal(empty.ok, false);
  assert.match(empty.error, /Paste a Unix timestamp first/);

  const text = core.timestampToDate('yesterday');
  assert.equal(text.ok, false);
  assert.match(text.error, /must be a number/);

  const huge = core.timestampToDate('9'.repeat(30));
  assert.equal(huge.ok, false);
  assert.match(huge.error, /too large|outside the range/);
});

test('dateToTimestamp: an ISO date with Z gives seconds and milliseconds', () => {
  const result = core.dateToTimestamp('2024-01-31T12:00:00Z');
  assert.equal(result.ok, true);
  assert.match(result.output, /^Unix seconds: 1706702400$/m);
  assert.match(result.output, /^Unix milliseconds: 1706702400000$/m);
  assert.match(result.output, /^UTC: 2024-01-31T12:00:00\.000Z$/m);
});

test('dateToTimestamp: the epoch gives 0', () => {
  const result = core.dateToTimestamp('1970-01-01T00:00:00Z');
  assert.equal(result.ok, true);
  assert.match(result.output, /^Unix seconds: 0$/m);
  assert.match(result.output, /^Unix milliseconds: 0$/m);
});

test('dateToTimestamp: round trips a seconds timestamp', () => {
  const stamp = '1706702400';
  const date = core.timestampToDate(stamp);
  const iso = date.output.match(/UTC: +(\S+)/)[1];
  const back = core.dateToTimestamp(iso);
  assert.equal(back.ok, true);
  assert.match(back.output, new RegExp('^Unix seconds: ' + stamp + '$', 'm'));
});

test('dateToTimestamp: rejects empty input, plain numbers and bad dates', () => {
  const empty = core.dateToTimestamp('');
  assert.equal(empty.ok, false);
  assert.match(empty.error, /Paste a date first/);

  const number = core.dateToTimestamp('1706702400');
  assert.equal(number.ok, false);
  assert.match(number.error, /Switch the direction/);

  const bad = core.dateToTimestamp('not a date');
  assert.equal(bad.ok, false);
  assert.match(bad.error, /Could not read that date/);
});
