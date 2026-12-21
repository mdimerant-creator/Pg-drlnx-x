'use strict';

const { CATEGORIES, CATALOG } = require('./catalog');
const { BOT_NAME } = require('./sysCard');

const MENU_HEADER = [
  '▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰',
  `            〔 ${BOT_NAME} 〕`,
  '▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱'
].join('\n');

const MENU_FOOTER = '✜═══════════════════✜';
const MAX_CHUNK_CHARS = 3400;

function resolveCategory(catFilter) {
  const key = String(catFilter || '').trim().toLowerCase();
  if (!key) return null;
  if (key === 'download' || key === 'telechargement' || key === 'téléchargement') {
    return CATEGORIES.find((c) => c.key === 'download');
  }
  if (key === 'ai' || key === 'ia') {
    return CATEGORIES.find((c) => c.key === 'ai');
  }
  if (key === 'groupe' || key === 'group') {
    return CATEGORIES.find((c) => c.key === 'groupe');
  }
  return CATEGORIES.find(
    (c) => c.key === key || c.label.toLowerCase() === key
  );
}

function buildCategoryLines(cat) {
  const cmds = [...CATALOG.values()].filter((c) => c.category === cat.key);
  const lines = [`║ ⌬ ── ${cat.label} ──`];
  for (const cmd of cmds) {
    lines.push(`║ ⌬ .${cmd.name} - ${cmd.desc}`);
  }
  return lines;
}

function buildMenuChunks(catFilter) {
  const allLines = [];

  if (catFilter) {
    const cat = resolveCategory(catFilter);
    if (!cat) {
      const avail = CATEGORIES.map((c) => c.key).join(', ');
      return [`${MENU_HEADER}\n║ ⌬ Catégorie introuvable. Options : ${avail}\n${MENU_FOOTER}`];
    }
    allLines.push(...buildCategoryLines(cat));
  } else {
    for (const cat of CATEGORIES) {
      allLines.push(...buildCategoryLines(cat));
    }
  }

  const chunks = [];
  let current = [MENU_HEADER];
  let currentLen = MENU_HEADER.length;

  for (const line of allLines) {
    const addLen = line.length + 1;
    if (current.length > 1 && currentLen + addLen + MENU_FOOTER.length > MAX_CHUNK_CHARS) {
      current.push(MENU_FOOTER);
      chunks.push(current.join('\n'));
      current = [MENU_HEADER, line];
      currentLen = MENU_HEADER.length + addLen;
    } else {
      current.push(line);
      currentLen += addLen;
    }
  }

  current.push(MENU_FOOTER);
  chunks.push(current.join('\n'));
  return chunks;
}

function countMenuCommands(chunks) {
  const text = chunks.join('\n');
  const matches = text.match(/^║ ⌬ \.[^─]/gm);
  return matches ? matches.length : 0;
}

module.exports = {
  MENU_HEADER,
  MENU_FOOTER,
  buildMenuChunks,
  countMenuCommands
};

