'use strict';

const readline = require('readline');
const path = require('path');

const { paint, colors } = require('./colors');
const { loadParticipants } = require('./loader');
const { spinAnimation } = require('./roulette');
const { saveResult, formatHistory } = require('./logger');

const DEFAULT_FILE = path.join('data', 'participants.csv');

/**
 * Builds a line reader backed by a single persistent 'line' listener and a
 * queue. Unlike repeated rl.question() calls, this never drops input buffered
 * between prompts (important when stdin is piped, not just an interactive TTY).
 *
 * The returned function prints the prompt, then resolves with the next line,
 * or `null` once stdin reaches EOF / the interface closes.
 *
 * @param {readline.Interface} rl
 * @returns {(query?: string) => Promise<string|null>}
 */
function createReader(rl) {
  const queue = [];
  let pending = null;
  let closed = false;

  rl.on('line', (line) => {
    if (pending) {
      const resolve = pending;
      pending = null;
      resolve(line);
    } else {
      queue.push(line);
    }
  });

  rl.on('close', () => {
    closed = true;
    if (pending) {
      const resolve = pending;
      pending = null;
      resolve(null);
    }
  });

  return (query = '') =>
    new Promise((resolve) => {
      if (query) process.stdout.write(query);
      if (queue.length > 0) {
        resolve(queue.shift());
      } else if (closed) {
        resolve(null);
      } else {
        pending = resolve;
      }
    });
}

/** Prints the main menu. */
function printMenu() {
  const line = '='.repeat(33);
  console.log('');
  console.log(paint('*** СИСТЕМА РОЗЫГРЫША ПРИЗОВ ***', 'cyan', 'bold'));
  console.log(paint(line, 'cyan'));
  console.log(`${paint('1.', 'cyan', 'bold')} Запустить розыгрыш`);
  console.log(`${paint('2.', 'cyan', 'bold')} Просмотреть историю`);
  console.log(`${paint('3.', 'cyan', 'bold')} Выход`);
  console.log(paint(line, 'cyan'));
}

/**
 * Handles option 1: load participants, spin, announce, persist.
 * @param {(query?: string) => Promise<string|null>} ask
 */
async function runRaffle(ask) {
  const prompt =
    `Путь к файлу участников ` +
    paint(`[${DEFAULT_FILE}]`, 'gray') +
    ': ';
  const answer = await ask(prompt);
  if (answer === null) return; // EOF
  const trimmed = answer.trim();
  const filePath = trimmed === '' ? DEFAULT_FILE : trimmed;

  let participants;
  try {
    participants = loadParticipants(filePath);
  } catch (err) {
    console.log(paint(`[ОШИБКА] ${err.message}`, 'red', 'bold'));
    return;
  }

  console.log(paint(`Загружено участников: ${participants.length}`, 'cyan'));

  let winner;
  try {
    winner = await spinAnimation(participants);
  } catch (err) {
    console.log(paint(`[ОШИБКА] Сбой во время розыгрыша: ${err.message}`, 'red', 'bold'));
    return;
  }

  try {
    saveResult(winner, participants);
    console.log(paint('[OK] Результат сохранён в history.json', 'gray'));
  } catch (err) {
    console.log(paint(`[!] Не удалось сохранить результат: ${err.message}`, 'red'));
  }
}

/** Handles option 2: print history. */
function showHistory() {
  try {
    console.log('');
    console.log(formatHistory());
  } catch (err) {
    console.log(paint(`[ОШИБКА] Не удалось прочитать историю: ${err.message}`, 'red', 'bold'));
  }
}

/**
 * Starts the interactive CLI loop.
 * @returns {Promise<void>}
 */
async function startCLI() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  const ask = createReader(rl);

  // Ensure colors are reset if the user Ctrl+C's mid-animation.
  const cleanup = () => process.stdout.write(colors.reset);
  process.on('exit', cleanup);

  let running = true;
  while (running) {
    printMenu();
    const choice = await ask(paint('Выберите команду (1-3): ', 'cyan'));

    if (choice === null) {
      // stdin closed (EOF) — exit gracefully.
      break;
    }

    switch (choice.trim()) {
      case '1':
        await runRaffle(ask);
        break;
      case '2':
        showHistory();
        break;
      case '3':
        running = false;
        console.log(paint('До свидания!', 'cyan', 'bold'));
        break;
      default:
        console.log(paint('Неверная команда, попробуйте снова', 'red'));
        break;
    }
  }

  rl.close();
}

module.exports = { startCLI };
