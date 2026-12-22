'use strict';

const axios = require('axios');
const sharp = require('sharp');
const config = require('../config');
const db = require('../lib/db');
const analytics = require('../lib/analytics');
const { register, commands } = require('../lib/registry');
const {
  pick,
  getLang,
  setLangFor,
  cleanNum,
  getTargetJid,
  getQuotedMsg,
  reply,
  getGroupInfoSafe
} = require('../lib/i18n_cmd');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

function reg(name, desc, opts, run) {
  if (typeof opts === 'function') {
    run = opts;
    opts = {};
  }
  register({
    name,
    category: 'AUTRE',
    desc,
    ownerOnly: Boolean(opts.ownerOnly),
    alias: opts.alias || [],
    run
  });
}

async function getImgBuffer(msg) {
  const q = getQuotedMsg(msg);
  const img = msg?.message?.imageMessage || q?.imageMessage;
  if (!img) return null;
  const stream = await downloadContentFromMessage(img, 'image');
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

// Note: stickercr stays in its own existing commands/stickercr.js file (untouched!)

reg('8k', 'Amelyore kalite foto an definisyon wo (HD/8K)', async (sock, jid, msg) => {
  try {
    const buf = await getImgBuffer(msg);
    if (!buf) {
      return reply(sock, jid, msg, '8K', pick(jid, 'Reponn yon foto ak *.8k*.', 'Répondez à une photo avec *.8k*.', 'Reply to an image with *.8k*.'));
    }
    const meta = await sharp(buf).metadata();
    const targetW = Math.min((meta.width || 800) * 2, 2400);
    const out = await sharp(buf)
      .resize({ width: targetW, kernel: sharp.kernel.lanczos3 })
      .sharpen({ sigma: 1.4, m1: 0.8, m2: 2.0 })
      .modulate({ saturation: 1.12, brightness: 1.03 })
      .jpeg({ quality: 92 })
      .toBuffer();
    await sock.sendMessage(jid, { image: out, caption: pick(jid, '✨ Foto amelyore an HD/8K.', '✨ Photo améliorée en HD/8K.', '✨ Photo enhanced to HD/8K.') }, { quoted: msg });
  } catch (e) {
    await reply(sock, jid, msg, '8K', `❌ ${e.message}`);
  }
});

reg('activity', 'Montre aktivite mesaj gwoup la', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const topHours = Object.entries(g.hours || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([h, c]) => `🕐 ${h}h : ${c} msg`);
  const body = [
    pick(jid, `📊 Total mesaj : *${g.total || 0}*`, `📊 Total messages : *${g.total || 0}*`, `📊 Total messages : *${g.total || 0}*`),
    pick(jid, `👥 Manm aktif : *${Object.keys(g.members || {}).length}*`, `👥 Membres actifs : *${Object.keys(g.members || {}).length}*`, `👥 Active members : *${Object.keys(g.members || {}).length}*`),
    topHours.length ? topHours.join('\n') : pick(jid, 'Poko gen done lè pa lè.', 'Pas encore de données horaires.', 'No hourly data yet.')
  ].join('\n');
  await reply(sock, jid, msg, 'ACTIVITY', body);
});

reg('analyticsreset', 'Reyinisyalize estatistik gwoup la', async (sock, jid, msg, args, ctx) => {
  if (!ctx?.isOwner) {
    const meta = await getGroupInfoSafe(sock, jid);
    const senderNum = cleanNum(ctx?.sender);
    const isAdm = meta?.participants?.find((p) => cleanNum(p.id) === senderNum)?.admin;
    if (!isAdm) return reply(sock, jid, msg, 'ANALYTICS', pick(jid, 'Admin / Owner sèlman.', 'Admin / Owner uniquement.', 'Admin / Owner only.'));
  }
  analytics.resetGroup(jid);
  await reply(sock, jid, msg, 'ANALYTICS', pick(jid, '♻️ Statistik gwoup la reyinisyalize.', '♻️ Statistiques du groupe réinitialisées.', '♻️ Group analytics reset.'));
});

reg('block', 'Bloke yon itilizatè (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg, args) => {
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'BLOCK', pick(jid, 'Mansyone oswa ekri nimewo a.', 'Mentionnez ou indiquez le numéro.', 'Mention or provide the number.'));
  try {
    await sock.updateBlockStatus(target, 'block');
    await reply(sock, jid, msg, 'BLOCK', pick(jid, `🚫 ${cleanNum(target)} bloke.`, `🚫 ${cleanNum(target)} bloqué.`, `🚫 ${cleanNum(target)} blocked.`));
  } catch (e) {
    await reply(sock, jid, msg, 'BLOCK', `❌ ${e.message}`);
  }
});

