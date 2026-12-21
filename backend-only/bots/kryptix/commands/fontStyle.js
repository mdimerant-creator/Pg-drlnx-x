'use strict';

const UPPER_SCRIPT = {
  A: '𝑨', B: '𝑩', C: '𝑪', D: '𝑫', E: '𝑬', F: '𝑭', G: '𝑮', H: '𝑯', I: '𝑰',
  J: '𝑱', K: '𝑲', L: '𝑳', M: '𝑴', N: '𝑵', O: '𝑶', P: '𝑷', Q: '𝑸', R: '𝑹',
  S: '𝑺', T: '𝑻', U: '𝑼', V: '𝑽', W: '𝑾', X: '𝑿', Y: '𝒀', Z: '𝒁'
};

const LOWER_SCRIPT = {
  a: '𝒂', b: '𝒃', c: '𝒄', d: '𝒅', e: '𝒆', f: '𝒇', g: '𝒈', h: '𝒉', i: '𝒊',
  j: '𝒋', k: '𝒌', l: '𝒍', m: '𝒎', n: '𝒏', o: '𝒐', p: '𝒑', q: '𝒒', r: '𝒓',
  s: '𝒔', t: '𝒕', u: '𝒖', v: '𝒗', w: '𝒘', x: '𝒙', y: '𝒚', z: '𝒛'
};

const PROTECTED_TOKENS = [
  'KRYPTIX-MD',
  '18092508472',
  '▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰',
  '▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱',
  '╔═══════════════════╗',
  '╠═══════════════════╣',
  '╚═══════════════════╝',
  '〔 KRYPTIX-MD 〕',
  '〔 SYS 〕',
  '╭━━━━━〔 SYS 〕━━━━━╮',
  '╰━━━━━━━━━━━━━━━━━╯',
  '┏━━ 〔 SYS 〕 ━━┓',
  '✜═══════════════════✜',
  '║ ⌬'
];

function styleLettersOnly(str) {
  let out = '';
  for (const ch of String(str || '')) {
    if (UPPER_SCRIPT[ch]) out += UPPER_SCRIPT[ch];
    else if (LOWER_SCRIPT[ch]) out += LOWER_SCRIPT[ch];
    else out += ch;
  }
  return out;
}

function style(input) {
  const text = String(input ?? '');
  if (!text) return '';

  // Pa manyen bar download yo (4 stil egzak yo)
  if (/^(◈|⌬|✣|✧)\s+_.*_\s+[▱▰◇◆⬡⬢]+\s+\d+%$/.test(text.trim())) {
    return text;
  }

  const slots = [];
  const stash = (token) => {
    const id = `\uE000${slots.length}\uE001`;
    slots.push(token);
    return id;
  };

  let working = text;

  for (const tok of PROTECTED_TOKENS) {
    working = working.split(tok).join(stash(tok));
  }

  working = working.replace(/(^|[\s(:])(\.[a-z0-9_]+)/gi, (_, prefix, cmd) => {
    return `${styleLettersOnly(prefix)}${stash(cmd)}`;
  });

  working = styleLettersOnly(working);
  working = working.replace(/\uE000(\d+)\uE001/g, (_, idx) => slots[Number(idx)] ?? '');

  return working;
}

function wrapSendMessageWithStyle(sock) {
  if (!sock || sock.__kryptixStyled) return sock;
  const origSend = sock.sendMessage.bind(sock);

  sock.sendMessage = async (jid, content, options) => {
    const next = { ...content };
    if (typeof next.text === 'string') {
      next.text = style(next.text);
    }
    if (typeof next.caption === 'string') {
      next.caption = style(next.caption);
    }
    if (next.edit && typeof next.text === 'string') {
      next.text = style(next.text);
    }
    return origSend(jid, next, options);
  };

  sock.__kryptixStyled = true;
  return sock;
}

module.exports = { style, wrapSendMessageWithStyle };

