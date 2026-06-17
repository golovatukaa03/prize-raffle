'use strict';

const { colors, paint } = require('./colors');

// Spinner frames — classic ASCII spinner. Renders in every terminal,
// including the legacy Windows 10 cmd raster font (no Unicode glyphs needed).
const SPINNER_FRAMES = ['|', '/', '-', '\\'];

/**
 * Picks a uniformly random winner from the participant list.
 * @param {Array<{id: string, name: string, contact: string}>} participants
 * @returns {{id: string, name: string, contact: string}}
 */
function pickWinner(participants) {
  if (!Array.isArray(participants) || participants.length === 0) {
    throw new Error('Список участников пуст — некого разыгрывать');
  }
  const index = Math.floor(Math.random() * participants.length);
  return participants[index];
}

/**
 * Returns a random participant name, used for the flickering display.
 * @param {Array<{name: string}>} participants
 * @returns {string}
 */
function randomName(participants) {
  return participants[Math.floor(Math.random() * participants.length)].name;
}

/**
 * Pads/truncates a name to a fixed width so the in-place line does not
 * leave leftover characters when a shorter name follows a longer one.
 * @param {string} name
 * @param {number} width
 * @returns {string}
 */
function fitWidth(name, width) {
  if (name.length > width) return name.slice(0, width - 3) + '...';
  return name.padEnd(width, ' ');
}

/**
 * Runs the "wheel of fortune" console animation, then resolves with a winner.
 *
 * Timing accelerates (delays shrink) and then decelerates (delays grow),
 * so the wheel visibly speeds up and then slows to a stop on the winner.
 *
 * @param {Array<{id: string, name: string, contact: string}>} participants
 * @param {object} [options]
 * @param {number} [options.steps=28] - number of animation frames
 * @param {function} [options.write] - sink for output (defaults to stdout); used in tests
 * @returns {Promise<{id: string, name: string, contact: string}>} the winner
 */
function spinAnimation(participants, options = {}) {
  if (!Array.isArray(participants) || participants.length === 0) {
    return Promise.reject(new Error('Список участников пуст — некого разыгрывать'));
  }

  const steps = options.steps || 28;
  const write = options.write || ((s) => process.stdout.write(s));
  const winner = pickWinner(participants);
  const width = Math.min(
    30,
    Math.max(...participants.map((p) => p.name.length), winner.name.length)
  );

  return new Promise((resolve) => {
    let step = 0;

    write('\n' + paint('Крутим колесо фортуны...', 'yellow', 'bold') + '\n\n');

    const tick = () => {
      const frame = SPINNER_FRAMES[step % SPINNER_FRAMES.length];
      // On the very last frame, show the actual winner instead of a random name.
      const isLast = step === steps - 1;
      const name = isLast ? winner.name : randomName(participants);
      const line = `  ${paint(frame, 'yellow')}  ${paint(fitWidth(name, width), 'yellow', 'bold')}`;

      write('\r' + line);

      step++;
      if (step >= steps) {
        // Clear the spinner line and announce the winner.
        write('\r' + ' '.repeat(width + 8) + '\r');
        write(
          '\n' +
            paint('*** ПОБЕДИТЕЛЬ: ', 'green', 'bold') +
            paint(winner.name, 'green', 'bold') +
            ' ***\n'
        );
        if (winner.contact) {
          write(paint(`   Контакт: ${winner.contact}`, 'cyan') + '\n');
        }
        write(paint(`   ID: ${winner.id}`, 'gray') + '\n\n');
        resolve(winner);
        return;
      }

      // Easing: delay follows a U-shape. Small in the middle (fast),
      // large at the ends (slow start, slow finish) -> visible deceleration.
      const progress = step / steps; // 0 -> 1
      const eased = Math.pow(Math.abs(progress - 0.5) * 2, 2); // 1 .. 0 .. 1
      const delay = 25 + eased * 215; // ms, ranges ~25ms (fast) to ~240ms (slow)
      setTimeout(tick, delay);
    };

    tick();
  });
}

module.exports = {
  pickWinner,
  spinAnimation,
  SPINNER_FRAMES,
};