reg('unblock', 'Debloke yon itilizatè (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg, args) => {
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'UNBLOCK', pick(jid, 'Mansyone oswa ekri nimewo a.', 'Mentionnez ou indiquez le numéro.', 'Mention or provide the number.'));
  try {
    await sock.updateBlockStatus(target, 'unblock');
    await reply(sock, jid, msg, 'UNBLOCK', pick(jid, `✅ ${cleanNum(target)} debloke.`, `✅ ${cleanNum(target)} débloqué.`, `✅ ${cleanNum(target)} unblocked.`));
  } catch (e) {
    await reply(sock, jid, msg, 'UNBLOCK', `❌ ${e.message}`);
  }
});

reg('blocklist', 'Montre lis nimewo ki bloke yo (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg) => {
  try {
    const list = await sock.fetchBlocklist();
    if (!list || !list.length) return reply(sock, jid, msg, 'BLOCKLIST', pick(jid, 'Pa gen okenn nimewo bloke.', 'Aucun numéro bloqué.', 'No blocked numbers.'));
    await reply(sock, jid, msg, 'BLOCKLIST', list.map((x, i) => `${i + 1}. ${cleanNum(x)}`).join('\n'));
  } catch (e) {
    await reply(sock, jid, msg, 'BLOCKLIST', `❌ ${e.message}`);
  }
});

reg('botsettings', 'Afiche paramèt aktyèl bot la', async (sock, jid, msg) => {
  const s = db.data.settings || {};
  const g = jid.endsWith('@g.us') ? db.getGroup(jid) : {};
  const body = [
    `⚙️ Mode : ${s.mode || 'public'}`,
    `🌐 Lang : ${getLang(jid).toUpperCase()}`,
    `🛠️ Maintenance : ${s.maintenance ? 'ON' : 'OFF'}`,
    jid.endsWith('@g.us') ? `🔗 Antilink : ${g.antilink ? 'ON' : 'OFF'}` : '',
    jid.endsWith('@g.us') ? `🛡️ Antispam : ${g.antispam ? 'ON' : 'OFF'}` : '',
    jid.endsWith('@g.us') ? `👋 Welcome : ${g.welcome ? 'ON' : 'OFF'}` : '',
    jid.endsWith('@g.us') ? `👋 Goodbye : ${g.goodbye ? 'ON' : 'OFF'}` : ''
  ].filter(Boolean).join('\n');
  await reply(sock, jid, msg, 'BOTSETTINGS', body);
});

reg('broadcast', 'Voye yon mesaj nan tout gwoup bot la ye yo (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg, args) => {
  const text = args.join(' ').trim();
  if (!text) return reply(sock, jid, msg, 'BROADCAST', pick(jid, 'Itilize : .broadcast mesaj ou', 'Usage : .broadcast votre message', 'Usage : .broadcast your message'));
  try {
    const groups = await sock.groupFetchAllParticipating();
    const ids = Object.keys(groups || {});
    let ok = 0;
    for (const gid of ids) {
      try {
        await sock.sendMessage(gid, { text: `📢 *BROADCAST NEXUS*\n\n${text}` });
        ok++;
      } catch {}
    }
    await reply(sock, jid, msg, 'BROADCAST', pick(jid, `✅ Voye nan ${ok}/${ids.length} gwoup.`, `✅ Envoyé dans ${ok}/${ids.length} groupes.`, `✅ Sent to ${ok}/${ids.length} groups.`));
  } catch (e) {
    await reply(sock, jid, msg, 'BROADCAST', `❌ ${e.message}`);
  }
});

