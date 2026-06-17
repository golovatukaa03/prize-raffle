'use strict';

const { startCLI } = require('./src/cli');

startCLI().catch((err) => {
  console.error('\x1b[31mКритическая ошибка:\x1b[0m', err.message);
  process.exit(1);
});
