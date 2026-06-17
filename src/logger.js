'use strict';

const fs = require('fs');
const path = require('path');

const { paint } = require('./colors');

// history.json lives in the project root (one level up from src/).
const HISTORY_PATH = path.join(__dirname, '..', 'history.json');

/**
 * Returns local date (YYYY-MM-DD) and time (HH:MM:SS) strings.
 * @param {Date} [now]
 * @returns {{date: string, time: string}}
 */
function timestamp(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return { date, time };
}

/**
 * Ensures history.json exists, returns its parsed contents.
 * Creates the file with an empty array if missing or unreadable/corrupt.
 * @returns {Array<object>}
 */
function getHistory() {
  if (!fs.existsSync(HISTORY_PATH)) {
    fs.writeFileSync(HISTORY_PATH, '[]', 'utf8');
    return [];
  }

  let text;
  try {
    text = fs.readFileSync(HISTORY_PATH, 'utf8');
  } catch (err) {
    throw new Error(`Не удалось прочитать историю (${HISTORY_PATH}): ${err.message}`);
  }

  if (text.trim() === '') return [];

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(
      `Файл истории повреждён (${HISTORY_PATH}): ${err.message}. ` +
        `Удалите или исправьте файл, чтобы продолжить.`
    );
  }

  return Array.isArray(data) ? data : [];
}

/**
 * Appends a raffle result to history.json and returns the saved record.
 * @param {{id: string, name: string, contact: string}} winner
 * @param {Array<{id: string, name: string, contact: string}>} participants
 * @returns {object} the record that was written
 */
function saveResult(winner, participants) {
  if (!winner || !winner.name) {
    throw new Error('Нельзя сохранить результат: не передан победитель');
  }

  const { date, time } = timestamp();
  const record = {
    date,
    time,
    participants: Array.isArray(participants) ? participants : [],
    winner: {
      id: winner.id,
      name: winner.name,
      contact: winner.contact || '',
    },
  };

  const history = getHistory();
  history.push(record);

  try {
    fs.writeFileSync(HISTORY_PATH, JSON.stringify(history, null, 2), 'utf8');
  } catch (err) {
    throw new Error(`Не удалось сохранить историю (${HISTORY_PATH}): ${err.message}`);
  }

  return record;
}

/**
 * Builds a human-readable, colored string of the whole history.
 * @returns {string}
 */
function formatHistory() {
  const history = getHistory();

  if (history.length === 0) {
    return paint('История пуста — розыгрышей ещё не было.', 'yellow');
  }

  const lines = [];
  lines.push(paint('=== ИСТОРИЯ РОЗЫГРЫШЕЙ ===', 'cyan', 'bold'));
  lines.push(paint('='.repeat(40), 'cyan'));

  history.forEach((rec, i) => {
    const count = Array.isArray(rec.participants) ? rec.participants.length : 0;
    const when = `${rec.date || '?'} ${rec.time || ''}`.trim();
    const winnerName = rec.winner && rec.winner.name ? rec.winner.name : '(неизвестно)';
    const contact = rec.winner && rec.winner.contact ? rec.winner.contact : '';

    lines.push(
      `${paint(`#${i + 1}`, 'bold')}  ${paint(when, 'gray')}`
    );
    lines.push(
      `   Победитель: ${paint(winnerName, 'green', 'bold')}` +
        (contact ? paint(`  (${contact})`, 'cyan') : '')
    );
    lines.push(paint(`   Участников: ${count}`, 'gray'));
    if (i < history.length - 1) lines.push('');
  });

  return lines.join('\n');
}

module.exports = {
  saveResult,
  getHistory,
  formatHistory,
  HISTORY_PATH,
  timestamp,
};