reg('create', 'Kreye yon imaj / kat tèks stilik rapid', async (sock, jid, msg, args) => {
  const text = args.join(' ').trim() || 'NEXUS X ULTIMATE';
  const safe = text.slice(0, 60).replace(/[<>&"]/g, '');
  const svg = `<svg width="720" height="400" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0a1628"/><stop offset="100%" stop-color="#4c1d95"/></linearGradient></defs>
    <rect width="720" height="400" fill="url(#g)"/>
    <rect x="24" y="24" width="672" height="352" rx="26" fill="none" stroke="#38bdf8" stroke-width="4"/>
    <text x="360" y="195" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="38" font-weight="bold">${safe}</text>
    <text x="360" y="330" text-anchor="middle" fill="#38bdf8" font-family="sans-serif" font-size="20">POWERED BY NEXUS X ULTIMATE</text>
  </svg>`;
  try {
    const out = await sharp(Buffer.from(svg)).png().toBuffer();
    await sock.sendMessage(jid, { image: out, caption: `🎨 ${text}` }, { quoted: msg });
  } catch (e) {
    await reply(sock, jid, msg, 'CREATE', `❌ ${e.message}`);
  }
});

reg('groupstats', 'Estatistik gwoup aktyèl la', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const meta = await getGroupInfoSafe(sock, jid);
  const body = [
    meta ? `🏘️ ${meta.subject}` : '',
    meta ? `👥 Manm : ${meta.participants?.length || 0}` : '',
    `💬 Total mesaj : ${g.total || 0}`,
    `🔥 Manm aktif : ${Object.keys(g.members || {}).length}`,
    `📅 Jou anrejistre : ${Object.keys(g.days || {}).length}`
  ].filter(Boolean).join('\n');
  await reply(sock, jid, msg, 'GROUPSTATS', body);
});

reg('grouptrend', 'Tandans mesaj gwoup la sou dènye jou yo', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const days = Object.entries(g.days || {}).sort((a, b) => a[0].localeCompare(b[0])).slice(-7);
  if (!days.length) return reply(sock, jid, msg, 'GROUPTREND', pick(jid, 'Poko gen ase done pou tandans lan.', 'Pas encore assez de données.', 'Not enough data yet.'));
  const lines = days.map(([d, c]) => `${d} : ${'█'.repeat(Math.min(12, Math.max(1, Math.round(c / 3))))} (${c})`);
  await reply(sock, jid, msg, 'GROUPTREND', lines.join('\n'));
});

reg('hourlyreport', 'Rapò mesaj pa lè', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const entries = Object.entries(g.hours || {}).sort((a, b) => Number(a[0]) - Number(b[0]));
  if (!entries.length) return reply(sock, jid, msg, 'HOURLYREPORT', pick(jid, 'Poko gen done pa lè.', 'Pas encore de données horaires.', 'No hourly data yet.'));
  await reply(sock, jid, msg, 'HOURLYREPORT', entries.map(([h, c]) => `🕐 ${h.padStart(2, '0')}h : ${c}`).join('\n'));
});

reg('weeklyreport', 'Rapò 7 dènye jou gwoup la', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const entries = Object.entries(g.days || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 7);
  const sum = entries.reduce((acc, [, c]) => acc + c, 0);
  const lines = entries.length ? entries.map(([d, c]) => `📅 ${d} : ${c} msg`).join('\n') : pick(jid, 'Poko gen done semèn sa a.', 'Pas encore de données.', 'No data yet.');
  await reply(sock, jid, msg, 'WEEKLYREPORT', `📊 Total 7 jou : *${sum}*\n\n${lines}`);
});

reg('maintenance', 'Limen/Etenn mòd antretyen (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg, args) => {
  const arg = (args[0] || '').toLowerCase();
  const next = arg === 'on' ? true : arg === 'off' ? false : !db.data.settings.maintenance;
  db.data.settings.maintenance = next;
  db.data.settings.mode = next ? 'private' : 'public';
  db.save();
  await reply(sock, jid, msg, 'MAINTENANCE', next ? pick(jid, '🛠️ Antretyen : *ON* (prive)', '🛠️ Maintenance : *ON* (privé)', '🛠️ Maintenance : *ON* (private)') : pick(jid, '✅ Antretyen : *OFF* (piblik)', '✅ Maintenance : *OFF* (public)', '✅ Maintenance : *OFF* (public)'));
});

reg('menupr', 'Afiche rezime rapid kategori NEXUS yo', async (sock, jid, msg) => {
  const body = [
    `⚙️ SYSTEM (22)`,
    `👥 GROUP (96)`,
    `🤖 AI - GRATIS (97)`,
    `🎮 FUN (104)`,
    `🎨 MEDIA (98)`,
    `📥 DOWNLOAD (10)`,
    `✨ AUTRE (22)`,
    `━━━━━━━━━━`,
    `🤖 Total : *${commands.size}*`
  ].join('\n');
  await reply(sock, jid, msg, 'MENUPR', body);
});

