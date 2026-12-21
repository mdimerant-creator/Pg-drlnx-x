'use strict';

const { style } = require('./fontStyle');

const BOT_NAME = 'KRYPTIX-MD';

function replyCard(text) {
  const body = style(text);
  return [
    '╭━━━━━〔 SYS 〕━━━━━╮',
    '┃ ╔▰▰▰▰▰▰▰▰▰╗',
    `┃      ║ [ ${BOT_NAME} ]`,
    '┃ ╚▱▱▱▱▱▱▱▱▱╝',
    `┃ ⌬ ${body}`,
    '╰━━━━━━━━━━━━━━━━━╯'
  ].join('\n');
}

function suggestCommand(cmdName, keys, prefix = '.') {
  if (!cmdName || !Array.isArray(keys) || !keys.length) return null;
  const clean = String(cmdName).toLowerCase();
  let best = null;
  let bestScore = 0;

  for (const k of keys) {
    const target = String(k).toLowerCase();
    if (target.startsWith(clean.slice(0, 3)) || clean.startsWith(target.slice(0, 3))) {
      const score = Math.min(clean.length, target.length);
      if (score > bestScore) {
        bestScore = score;
        best = `${prefix}${target}`;
      }
    }
  }
  return best;
}

module.exports = { BOT_NAME, replyCard, suggestCommand };

