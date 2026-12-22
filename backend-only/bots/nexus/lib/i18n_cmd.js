'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const db = require('./db');
const { frame } = require('./frame');
const { getLangFor } = require('./lang');

function getLang(jid) {
  try {
    const g = jid && db.data?.groups?.[jid];
    if (g && g.lang && ['ht', 'fr', 'en'].includes(g.lang)) return g.lang;
    const l = String(getLangFor(jid) || 'ht').toLowerCase();
    if (l.startsWith('fr')) return 'fr';
    if (l.startsWith('en')) return 'en';
    return 'ht';
  } catch {
    return 'ht';
  }
}

function setLangFor(jid, lang) {
  const norm = String(lang || '').trim().toLowerCase();
  const code = norm.startsWith('fr') ? 'fr' : norm.startsWith('en') ? 'en' : 'ht';
  if (jid && jid.endsWith('@g.us')) {
    const g = db.getGroup(jid);
    g.lang = code;
  } else if (jid) {
    const u = db.getUser(jid);
    u.lang = code;
  } else {
    db.data.settings.langDefault = code;
  }
  db.save();
  return code;
}

function pick(jid, ht, fr, en) {
  const l = getLang(jid);
  if (l === 'fr') return fr !== undefined ? fr : ht;
  if (l === 'en') return en !== undefined ? en : (fr !== undefined ? fr : ht);
  return ht;
}

function cleanNum(v) {
  return String(v || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
}

function getQuotedMsg(msg) {
  return msg?.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
}

function getContextInfo(msg) {
  return (
    msg?.message?.extendedTextMessage?.contextInfo ||
    msg?.message?.imageMessage?.contextInfo ||
    msg?.message?.videoMessage?.contextInfo ||
    null
  );
}

function getMentioned(msg) {
  const ctx = getContextInfo(msg);
  return Array.isArray(ctx?.mentionedJid) ? ctx.mentionedJid : [];
}

function getTargetJid(msg, args) {
  const mentions = getMentioned(msg);
  if (mentions.length > 0) return mentions[0];
  const ctx = getContextInfo(msg);
  if (ctx?.participant) return ctx.participant;
  const num = cleanNum((args || [])[0]);
  if (num.length >= 7) return `${num}@s.whatsapp.net`;
  return null;
}

function getTextFromMsg(msg) {
  const m = msg?.message;
  if (!m) return '';
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  );
}

function getQuotedText(msg) {
  const q = getQuotedMsg(msg);
  if (!q) return '';
  return (
    q.conversation ||
    q.extendedTextMessage?.text ||
    q.imageMessage?.caption ||
    q.videoMessage?.caption ||
    ''
  );
}

function reply(sock, jid, msg, title, body, mentions) {
  const payload = { text: frame(title, body) };
  if (Array.isArray(mentions) && mentions.length > 0) payload.mentions = mentions;
  return sock.sendMessage(jid, payload, { quoted: msg });
}

async function getGroupInfoSafe(sock, jid) {
  if (!jid || !jid.endsWith('@g.us')) return null;
  try {
    return await sock.groupMetadata(jid);
  } catch {
    return null;
  }
}

function isParticipantAdmin(meta, jidOrNum) {
  if (!meta || !Array.isArray(meta.participants)) return false;
  const target = cleanNum(jidOrNum);
  if (!target) return false;
  const found = meta.participants.find((p) => cleanNum(p.id) === target);
  return Boolean(found && (found.admin === 'admin' || found.admin === 'superadmin'));
}

function getBotJid(sock) {
  const raw = sock?.user?.id || '';
  const num = cleanNum(raw);
  return num ? `${num}@s.whatsapp.net` : raw;
}

function makeTempPath(ext) {
  const cleanExt = String(ext || 'bin').replace(/^\./, '');
  return path.join(os.tmpdir(), `nexus_${Date.now()}_${Math.floor(Math.random() * 1e6)}.${cleanExt}`);
}

function cleanupFiles(...paths) {
  for (const p of paths) {
    try {
      if (p && fs.existsSync(p)) fs.unlinkSync(p);
    } catch {}
  }
}

function getSafeText(args, msg) {
  const joined = (args || []).join(' ').trim();
  if (joined) return joined;
  return getQuotedText(msg).trim();
}

function safeMathEval(expr) {
  const cleaned = String(expr || '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/,/g, '.')
    .replace(/[^0-9+\-*/().%\s^]/g, '');
  if (!cleaned.trim()) return null;
  const normalized = cleaned.replace(/\^/g, '**');
  try {
    const val = Function(`"use strict"; return (${normalized});`)();
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    return null;
  } catch {
    return null;
  }
}

function seededIndex(str, len) {
  let h = 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return len > 0 ? h % len : 0;
}

module.exports = {
  getLang,
  setLangFor,
  pick,
  cleanNum,
  getQuotedMsg,
  getContextInfo,
  getMentioned,
  getTargetJid,
  getTextFromMsg,
  getQuotedText,
  reply,
  getGroupInfoSafe,
  isParticipantAdmin,
  getBotJid,
  makeTempPath,
  cleanupFiles,
  getSafeText,
  safeMathEval,
  seededIndex
};