reg('messagecount', 'Kont mesaj yon manm oswa tout gwoup la', async (sock, jid, msg, args) => {
  const g = analytics.getGroup(jid);
  const target = getTargetJid(msg, args);
  if (target) {
    const info = g.members?.[target] || { count: 0 };
    return reply(sock, jid, msg, 'MESSAGECOUNT', `👤 @${cleanNum(target)}\n💬 Mesaj : *${info.count || 0}*`, [target]);
  }
  await reply(sock, jid, msg, 'MESSAGECOUNT', pick(jid, `💬 Total mesaj gwoup la : *${g.total || 0}*`, `💬 Total messages du groupe : *${g.total || 0}*`, `💬 Total group messages : *${g.total || 0}*`));
});

reg('ownerinfo', 'Kat kontak konplè pwopriyetè a', async (sock, jid, msg) => {
  const body = [
    `👑 Owner : ${config.ownerName}`,
    `🤖 Bot : ${config.botName} ${config.version}`,
    `📱 Num : +${cleanNum(config.ownerNumber)}`,
    `🔗 https://wa.me/${cleanNum(config.ownerNumber)}`
  ].join('\n');
  await reply(sock, jid, msg, 'OWNERINFO', body);
});

reg('setlang', 'Chanje lang chat/gwoup la (ht / fr / en)', async (sock, jid, msg, args) => {
  const choice = (args[0] || '').toLowerCase();
  if (!['ht', 'fr', 'en'].includes(choice)) {
    return reply(sock, jid, msg, 'SETLANG', pick(jid, 'Itilize : .setlang ht | fr | en', 'Usage : .setlang ht | fr | en', 'Usage : .setlang ht | fr | en'));
  }
  const saved = setLangFor(jid, choice);
  await reply(sock, jid, msg, 'SETLANG', `✅ Lang : *${saved.toUpperCase()}*`);
});

reg('split', 'Separe yon foto an 2 pati (goch ak dwat)', async (sock, jid, msg) => {
  try {
    const buf = await getImgBuffer(msg);
    if (!buf) return reply(sock, jid, msg, 'SPLIT', pick(jid, 'Reponn yon foto ak *.split*.', 'Répondez à une image avec *.split*.', 'Reply to an image with *.split*.'));
    const meta = await sharp(buf).metadata();
    const half = Math.floor((meta.width || 2) / 2);
    const h = meta.height || 2;
    const left = await sharp(buf).extract({ left: 0, top: 0, width: half, height: h }).jpeg().toBuffer();
    const right = await sharp(buf).extract({ left: half, top: 0, width: half, height: h }).jpeg().toBuffer();
    await sock.sendMessage(jid, { image: left, caption: '⬅️ 1/2' }, { quoted: msg });
    await sock.sendMessage(jid, { image: right, caption: '➡️ 2/2' }, { quoted: msg });
  } catch (e) {
    await reply(sock, jid, msg, 'SPLIT', `❌ ${e.message}`);
  }
});

reg('topidentity', 'Afiche manm #1 ki pi aktif la', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const top = Object.entries(g.members || {}).sort((a, b) => (b[1].count || 0) - (a[1].count || 0))[0];
  if (!top) return reply(sock, jid, msg, 'TOPIDENTITY', pick(jid, 'Poko gen estatistik.', 'Pas encore de statistiques.', 'No stats yet.'));
  await reply(sock, jid, msg, 'TOPIDENTITY', `🏆 #1 @${cleanNum(top[0])}\n💬 ${top[1].count} mesaj`, [top[0]]);
});

reg('topmembers', 'Top 10 manm ki pi aktif nan gwoup la', async (sock, jid, msg) => {
  const g = analytics.getGroup(jid);
  const sorted = Object.entries(g.members || {}).sort((a, b) => (b[1].count || 0) - (a[1].count || 0)).slice(0, 10);
  if (!sorted.length) return reply(sock, jid, msg, 'TOPMEMBERS', pick(jid, 'Poko gen estatistik.', 'Pas encore de statistiques.', 'No stats yet.'));
  const lines = sorted.map(([id, info], idx) => `${idx + 1}. @${cleanNum(id)} — ${info.count} msg`);
  await reply(sock, jid, msg, 'TOPMEMBERS', lines.join('\n'), sorted.map(([id]) => id));
});
