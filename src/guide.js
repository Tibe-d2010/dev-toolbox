/*
 * Dev Toolbox guide page - remembers the dark/light theme choice made on
 * the tools page and keeps the theme button working here. Nothing else.
 * The guide itself is plain HTML and works even if this script is blocked.
 */
(function () {
  'use strict';

  var STORAGE_THEME = 'devtoolbox.theme';

  function readTheme() {
    try {
      return window.localStorage.getItem(STORAGE_THEME);
    } catch (error) {
      return null;
    }
  }

  function writeTheme(value) {
    try {
      window.localStorage.setItem(STORAGE_THEME, value);
    } catch (error) {
      // Storage can be off. The guide still works, it just forgets the choice.
    }
  }

  function init() {
    var button = document.getElementById('theme-toggle');
    if (!button) return;

    function apply(theme) {
      var light = theme === 'light';
      document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
      button.textContent = light ? 'Use dark mode' : 'Use light mode';
      button.setAttribute('aria-label', light ? 'Switch to dark mode' : 'Switch to light mode');
    }

    apply(readTheme() === 'light' ? 'light' : 'dark');
    button.addEventListener('click', function () {
      var next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      apply(next);
      writeTheme(next);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
