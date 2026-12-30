/*
 * Dev Toolbox page code - builds the tabs and panels, wires the buttons
 * and keyboard shortcuts. All real work is done by ToolboxCore (src/core.js).
 *
 * The page stores only two small things in localStorage: the theme and the
 * last open tool. Nothing is ever sent over the network.
 */
(function () {
  'use strict';

  var core = window.ToolboxCore;

  var STORAGE_THEME = 'devtoolbox.theme';
  var STORAGE_TOOL = 'devtoolbox.tool';
  var LIVE_DELAY_MS = 250;
  var COPIED_MS = 1600;

  /* ------------------------------------------------------------------ *
   * Small storage helpers (private mode or file:// can block storage)
   * ------------------------------------------------------------------ */

  function readStore(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  }

  function writeStore(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (error) {
      // Storage can be off. The toolbox still works, it just forgets settings.
    }
  }

  /* ------------------------------------------------------------------ *
   * Tool definitions
   * ------------------------------------------------------------------ */

  var DELIMITERS = [
    { value: ',', label: 'comma ( , )' },
    { value: ';', label: 'semicolon ( ; )' },
    { value: '|', label: 'pipe ( | )' },
    { value: '\t', label: 'tab' }
  ];

  var JWT_EXAMPLE =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
    'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTcwNjcwMjQwMCwiZXhwIjoxODkzNDU2MDAwfQ.' +
    'c2lnbmF0dXJlX25vdF9jaGVja2Vk';

  // Builds a CSV example that works with any chosen delimiter.
  function csvExample(delimiter) {
    var d = delimiter;
    var q = '"';
    return [
      ['name', 'role', 'note'].join(d),
      ['Ada', 'Engineer', q + 'Loves math' + d + ' code and CSV' + q].join(d),
      ['Grace', 'Admiral', q + 'Said ' + q + q + 'hello' + d + ' world' + q + q + q].join(d)
    ].join('\n');
  }

  var TOOLS = [
    {
      id: 'json-to-csv',
      tab: 'JSON to CSV',
      title: 'JSON to CSV',
      hint: 'Turn one object or an array of objects into CSV. Nested objects use dot keys (contact.email). Arrays are written as JSON text in one cell.',
      options: [
        { id: 'delimiter', label: 'Delimiter', type: 'select', choices: DELIMITERS, value: ',' },
        { id: 'header', label: 'Header row', type: 'checkbox', value: true }
      ],
      placeholder: function () {
        return 'Paste JSON here, for example [{"name":"Ada","role":"Engineer"}]';
      },
      example: function () {
        return JSON.stringify([
          { name: 'Ada', role: 'Engineer', contact: { email: 'ada@example.com' }, tags: ['math', 'code'] },
          { name: 'Grace', role: 'Admiral', contact: { email: 'grace@example.com' }, tags: ['compilers'] }
        ], null, 2);
      },
      run: function (input, opts) {
        return core.jsonToCsv(input, { delimiter: opts.delimiter, header: opts.header });
      }
    },
    {
      id: 'csv-to-json',
      tab: 'CSV to JSON',
      title: 'CSV to JSON',
      hint: 'The first row is the header. Quoted fields, commas inside quotes, doubled quotes ("") and line breaks inside quotes all work. Every value becomes a string.',
      options: [
        { id: 'delimiter', label: 'Delimiter', type: 'select', choices: DELIMITERS, value: ',' }
      ],
      placeholder: function () {
        return 'Paste CSV here, for example:\nname,role\nAda,Engineer';
      },
      example: function (opts) {
        return csvExample(opts.delimiter);
      },
      run: function (input, opts) {
        return core.csvToJson(input, { delimiter: opts.delimiter });
      }
    },
    {
      id: 'json-format',
      tab: 'JSON format',
      title: 'JSON format / minify',
      hint: 'Checks the JSON and shows it pretty or on one line. A broken input gets an error with the line and column.',
      options: [
        {
          id: 'mode',
          label: 'Mode',
          type: 'select',
          choices: [
            { value: '2', label: 'Pretty, 2 spaces' },
            { value: '4', label: 'Pretty, 4 spaces' },
            { value: 'min', label: 'Minify, one line' }
          ],
          value: '2'
        }
      ],
      placeholder: function () {
        return 'Paste JSON here, for example {"name":"Dev Toolbox","private":true}';
      },
      example: function () {
        return '{"name":"Dev Toolbox","private":true,"tools":["json","csv","base64"],"meta":{"version":1,"tags":["offline","browser"]}}';
      },
      run: function (input, opts) {
        if (opts.mode === 'min') return core.jsonFormat(input, { minify: true });
        return core.jsonFormat(input, { indent: Number(opts.mode) });
      }
    },
    {
      id: 'base64',
      tab: 'Base64',
      title: 'Base64 encode / decode',
      hint: 'UTF-8 safe: accents, CJK text and other Unicode survive a round trip. Decode accepts standard and URL-safe base64, with or without padding.',
      options: [
        {
          id: 'mode',
          label: 'Mode',
          type: 'select',
          choices: [
            { value: 'encode', label: 'Encode text' },
            { value: 'decode', label: 'Decode base64' }
          ],
          value: 'encode'
        }
      ],
      placeholder: function (opts) {
        return opts.mode === 'decode'
          ? 'Paste base64 here, for example SGVsbG8='
          : 'Type text here, for example Hello, 世界';
      },
      example: function (opts) {
        return opts.mode === 'decode'
          ? 'UHJpdmF0ZSBieSBkZXNpZ246IDEwMCUgaW4geW91ciBicm93c2VyLg=='
          : 'Café, 世界, €100 — UTF-8 safe';
      },
      run: function (input, opts) {
        return opts.mode === 'decode' ? core.base64Decode(input) : core.base64Encode(input);
      }
    },
    {
      id: 'url',
      tab: 'URL',
      title: 'URL encode / decode',
      hint: 'Uses standard percent-encoding. A plus sign stays a plus sign; it is not turned into a space.',
      options: [
        {
          id: 'mode',
          label: 'Mode',
          type: 'select',
          choices: [
            { value: 'encode', label: 'Encode' },
            { value: 'decode', label: 'Decode' }
          ],
          value: 'encode'
        }
      ],
      placeholder: function (opts) {
        return opts.mode === 'decode'
          ? 'Paste encoded text here, for example json%20to%20csv'
          : 'Type text or a URL here, for example search?q=json to csv';
      },
      example: function (opts) {
        return opts.mode === 'decode'
          ? 'https%3A%2F%2Fexample.com%2Fsearch%3Fq%3Djson%20to%20csv%26page%3D2'
          : 'https://example.com/search?q=json to csv&page=2';
      },
      run: function (input, opts) {
        return opts.mode === 'decode' ? core.urlDecode(input) : core.urlEncode(input);
      }
    },
    {
      id: 'jwt',
      tab: 'JWT',
      title: 'JWT decode',
      hint: 'Shows the header and payload as pretty JSON. This only decodes the token. The signature is not checked, so do not trust the data.',
      options: [],
      placeholder: function () {
        return 'Paste a JWT here: header.payload.signature';
      },
      example: function () {
        return JWT_EXAMPLE;
      },
      run: function (input) {
        return core.jwtDecode(input);
      }
    },
    {
      id: 'timestamp',
      tab: 'Timestamp',
      title: 'Unix timestamp to date, and back',
      hint: 'Numbers with 11 or more digits are read as milliseconds, smaller ones as seconds. Dates use ISO 8601.',
      options: [
        {
          id: 'mode',
          label: 'Direction',
          type: 'select',
          choices: [
            { value: 'to-date', label: 'Timestamp to date' },
            { value: 'to-timestamp', label: 'Date to timestamp' }
          ],
          value: 'to-date'
        }
      ],
      placeholder: function (opts) {
        return opts.mode === 'to-timestamp'
          ? 'Type a date here, for example 2024-01-31T12:00:00Z'
          : 'Type a timestamp here, for example 1706702400';
      },
      example: function (opts) {
        return opts.mode === 'to-timestamp' ? '2024-01-31T12:00:00Z' : '1706702400';
      },
      run: function (input, opts) {
        return opts.mode === 'to-timestamp'
          ? core.dateToTimestamp(input)
          : core.timestampToDate(input);
      }
    }
  ];

  /* ------------------------------------------------------------------ *
   * DOM building
   * ------------------------------------------------------------------ */

  var views = {};
  var activeId = null;
  var themeButton = null;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readOptions(view) {
    var opts = {};
    (view.tool.options || []).forEach(function (option) {
      var control = view.controls[option.id];
      opts[option.id] = option.type === 'checkbox' ? control.checked : control.value;
    });
    return opts;
  }

  function setStatus(view, text, kind) {
    view.status.textContent = text || '';
    view.status.className = 'status' + (kind ? ' ' + kind : '');
  }

  function resetCopy(view) {
    window.clearTimeout(view.copiedTimer);
    view.copiedTimer = null;
    view.copyButton.textContent = 'Copy';
    view.copyButton.classList.remove('copied');
  }

  function convert(view) {
    window.clearTimeout(view.timer);
    view.timer = null;

    var input = view.input.value;
    if (input.trim() === '') {
      view.output.value = '';
      setStatus(view, '', '');
      return;
    }

    var result = view.tool.run(input, readOptions(view));
    if (result.ok) {
      view.output.value = result.output;
      view.output.scrollTop = 0;
      setStatus(view, '', '');
    } else {
      view.output.value = '';
      setStatus(view, result.error, 'error');
    }
  }

  function scheduleConvert(view) {
    window.clearTimeout(view.timer);
    view.timer = window.setTimeout(function () {
      convert(view);
    }, LIVE_DELAY_MS);
  }

  function updatePlaceholder(view) {
    view.input.placeholder = view.tool.placeholder(readOptions(view));
  }

  /* ------------------------------------------------------------------ *
   * Tool actions
   * ------------------------------------------------------------------ */

  function fallbackCopy(textarea) {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    try {
      return document.execCommand('copy');
    } catch (error) {
      return false;
    }
  }

  function copyOutput(view) {
    var text = view.output.value;
    if (!text) {
      setStatus(view, 'Nothing to copy yet. Add some input first.', '');
      return;
    }

    function onSuccess() {
      resetCopy(view);
      view.copyButton.textContent = 'Copied';
      view.copyButton.classList.add('copied');
      setStatus(view, 'Copied to clipboard.', 'ok');
      view.copiedTimer = window.setTimeout(function () {
        resetCopy(view);
        if (view.status.classList.contains('ok')) setStatus(view, '', '');
      }, COPIED_MS);
    }

    function onFailure() {
      setStatus(view, 'Copy failed. Select the output text and copy it by hand.', 'error');
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(onSuccess, function () {
        if (fallbackCopy(view.output)) onSuccess();
        else onFailure();
      });
      return;
    }
    if (fallbackCopy(view.output)) onSuccess();
    else onFailure();
  }

  function fillExample(view) {
    resetCopy(view);
    view.input.value = view.tool.example(readOptions(view));
    convert(view);
    // Show the start of the example, not the end.
    view.input.focus();
    view.input.setSelectionRange(0, 0);
    view.input.scrollTop = 0;
  }

  function clearTool(view) {
    window.clearTimeout(view.timer);
    view.timer = null;
    resetCopy(view);
    view.input.value = '';
    view.output.value = '';
    setStatus(view, '', '');
    view.input.focus();
  }

  function switchTool(id, focusInput) {
    if (!views[id]) return;
    activeId = id;
    TOOLS.forEach(function (tool) {
      var view = views[tool.id];
      var selected = tool.id === id;
      view.panel.hidden = !selected;
      view.tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      view.tab.tabIndex = selected ? 0 : -1;
    });
    writeStore(STORAGE_TOOL, id);
    if (focusInput) views[id].input.focus();
  }

  // Links in the static tool list under the tools open the matching tab.
  function openFromLink(event) {
    var link = event.currentTarget;
    var id = link.getAttribute('data-tool');
    if (!views[id]) return;
    event.preventDefault();
    switchTool(id, false);
    views[id].panel.scrollIntoView({ block: 'start' });
    try {
      views[id].input.focus({ preventScroll: true });
    } catch (error) {
      views[id].input.focus();
    }
  }

  function buildOption(view, option) {
    var label = el('label', 'option');
    label.appendChild(document.createTextNode(option.label + ' '));

    var control;
    if (option.type === 'select') {
      control = document.createElement('select');
      option.choices.forEach(function (choice) {
        var item = document.createElement('option');
        item.value = choice.value;
        item.textContent = choice.label;
        control.appendChild(item);
      });
      control.value = option.value;
      control.addEventListener('change', function () {
        updatePlaceholder(view);
        resetCopy(view);
        convert(view);
      });
    } else {
      control = document.createElement('input');
      control.type = 'checkbox';
      control.checked = !!option.value;
      control.addEventListener('change', function () {
        resetCopy(view);
        convert(view);
      });
    }

    view.controls[option.id] = control;
    label.appendChild(control);
    return label;
  }

  function buildView(tool, index) {
    var view = {
      tool: tool,
      controls: {},
      timer: null,
      copiedTimer: null
    };

    // Tab button
    var tab = el('button', 'tab');
    tab.type = 'button';
    tab.id = 'tab-' + tool.id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'panel-' + tool.id);
    tab.setAttribute('aria-selected', 'false');
    tab.tabIndex = -1;
    tab.appendChild(el('span', 'tab-num', String(index + 1)));
    tab.appendChild(document.createTextNode(tool.tab));
    tab.addEventListener('click', function () {
      switchTool(tool.id, false);
    });
    tab.addEventListener('keydown', function (event) {
      var key = event.key;
      if (key !== 'ArrowRight' && key !== 'ArrowLeft' && key !== 'Home' && key !== 'End') return;
      event.preventDefault();
      var nextIndex;
      if (key === 'Home') nextIndex = 0;
      else if (key === 'End') nextIndex = TOOLS.length - 1;
      else if (key === 'ArrowRight') nextIndex = (index + 1) % TOOLS.length;
      else nextIndex = (index - 1 + TOOLS.length) % TOOLS.length;
      var nextTool = TOOLS[nextIndex];
      switchTool(nextTool.id, false);
      views[nextTool.id].tab.focus();
    });
    view.tab = tab;

    // Panel
    var panel = el('section', 'panel');
    panel.id = 'panel-' + tool.id;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.hidden = true;

    var head = el('header', 'panel-head');
    head.appendChild(el('h2', '', tool.title));
    head.appendChild(el('p', 'hint', tool.hint));
    panel.appendChild(head);

    if (tool.options && tool.options.length > 0) {
      var optionsRow = el('div', 'options');
      tool.options.forEach(function (option) {
        optionsRow.appendChild(buildOption(view, option));
      });
      panel.appendChild(optionsRow);
    }

    // Input and output boxes
    var io = el('div', 'io');

    var inputId = 'input-' + tool.id;
    var outputId = 'output-' + tool.id;

    var inputField = el('div', 'field');
    var inputLabel = el('label', '', 'Input');
    inputLabel.htmlFor = inputId;
    var input = el('textarea', 'code');
    input.id = inputId;
    input.spellcheck = false;
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('autocapitalize', 'off');
    input.setAttribute('wrap', 'off');
    input.rows = 10;
    input.placeholder = tool.placeholder(readOptions(view));
    inputField.appendChild(inputLabel);
    inputField.appendChild(input);

    var outputField = el('div', 'field');
    var outputLabel = el('label', '', 'Output');
    outputLabel.htmlFor = outputId;
    var output = el('textarea', 'code');
    output.id = outputId;
    output.readOnly = true;
    output.spellcheck = false;
    output.setAttribute('wrap', 'off');
    output.rows = 10;
    output.placeholder = 'Output appears here.';
    outputField.appendChild(outputLabel);
    outputField.appendChild(output);

    io.appendChild(inputField);
    io.appendChild(outputField);
    panel.appendChild(io);

    // Buttons
    var actions = el('div', 'actions');
    var runButton = el('button', 'btn btn-primary', 'Run');
    runButton.type = 'button';
    var copyButton = el('button', 'btn', 'Copy');
    copyButton.type = 'button';
    var exampleButton = el('button', 'btn', 'Example');
    exampleButton.type = 'button';
    var clearButton = el('button', 'btn', 'Clear');
    clearButton.type = 'button';
    actions.appendChild(runButton);
    actions.appendChild(copyButton);
    actions.appendChild(exampleButton);
    actions.appendChild(clearButton);
    panel.appendChild(actions);

    var status = el('p', 'status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.appendChild(status);

    view.panel = panel;
    view.input = input;
    view.output = output;
    view.status = status;
    view.copyButton = copyButton;

    input.addEventListener('input', function () {
      resetCopy(view);
      scheduleConvert(view);
    });
    runButton.addEventListener('click', function () {
      resetCopy(view);
      convert(view);
    });
    copyButton.addEventListener('click', function () {
      copyOutput(view);
    });
    exampleButton.addEventListener('click', function () {
      fillExample(view);
    });
    clearButton.addEventListener('click', function () {
      clearTool(view);
    });

    return view;
  }

  /* ------------------------------------------------------------------ *
   * Theme
   * ------------------------------------------------------------------ */

  function currentTheme() {
    return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  }

  function applyTheme(theme) {
    var light = theme === 'light';
    document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
    themeButton.textContent = light ? 'Use dark mode' : 'Use light mode';
    themeButton.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
  }

  /* ------------------------------------------------------------------ *
   * Keyboard shortcuts
   * ------------------------------------------------------------------ */

  function handleGlobalKey(event) {
    var target = event.target;
    var tag = target && target.tagName ? target.tagName : '';
    var inText =
      tag === 'TEXTAREA' ||
      tag === 'INPUT' ||
      tag === 'SELECT' ||
      !!(target && target.isContentEditable);
    var hasMod = event.ctrlKey || event.metaKey;
    var key = event.key;

    // Ctrl/Cmd + Enter: run the active tool now.
    if (hasMod && !event.altKey && key === 'Enter') {
      event.preventDefault();
      var active = views[activeId];
      if (active) {
        resetCopy(active);
        convert(active);
      }
      return;
    }

    // Ctrl/Cmd + Shift + C: copy the output of the active tool.
    if (hasMod && event.shiftKey && !event.altKey && (key === 'C' || key === 'c')) {
      event.preventDefault();
      if (views[activeId]) copyOutput(views[activeId]);
      return;
    }

    // Escape: clear the active tool. Leave open dropdowns alone.
    if (key === 'Escape' && tag !== 'SELECT') {
      event.preventDefault();
      if (views[activeId]) clearTool(views[activeId]);
      return;
    }

    // 1-7: switch tools. Digits type text inside a box, so there the
    // shortcut only works with Alt held.
    if (!hasMod && !event.shiftKey && /^[1-9]$/.test(key)) {
      var position = Number(key) - 1;
      if (position < TOOLS.length && (event.altKey || !inText)) {
        event.preventDefault();
        switchTool(TOOLS[position].id, true);
      }
    }
  }

  /* ------------------------------------------------------------------ *
   * Start
   * ------------------------------------------------------------------ */

  function init() {
    themeButton = document.getElementById('theme-toggle');
    var tabsRoot = document.getElementById('tabs');
    var panelsRoot = document.getElementById('panels');

    TOOLS.forEach(function (tool, index) {
      var view = buildView(tool, index);
      views[tool.id] = view;
      tabsRoot.appendChild(view.tab);
      panelsRoot.appendChild(view.panel);
    });

    applyTheme(readStore(STORAGE_THEME) === 'light' ? 'light' : 'dark');
    themeButton.addEventListener('click', function () {
      var next = currentTheme() === 'light' ? 'dark' : 'light';
      applyTheme(next);
      writeStore(STORAGE_THEME, next);
    });

    var storedTool = readStore(STORAGE_TOOL);
    switchTool(views[storedTool] ? storedTool : TOOLS[0].id, false);

    document.addEventListener('keydown', handleGlobalKey);

    var toolLinks = document.querySelectorAll('[data-tool]');
    Array.prototype.forEach.call(toolLinks, function (link) {
      link.addEventListener('click', openFromLink);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
