'use strict';

const { style } = require('./fontStyle');
const { replyCard } = require('./sysCard');
const { checkGroupAdmins } = require('./groupAuth');

const BAR_STYLES = [
  { prefix: '◈ _𝗱𝗼𝘄𝗻𝗹𝗼𝗮𝗱_', empty: '▱', full: '▰' },
  { prefix: '⌬ _𝖉𝖔𝖜𝖓𝖑𝖔𝖆𝖉_', empty: '◇', full: '◆' },
  { prefix: '✣ _𝘥𝘰𝘸𝘯𝘭𝘰𝘢𝘥_', empty: '⬡', full: '⬢' },
  { prefix: '✧ _𝙙𝙤𝙬𝙣𝙡𝙤𝙖𝙙_', empty: '▱', full: '▰' }
];

const groupMessageStore = new Map();
const MAX_STORED_PER_GROUP = 250;

function recordGroupMessage(msg) {
  const jid = msg?.key?.remoteJid;
  const id = msg?.key?.id;
  if (!jid || !id || !jid.endsWith('@g.us')) return;

  let list = groupMessageStore.get(jid);
  if (!list) {
    list = [];
    groupMessageStore.set(jid, list);
  }

  if (!list.some((k) => k.id === id)) {
    list.push({
      remoteJid: jid,
      id,
      fromMe: Boolean(msg.key.fromMe),
      participant: msg.key.participant || undefined
    });
    if (list.length > MAX_STORED_PER_GROUP) {
      list.splice(0, list.length - MAX_STORED_PER_GROUP);
    }
  }
}

function formatBox(lines) {
  return [
    '╔═══════════════════╗',
    '║ 〔 KRYPTIX-MD 〕',
    '╠═══════════════════╣',
    ...lines.map((l) => `║ ⌬ ${style(l)}`),
    '╚═══════════════════╝'
  ].join('\n');
}

function buildBarText(barStyle, pct) {
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = Math.max(0, Math.min(4, Math.round(clamped / 25)));
  const bar = barStyle.full.repeat(filled) + barStyle.empty.repeat(4 - filled);
  return `${barStyle.prefix} ${bar} ${clamped}%`;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function cmdPurgeAll(sock, jid, m, argsText, { sender, isOwner }) {
  if (!jid.endsWith('@g.us')) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Cette commande est réservée aux groupes.') },
      { quoted: m }
    );
    return;
  }

  let auth;
  try {
    auth = await checkGroupAdmins(sock, jid, sender, isOwner);
  } catch {
    await sock.sendMessage(
      jid,
      { text: replyCard('Impossible de vérifier les droits du groupe.') },
      { quoted: m }
    );
    return;
  }

  if (!auth.isSenderAdmin) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Seuls les admins peuvent utiliser cette commande.') },
      { quoted: m }
    );
    return;
  }

  if (!auth.isBotAdmin) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Le bot doit être admin pour utiliser cette commande.') },
      { quoted: m }
    );
    return;
  }

  const confirmArg = String(argsText || '').trim().toLowerCase();
  if (confirmArg !== 'oui') {
    await sock.sendMessage(
      jid,
      {
        text: formatBox([
          'Attention !',
          'Cette commande va supprimer TOUS les messages du groupe.',
          'Tapez .purgeall oui pour confirmer.'
        ])
      },
      { quoted: m }
    );
    return;
  }

  const stored = [...(groupMessageStore.get(jid) || [])];
  if (m?.key?.id && !stored.some((k) => k.id === m.key.id)) {
    stored.push(m.key);
  }

  const chosenBar = BAR_STYLES[Math.floor(Math.random() * BAR_STYLES.length)];
  const barMsg = await sock.sendMessage(jid, { text: buildBarText(chosenBar, 0) });

  let failedCount = 0;
  let lastBucket = 0;
  const total = stored.length;

  for (let i = 0; i < total; i++) {
    const key = stored[i];
    try {
      await sock.sendMessage(jid, { delete: key });
    } catch {
      failedCount++;
    }

    const pct = Math.min(99, Math.floor(((i + 1) / total) * 100));
    const bucket = Math.floor(pct / 25) * 25;
    if (bucket > lastBucket && barMsg?.key) {
      lastBucket = bucket;
      await sock.sendMessage(jid, {
        text: buildBarText(chosenBar, bucket),
        edit: barMsg.key
      }).catch(() => {});
    }
    await sleep(120);
  }

  if (barMsg?.key) {
    await sock.sendMessage(jid, {
      text: buildBarText(chosenBar, 100),
      edit: barMsg.key
    }).catch(() => {});
    await sleep(250);
    await sock.sendMessage(jid, { delete: barMsg.key }).catch(() => {});
  }

  if (failedCount > 0 || total === 0) {
    await sock.sendMessage(
      jid,
      {
        text: formatBox([
          'Purge partiel',
          'Certains messages anciens ne peuvent pas être supprimés.'
        ])
      },
      { quoted: m }
    );
    return;
  }

  await sock.sendMessage(
    jid,
    {
      text: formatBox([
        'Purge terminée ✓',
        'Tous les messages ont été supprimés.'
      ])
    },
    { quoted: m }
  );
}

module.exports = { recordGroupMessage, cmdPurgeAll };

