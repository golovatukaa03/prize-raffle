'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Normalizes a raw record into the canonical participant shape.
 * Throws if required fields are missing.
 * @param {object} raw
 * @param {number} index - zero-based position, used for error messages and id fallback
 * @returns {{id: string, name: string, contact: string}}
 */
function normalizeParticipant(raw, index) {
  const name = raw.name != null ? String(raw.name).trim() : '';
  if (!name) {
    throw new Error(`Запись #${index + 1}: отсутствует обязательное поле "name"`);
  }
  const id = raw.id != null && String(raw.id).trim() !== ''
    ? String(raw.id).trim()
    : String(index + 1);
  const contact = raw.contact != null ? String(raw.contact).trim() : '';
  return { id, name, contact };
}

/**
 * Splits a single CSV line respecting double-quoted fields.
 * Supports escaped quotes ("") inside quoted fields.
 * @param {string} line
 * @returns {string[]}
 */
function splitCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++; // skip the escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields.map((f) => f.trim());
}

/**
 * Parses CSV text into an array of participants.
 * First non-empty line is treated as the header.
 * @param {string} text
 * @returns {Array<{id: string, name: string, contact: string}>}
 */
function parseCsv(text) {
  // Strip BOM and normalize line endings.
  const clean = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const lines = clean.split('\n').filter((line) => line.trim() !== '');

  if (lines.length === 0) {
    throw new Error('CSV-файл пустой: нет данных для загрузки');
  }
  if (lines.length === 1) {
    throw new Error('CSV-файл содержит только заголовок, нет ни одного участника');
  }

  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idIdx = header.indexOf('id');
  const nameIdx = header.indexOf('name');
  const contactIdx = header.indexOf('contact');

  if (nameIdx === -1) {
    throw new Error('CSV-файл некорректен: в заголовке нет колонки "name"');
  }

  const participants = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    const raw = {
      id: idIdx !== -1 ? cols[idIdx] : undefined,
      name: cols[nameIdx],
      contact: contactIdx !== -1 ? cols[contactIdx] : undefined,
    };
    participants.push(normalizeParticipant(raw, i - 1));
  }
  return participants;
}

/**
 * Reads a file as UTF-8, mapping a missing file to a clear error.
 * @param {string} filePath
 * @returns {string}
 */
function readFileOrThrow(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error(`Файл не найден: ${filePath}`);
    }
    if (err.code === 'EISDIR') {
      throw new Error(`Указанный путь — это папка, а не файл: ${filePath}`);
    }
    throw new Error(`Не удалось прочитать файл ${filePath}: ${err.message}`);
  }
  if (text.trim() === '') {
    throw new Error(`Файл пустой: ${filePath}`);
  }
  return text;
}

/**
 * Loads participants from a CSV file.
 * @param {string} filePath
 * @returns {Array<{id: string, name: string, contact: string}>}
 */
function loadFromCSV(filePath) {
  const text = readFileOrThrow(filePath);
  return parseCsv(text);
}

/**
 * Loads participants from a JSON file.
 * Accepts either a top-level array or an object with a "participants" array.
 * @param {string} filePath
 * @returns {Array<{id: string, name: string, contact: string}>}
 */
function loadFromJSON(filePath) {
  const text = readFileOrThrow(filePath);

  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new Error(`Некорректный JSON в файле ${filePath}: ${err.message}`);
  }

  let list = data;
  if (!Array.isArray(data) && data && Array.isArray(data.participants)) {
    list = data.participants;
  }

  if (!Array.isArray(list)) {
    throw new Error(
      `JSON-файл некорректен: ожидался массив участников или объект с полем "participants"`
    );
  }
  if (list.length === 0) {
    throw new Error('JSON-файл не содержит ни одного участника');
  }

  return list.map((raw, index) => normalizeParticipant(raw, index));
}

/**
 * Loads participants, picking the parser by file extension.
 * @param {string} filePath
 * @returns {Array<{id: string, name: string, contact: string}>}
 */
function loadParticipants(filePath) {
  if (!filePath || String(filePath).trim() === '') {
    throw new Error('Не указан путь к файлу участников');
  }

  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.csv':
      return loadFromCSV(filePath);
    case '.json':
      return loadFromJSON(filePath);
    default:
      throw new Error(
        `Неподдерживаемый формат файла "${ext || 'без расширения'}". Используйте .csv или .json`
      );
  }
}

module.exports = {
  loadFromCSV,
  loadFromJSON,
  loadParticipants,
  // exported for testing
  parseCsv,
  splitCsvLine,
  normalizeParticipant,
};
