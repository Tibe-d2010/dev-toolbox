/*
 * Dev Toolbox core - pure functions shared by the page and the tests.
 *
 * No DOM, no network, no dependencies.
 * Every tool function takes text (and optional settings) and returns
 *   { ok: true, output: string }  on success
 *   { ok: false, error: string }  on bad input, with a friendly message
 *
 * This file works as a plain browser script (window.ToolboxCore) and as a
 * CommonJS module for the tests (require('../src/core.js')).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ToolboxCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function ok(output) {
    return { ok: true, output: output };
  }

  function fail(error) {
    return { ok: false, error: error };
  }

  /* ------------------------------------------------------------------ *
   * JSON parsing with a friendly error message
   * ------------------------------------------------------------------ */

  // Turn a JSON.parse error into "Invalid JSON on line 2, column 4: ...".
  function formatJsonError(text, error) {
    var raw = String((error && error.message) || 'Invalid JSON');
    var line = null;
    var column = null;

    // V8 (Chrome, Node) includes "at position N". Firefox includes "line X column Y".
    var positionMatch = raw.match(/position (\d+)/);
    if (positionMatch) {
      var position = Math.min(Number(positionMatch[1]), text.length);
      var before = text.slice(0, position);
      line = before.split('\n').length;
      column = position - before.lastIndexOf('\n');
    } else {
      var lineMatch = raw.match(/line (\d+) column (\d+)/i);
      if (lineMatch) {
        line = Number(lineMatch[1]);
        column = Number(lineMatch[2]);
      }
    }

    var detail = raw
      .replace(/^JSON\.parse:\s*/i, '')
      .replace(/ in JSON at position \d+( \(line \d+ column \d+\))?/i, '')
      .replace(/ of the JSON data$/i, '')
      .replace(/\.+$/, '')
      .trim();

    if (line !== null) {
      var totalLines = text.split('\n').length;
      if (line > totalLines) line = totalLines;
      return (
        'Invalid JSON on line ' + line +
        (column !== null ? ', column ' + column : '') +
        ': ' + detail + '.'
      );
    }
    return 'Invalid JSON: ' + detail + '.';
  }

  function lineAndColumn(text, position) {
    var before = text.slice(0, position);
    return {
      line: before.split('\n').length,
      column: position - before.lastIndexOf('\n')
    };
  }

  // Find the first syntax error in JSON text. We do this ourselves so the
  // line and column are correct in every browser and in Node: the error
  // text from JSON.parse differs between engines, and some engines no
  // longer report a position at all.
  function scanJson(text) {
    var i = 0;
    var length = text.length;
    var error = null;

    function fail(message, position) {
      if (!error) {
        error = {
          position: position === undefined ? i : position,
          message: message
        };
      }
    }

    function isDigit(ch) {
      return ch >= '0' && ch <= '9';
    }

    function skipSpace() {
      while (i < length) {
        var ch = text.charAt(i);
        if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') i += 1;
        else break;
      }
    }

    function found(ch) {
      return i >= length ? 'end of input' : "'" + ch + "'";
    }

    function parseString() {
      var start = i;
      i += 1; // opening double quote
      while (i < length) {
        var ch = text.charAt(i);
        if (ch === '"') {
          i += 1;
          return;
        }
        if (ch === '\\') {
          var escape = text.charAt(i + 1);
          if (escape === '"' || escape === '\\' || escape === '/' || escape === 'b' ||
              escape === 'f' || escape === 'n' || escape === 'r' || escape === 't') {
            i += 2;
            continue;
          }
          if (escape === 'u') {
            for (var k = 2; k < 6; k++) {
              var hex = text.charAt(i + k);
              if (i + k >= length || !/[0-9a-fA-F]/.test(hex)) {
                fail('Invalid \\u escape in string', i);
                return;
              }
            }
            i += 6;
            continue;
          }
          fail("Invalid escape '\\" + escape + "' in string", i);
          return;
        }
        if (ch < ' ') {
          fail('Control character in string (write \\n and \\t instead)', i);
          return;
        }
        i += 1;
      }
      fail('Unterminated string', start);
    }

    function parseNumber() {
      var start = i;
      if (text.charAt(i) === '-') i += 1;
      if (text.charAt(i) === '0') {
        i += 1;
      } else if (isDigit(text.charAt(i))) {
        while (isDigit(text.charAt(i))) i += 1;
      } else {
        fail('Invalid number', start);
        return;
      }
      if (text.charAt(i) === '.') {
        i += 1;
        if (!isDigit(text.charAt(i))) {
          fail('Expected a digit after the decimal point', i);
          return;
        }
        while (isDigit(text.charAt(i))) i += 1;
      }
      if (text.charAt(i) === 'e' || text.charAt(i) === 'E') {
        i += 1;
        if (text.charAt(i) === '+' || text.charAt(i) === '-') i += 1;
        if (!isDigit(text.charAt(i))) {
          fail('Expected a digit in the exponent', i);
          return;
        }
        while (isDigit(text.charAt(i))) i += 1;
      }
    }

    function parseValue() {
      skipSpace();
      if (error) return;
      if (i >= length) {
        fail('Unexpected end of input, expected a value');
        return;
      }
      var ch = text.charAt(i);
      if (ch === '{') {
        parseObject();
      } else if (ch === '[') {
        parseArray();
      } else if (ch === '"') {
        parseString();
      } else if (ch === '-' || isDigit(ch)) {
        parseNumber();
      } else if (text.substr(i, 4) === 'true') {
        i += 4;
      } else if (text.substr(i, 5) === 'false') {
        i += 5;
      } else if (text.substr(i, 4) === 'null') {
        i += 4;
      } else {
        fail("Unexpected token '" + ch + "', expected a value", i);
      }
    }

    function parseObject() {
      i += 1; // opening brace
      skipSpace();
      if (text.charAt(i) === '}') {
        i += 1;
        return;
      }
      while (true) {
        skipSpace();
        if (error) return;
        if (text.charAt(i) !== '"') {
          fail(
            i >= length
              ? 'Unexpected end of input, expected a key in double quotes'
              : "Expected a key in double quotes, found '" + text.charAt(i) + "'",
            i
          );
          return;
        }
        parseString();
        if (error) return;
        skipSpace();
        if (text.charAt(i) !== ':') {
          fail(
            i >= length
              ? "Unexpected end of input, expected ':' after the key"
              : "Expected ':' after the key, found '" + text.charAt(i) + "'",
            i
          );
          return;
        }
        i += 1;
        parseValue();
        if (error) return;
        skipSpace();
        var ch = text.charAt(i);
        if (ch === ',') {
          i += 1;
          continue;
        }
        if (ch === '}') {
          i += 1;
          return;
        }
        fail(
          i >= length
            ? "Unexpected end of input, expected ',' or '}'"
            : "Expected ',' or '}' after the value, found '" + ch + "'",
          i
        );
        return;
      }
    }

    function parseArray() {
      i += 1; // opening bracket
      skipSpace();
      if (text.charAt(i) === ']') {
        i += 1;
        return;
      }
      while (true) {
        parseValue();
        if (error) return;
        skipSpace();
        var ch = text.charAt(i);
        if (ch === ',') {
          i += 1;
          continue;
        }
        if (ch === ']') {
          i += 1;
          return;
        }
        fail(
          i >= length
            ? "Unexpected end of input, expected ',' or ']'"
            : "Expected ',' or ']' after the value, found '" + ch + "'",
          i
        );
        return;
      }
    }

    parseValue();
    if (!error) {
      skipSpace();
      if (i < length) {
        fail("Unexpected text after the JSON value: '" + text.charAt(i) + "'", i);
      }
    }

    if (error) return { ok: false, position: error.position, message: error.message };
    return { ok: true };
  }

  function parseJson(text) {
    if (typeof text !== 'string' || text.trim() === '') {
      return fail('Paste some JSON first.');
    }
    var scan = scanJson(text);
    if (!scan.ok) {
      var where = lineAndColumn(text, scan.position);
      return fail(
        'Invalid JSON on line ' + where.line + ', column ' + where.column + ': ' + scan.message + '.'
      );
    }
    // The scanner accepted the text. JSON.parse is still the final word.
    try {
      return { ok: true, value: JSON.parse(text) };
    } catch (error) {
      return fail(formatJsonError(text, error));
    }
  }

  /* ------------------------------------------------------------------ *
   * JSON to CSV
   * ------------------------------------------------------------------ */

  function isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  // Nested objects become dot keys ({"a":{"b":1}} -> {"a.b":1}).
  // Arrays and empty objects become JSON text inside one cell.
  function flattenRow(row, prefix, out) {
    Object.keys(row).forEach(function (key) {
      var value = row[key];
      var path = prefix ? prefix + '.' + key : key;
      if (isPlainObject(value) && Object.keys(value).length > 0) {
        flattenRow(value, path, out);
      } else if (value !== null && typeof value === 'object') {
        out[path] = JSON.stringify(value);
      } else {
        out[path] = value === undefined ? '' : value;
      }
    });
    return out;
  }

  function csvCell(value, delimiter) {
    var text;
    if (value === null || value === undefined) {
      text = '';
    } else if (typeof value === 'object') {
      text = JSON.stringify(value);
    } else {
      text = String(value);
    }
    var needsQuotes =
      text.indexOf('"') !== -1 ||
      text.indexOf(delimiter) !== -1 ||
      /[\r\n]/.test(text);
    if (needsQuotes) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function checkDelimiter(delimiter) {
    if (
      typeof delimiter !== 'string' ||
      delimiter.length !== 1 ||
      delimiter === '"' ||
      delimiter === '\n' ||
      delimiter === '\r'
    ) {
      return fail('Delimiter must be one character, for example , or ; or a tab.');
    }
    return null;
  }

  function jsonToCsv(text, options) {
    var settings = options || {};
    var delimiter = settings.delimiter === undefined ? ',' : settings.delimiter;
    var includeHeader = settings.header === undefined ? true : !!settings.header;

    var delimiterError = checkDelimiter(delimiter);
    if (delimiterError) return delimiterError;

    var parsed = parseJson(text);
    if (!parsed.ok) return parsed;
    var data = parsed.value;

    var rows;
    if (Array.isArray(data)) {
      if (data.length === 0) {
        return fail('The array is empty. Add at least one object to convert.');
      }
      for (var i = 0; i < data.length; i++) {
        if (!isPlainObject(data[i])) {
          return fail(
            'Item ' + (i + 1) + ' in the array is not an object. ' +
            'JSON to CSV needs an array of objects, or one object.'
          );
        }
      }
      rows = data;
    } else if (isPlainObject(data)) {
      rows = [data];
    } else {
      return fail('JSON to CSV needs an object or an array of objects at the top level.');
    }

    // Collect columns in the order they first appear.
    var columns = [];
    var flatRows = rows.map(function (row) {
      var flat = flattenRow(row, '', {});
      Object.keys(flat).forEach(function (key) {
        if (columns.indexOf(key) === -1) columns.push(key);
      });
      return flat;
    });

    if (columns.length === 0) {
      return fail('The JSON object is empty. Nothing to convert.');
    }

    var lines = [];
    if (includeHeader) {
      lines.push(columns.map(function (column) {
        return csvCell(column, delimiter);
      }).join(delimiter));
    }
    flatRows.forEach(function (flat) {
      lines.push(columns.map(function (column) {
        return csvCell(flat[column], delimiter);
      }).join(delimiter));
    });

    return ok(lines.join('\n'));
  }

  /* ------------------------------------------------------------------ *
   * CSV to JSON
   * ------------------------------------------------------------------ */

  // Split CSV text into rows of fields. Handles quoted fields, doubled
  // quotes ("" -> "), and commas or newlines inside quotes.
  function parseCsvRows(text, delimiter) {
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;
    var i = 0;

    while (i < text.length) {
      var ch = text.charAt(i);

      if (inQuotes) {
        if (ch === '"') {
          if (text.charAt(i + 1) === '"') {
            field += '"';
            i += 2;
          } else {
            inQuotes = false;
            i += 1;
          }
        } else {
          field += ch;
          i += 1;
        }
        continue;
      }

      if (ch === '"' && field === '') {
        inQuotes = true;
        i += 1;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
        i += 1;
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text.charAt(i + 1) === '\n') i += 1;
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else {
        field += ch;
        i += 1;
      }
    }

    if (inQuotes) {
      return fail('Invalid CSV: a quoted field is not closed. Check for a missing double quote.');
    }
    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return { ok: true, rows: rows };
  }

  function csvToJson(text, options) {
    var settings = options || {};
    var delimiter = settings.delimiter === undefined ? ',' : settings.delimiter;

    var delimiterError = checkDelimiter(delimiter);
    if (delimiterError) return delimiterError;

    if (typeof text !== 'string' || text.trim() === '') {
      return fail('Paste some CSV first.');
    }

    // Remove a UTF-8 byte order mark if a spreadsheet added one.
    var source = text.replace(/^\uFEFF/, '');
    var parsed = parseCsvRows(source, delimiter);
    if (!parsed.ok) return parsed;

    // Drop blank lines (for example a trailing newline).
    var rows = parsed.rows.filter(function (cells) {
      return cells.some(function (cell) { return cell.trim() !== ''; });
    });
    if (rows.length === 0) {
      return fail('No CSV rows found.');
    }

    var headerRow = rows[0];
    var dataRows = rows.slice(1);

    // Make room for rows with more cells than the header.
    var width = headerRow.length;
    dataRows.forEach(function (cells) {
      if (cells.length > width) width = cells.length;
    });

    // Build unique, non-empty column names.
    var headers = [];
    var used = Object.create(null);
    for (var c = 0; c < width; c++) {
      var name = c < headerRow.length ? headerRow[c].trim() : '';
      if (name === '') name = 'column_' + (c + 1);
      var unique = name;
      var suffix = 2;
      while (used[unique]) {
        unique = name + '_' + suffix;
        suffix += 1;
      }
      used[unique] = true;
      headers.push(unique);
    }

    var objects = dataRows.map(function (cells) {
      var obj = Object.create(null);
      headers.forEach(function (header, index) {
        obj[header] = index < cells.length ? cells[index] : '';
      });
      return obj;
    });

    return ok(JSON.stringify(objects, null, 2));
  }

  /* ------------------------------------------------------------------ *
   * JSON format / minify
   * ------------------------------------------------------------------ */

  function jsonFormat(text, options) {
    var settings = options || {};
    var minify = !!settings.minify;
    var indent = settings.indent === undefined ? 2 : settings.indent;

    if (typeof text !== 'string' || text.trim() === '') {
      return fail('Paste some JSON first.');
    }
    var parsed = parseJson(text);
    if (!parsed.ok) return parsed;

    if (minify) {
      return ok(JSON.stringify(parsed.value));
    }
    return ok(JSON.stringify(parsed.value, null, indent));
  }

  /* ------------------------------------------------------------------ *
   * Base64 (UTF-8 safe, no btoa/atob, works the same in Node and browsers)
   * ------------------------------------------------------------------ */

  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

  // Text -> UTF-8 bytes. Lone surrogates become the replacement character.
  function utf8Encode(text) {
    var bytes = [];
    for (var i = 0; i < text.length; i++) {
      var code = text.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        var next = text.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
          i += 1;
        } else {
          code = 0xfffd;
        }
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        code = 0xfffd;
      }

      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code < 0x10000) {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      } else {
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return bytes;
  }

  // UTF-8 bytes -> text. Returns null for invalid UTF-8 instead of guessing.
  function utf8Decode(bytes) {
    var out = '';
    var i = 0;
    while (i < bytes.length) {
      var first = bytes[i++];
      var code;
      var needed;
      var minimum;

      if (first < 0x80) {
        out += String.fromCharCode(first);
        continue;
      } else if (first >= 0xc2 && first <= 0xdf) {
        code = first & 0x1f;
        needed = 1;
        minimum = 0x80;
      } else if (first >= 0xe0 && first <= 0xef) {
        code = first & 0x0f;
        needed = 2;
        minimum = 0x800;
      } else if (first >= 0xf0 && first <= 0xf4) {
        code = first & 0x07;
        needed = 3;
        minimum = 0x10000;
      } else {
        return null;
      }

      if (i + needed > bytes.length) return null;
      for (var k = 0; k < needed; k++) {
        var next = bytes[i++];
        if ((next & 0xc0) !== 0x80) return null;
        code = (code << 6) | (next & 0x3f);
      }

      if (code < minimum || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) {
        return null;
      }
      if (code < 0x10000) {
        out += String.fromCharCode(code);
      } else {
        code -= 0x10000;
        out += String.fromCharCode(0xd800 + (code >> 10), 0xdc00 + (code & 0x3ff));
      }
    }
    return out;
  }

  function base64Encode(text) {
    var input = text === undefined || text === null ? '' : String(text);
    var bytes = utf8Encode(input);
    var chars = [];
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      var b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      chars.push(B64.charAt(b0 >> 2));
      chars.push(B64.charAt(((b0 & 3) << 4) | (b1 >> 4)));
      chars.push(i + 1 < bytes.length ? B64.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=');
      chars.push(i + 2 < bytes.length ? B64.charAt(b2 & 63) : '=');
    }
    return ok(chars.join(''));
  }

  // Base64 text (standard or URL-safe, padding optional) -> bytes.
  function base64ToBytes(text) {
    var cleaned = String(text).replace(/\s+/g, '');
    if (cleaned === '') return { ok: true, bytes: [] };

    cleaned = cleaned.replace(/-/g, '+').replace(/_/g, '/');

    for (var i = 0; i < cleaned.length; i++) {
      var ch = cleaned.charAt(i);
      var allowed =
        (ch >= 'A' && ch <= 'Z') ||
        (ch >= 'a' && ch <= 'z') ||
        (ch >= '0' && ch <= '9') ||
        ch === '+' || ch === '/' || ch === '=';
      if (!allowed) {
        return fail(
          "Invalid base64: '" + ch + "' is not a base64 character " +
          '(allowed: A-Z a-z 0-9 + / and = padding).'
        );
      }
    }

    var firstPad = cleaned.indexOf('=');
    if (firstPad !== -1 && !/^=+$/.test(cleaned.slice(firstPad))) {
      return fail("Invalid base64: '=' padding is only allowed at the end.");
    }

    var data = cleaned.replace(/=+$/, '');
    var padCount = cleaned.length - data.length;

    if (data.length % 4 === 1) {
      return fail('Invalid base64: the number of characters is wrong. Check for missing characters.');
    }
    if (padCount > 2) {
      return fail("Invalid base64: too much '=' padding.");
    }
    if (padCount > 0 && (data.length + padCount) % 4 !== 0) {
      return fail("Invalid base64: '=' padding is in the wrong place.");
    }

    while (data.length % 4 !== 0) data += '=';

    var bytes = [];
    for (var j = 0; j < data.length; j += 4) {
      var c0 = B64.indexOf(data.charAt(j));
      var c1 = B64.indexOf(data.charAt(j + 1));
      var c2 = data.charAt(j + 2) === '=' ? -1 : B64.indexOf(data.charAt(j + 2));
      var c3 = data.charAt(j + 3) === '=' ? -1 : B64.indexOf(data.charAt(j + 3));
      bytes.push((c0 << 2) | (c1 >> 4));
      if (c2 !== -1) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
      if (c3 !== -1) bytes.push(((c2 & 3) << 6) | c3);
    }
    return { ok: true, bytes: bytes };
  }

  function base64Decode(text) {
    var input = text === undefined || text === null ? '' : String(text);
    var decoded = base64ToBytes(input);
    if (!decoded.ok) return decoded;
    var result = utf8Decode(decoded.bytes);
    if (result === null) {
      return fail('Decoded bytes are not valid UTF-8 text. The base64 may be valid, but it is not text.');
    }
    return ok(result);
  }

  /* ------------------------------------------------------------------ *
   * URL encode / decode
   * ------------------------------------------------------------------ */

  function urlEncode(text) {
    var input = text === undefined || text === null ? '' : String(text);
    try {
      return ok(encodeURIComponent(input));
    } catch (error) {
      return fail('Cannot URL-encode this text: it contains an incomplete Unicode character (a lone surrogate).');
    }
  }

  function urlDecode(text) {
    var input = text === undefined || text === null ? '' : String(text);
    try {
      return ok(decodeURIComponent(input));
    } catch (error) {
      return fail(
        'Invalid URL encoding: the text has a broken % escape, or bytes that are not valid UTF-8. ' +
        'A % must be followed by two hex digits, for example %20.'
      );
    }
  }

  /* ------------------------------------------------------------------ *
   * JWT decode (header + payload only, never verified)
   * ------------------------------------------------------------------ */

  var BASE64URL_ONLY = /^[A-Za-z0-9_-]*$/;
  var BASE64URL_CHAR = /[A-Za-z0-9_-]/;

  function findBadChar(text) {
    for (var i = 0; i < text.length; i++) {
      if (!BASE64URL_CHAR.test(text.charAt(i))) return text.charAt(i);
    }
    return null;
  }

  function decodeJwtPart(part, name) {
    if (part === '') {
      return fail('Invalid JWT: the ' + name + ' is empty.');
    }
    if (!BASE64URL_ONLY.test(part)) {
      return fail(
        "Invalid JWT: the " + name + " contains '" + findBadChar(part) + "', which is not allowed in base64url " +
        '(allowed: A-Z a-z 0-9 - _).'
      );
    }
    var bytes = base64ToBytes(part);
    if (!bytes.ok) return fail('Invalid JWT: the ' + name + ' is not valid base64url.');
    var text = utf8Decode(bytes.bytes);
    if (text === null) return fail('Invalid JWT: the ' + name + ' is not valid UTF-8 text.');
    try {
      return ok(JSON.stringify(JSON.parse(text), null, 2));
    } catch (error) {
      return fail('Invalid JWT: the ' + name + ' is not valid JSON.');
    }
  }

  function jwtDecode(token) {
    var raw = token === undefined || token === null ? '' : String(token).trim();
    if (raw === '') return fail('Paste a JWT first.');
    raw = raw.replace(/^Bearer\s+/i, '');

    var parts = raw.split('.');
    if (parts.length !== 3) {
      return fail(
        'Invalid JWT: a JWT has 3 parts separated by dots (header.payload.signature). ' +
        'This one has ' + parts.length + ' part' + (parts.length === 1 ? '' : 's') + '.'
      );
    }

    var header = decodeJwtPart(parts[0], 'header');
    if (!header.ok) return header;
    var payload = decodeJwtPart(parts[1], 'payload');
    if (!payload.ok) return payload;

    if (parts[2] !== '' && !BASE64URL_ONLY.test(parts[2])) {
      return fail(
        "Invalid JWT: the signature contains '" + findBadChar(parts[2]) + "', which is not allowed in base64url " +
        '(allowed: A-Z a-z 0-9 - _).'
      );
    }

    var lines = [
      'DECODED, NOT VERIFIED',
      'The signature was not checked. Verify the token on a server before you trust it.',
      '',
      'HEADER',
      header.output,
      '',
      'PAYLOAD',
      payload.output,
      '',
      'SIGNATURE (raw, not verified)',
      parts[2] === '' ? '(empty)' : parts[2]
    ];
    return ok(lines.join('\n'));
  }

  /* ------------------------------------------------------------------ *
   * Unix timestamp <-> date
   * ------------------------------------------------------------------ */

  // Numbers below 100000000000 (1e11) are read as seconds, larger ones as
  // milliseconds. That covers timestamps from 1973 to year 5138 in seconds,
  // and milliseconds from 1973 to year 5138.
  function timestampToDate(text) {
    var input = text === undefined || text === null ? '' : String(text).trim();
    if (input === '') return fail('Paste a Unix timestamp first.');
    if (!/^-?\d+(\.\d+)?$/.test(input)) {
      return fail('A Unix timestamp must be a number, for example 0 or 1706702400.');
    }
    var number = Number(input);
    if (!isFinite(number)) return fail('That timestamp is too large to read.');

    var milliseconds = Math.abs(number) >= 1e11 ? number : number * 1000;
    var date = new Date(milliseconds);
    if (isNaN(date.getTime())) {
      return fail('That timestamp is outside the range of dates this browser can show.');
    }

    return ok(
      'UTC:   ' + date.toISOString() + '\n' +
      'Local: ' + date.toString()
    );
  }

  function dateToTimestamp(text) {
    var input = text === undefined || text === null ? '' : String(text).trim();
    if (input === '') return fail('Paste a date first, for example 2024-01-31T12:00:00Z.');
    if (/^-?\d+(\.\d+)?$/.test(input)) {
      return fail('That is a number. Switch the direction to "Timestamp to date" to read it.');
    }

    var milliseconds = Date.parse(input);
    if (isNaN(milliseconds)) {
      return fail('Could not read that date. Use ISO 8601, for example 2024-01-31T12:00:00Z or 2024-01-31.');
    }

    var iso = new Date(milliseconds).toISOString();
    return ok(
      'Unix seconds: ' + Math.floor(milliseconds / 1000) + '\n' +
      'Unix milliseconds: ' + milliseconds + '\n' +
      'UTC: ' + iso
    );
  }

  return {
    jsonToCsv: jsonToCsv,
    csvToJson: csvToJson,
    jsonFormat: jsonFormat,
    base64Encode: base64Encode,
    base64Decode: base64Decode,
    urlEncode: urlEncode,
    urlDecode: urlDecode,
    jwtDecode: jwtDecode,
    timestampToDate: timestampToDate,
    dateToTimestamp: dateToTimestamp
  };
});
