'use strict';

/**
 * ANSI escape codes for console coloring. No third-party dependencies.
 * Disabled automatically when output is not a TTY (e.g. piped to a file),
 * so logs stay clean.
 */
const enabled = process.stdout.isTTY;

const codes = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
};

const colors = {};
for (const [name, code] of Object.entries(codes)) {
  colors[name] = enabled ? code : '';
}

/**
 * Wraps text with one or more color codes and a trailing reset.
 * @param {string} text
 * @param {...string} styles - keys of the colors map (e.g. 'green', 'bold')
 * @returns {string}
 */
function paint(text, ...styles) {
  if (!enabled) return text;
  const prefix = styles.map((s) => colors[s] || '').join('');
  return `${prefix}${text}${colors.reset}`;
}

module.exports = { colors, paint, enabled };
