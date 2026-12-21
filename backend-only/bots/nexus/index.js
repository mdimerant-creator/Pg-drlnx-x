'use strict';

const fs = require('fs');
const path = require('path');
const { kad, kadUnknown } = require('./lib/kad.js');
const { record } = require('./lib/analytics.js');
const { frame, runtime } = require('./lib/frame.js');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./config');
const { loadAll, commands } = require('./lib/registry');

const MENU_IMAGES = ['small_menu1.jpg'];
let lastMenuIdx = -1;

function pickMenuImagePath() {
  const available = MENU_IMAGES
    .map((f) => path.join(__dirname, 'assets', 'nexus', f))
    .filter((p) => fs.existsSync(p));
  if (available.length === 0) return null;
  let idx = Math.floor(Math.random() * available.length);
  if (available.length > 1 && idx === lastMenuIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (available.length - 1))) % available.length;
  }
  lastMenuIdx = idx;
  return available[idx];
}

function buildMenuCaption(prefix) {
  const loadedNames = [...commands.keys()].sort();
  const cmdLines = [
    `${prefix}menu - Menu principal`,
    `${prefix}help - Aide / Menu`,
    `${prefix}ping - Vitesse & statut`,
    `${prefix}alive - État du bot`,
    `${prefix}owner - Propriétaire`,
    `${prefix}info - Infos NEXUS`
  ];
  for (const name of loadedNames) {
    if (['menu', 'help', 'ping', 'alive', 'owner', 'info'].includes(name)) continue;
    const c = commands.get(name);
    const desc = c?.desc ? ` - ${c.desc}` : '';
    cmdLines.push(`${prefix}${name}${desc}`);
  }
  return frame(
    `MENU • ${config.botName} ${config.version}`,
    [
      `OWNER : ${config.ownerName}`,
      `PREFIX : [ ${prefix} ]`,
      `STATUS : ONLINE`,
      `COMMANDES : ${cmdLines.length}`,
      '',
      ...cmdLines
    ].join('\n')
  );
}

async function sendMenuWithPhoto(sock, jid, msg, prefix) {
  const caption = buildMenuCaption(prefix);
  const photoPath = pickMenuImagePath();
  console.log('>>> [NEXUS MENU] Foto:', photoPath, 'Existe:', Boolean(photoPath));
  if (photoPath) {
    try {
      const buf = fs.readFileSync(photoPath);
      console.log('>>> [NEXUS MENU] Buffer:', buf.length, 'bytes — voye kounye a...');
      await sock.sendMessage(jid, { image: buf, caption }, { quoted: msg });
      console.log('>>> [NEXUS MENU] ✅ Image+caption REUSSI');
      return;
    } catch (e) {
      console.log('>>> [NEXUS MENU] ❌ ERÈ:', e.message);
    }
  }
  await sock.sendMessage(jid, { text: caption }, { quoted: msg });
}

function attachHandlers(sock, options = {}) {
  loadAll();
  const prefix = options.prefix || config.prefix;
  const processedMessageIds = new Set();

  // Support alias lookup (e.g. stickercr aliases)
  const aliasMap = new Map();
  for (const [name, cmd] of commands.entries()) {
    aliasMap.set(name.toLowerCase(), cmd);
    if (Array.isArray(cmd?.alias)) {
      for (const a of cmd.alias) {
        if (typeof a === 'string' && a.trim()) aliasMap.set(a.toLowerCase(), cmd);
      }
    }
  }

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of (messages || [])) {
      try {
        if (!msg || !msg.message) continue;

        const msgId = msg.key?.id;
        if (msgId) {
          if (processedMessageIds.has(msgId)) continue;
          processedMessageIds.add(msgId);
          if (processedMessageIds.size > 5000) processedMessageIds.clear();
        }

        const jid = msg.key.remoteJid;
        const sender = msg.key.fromMe ? (sock.user?.id || msg.key.participant || jid) : (msg.key.participant || jid);
        const text =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          '';
        try { record(jid, sender, text); } catch {}
        if (!text.startsWith(prefix)) continue;

        const parts = text.slice(prefix.length).trim().split(/\s+/);
        const cmdName = (parts[0] || '').toLowerCase();
        if (!cmdName) continue;
        const args = parts.slice(1);

        const db = require('./lib/db');
        const clean = (v) => String(v || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
        const senderNum = clean(sender);
        const botNum = clean(sock.user?.id);
        const ownerNum = clean(config.ownerNumber);
        const ownerLid = clean(config.ownerLid);
        const OWNERS = [ownerNum, ownerLid, botNum].filter(Boolean);
        const isOwner = msg.key.fromMe === true || OWNERS.includes(senderNum);

        if (db.data.settings.mode === 'private' && !isOwner) continue;

        // Built-in core commands
        if (cmdName === 'menu' || cmdName === 'help' || cmdName === 'aide') {
          await sendMenuWithPhoto(sock, jid, msg, prefix);
          continue;
        }
        if (cmdName === 'ping') {
          const ramMb = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
          const body = [
            `STATUS : ONLINE`,
            `UPTIME : ${runtime(process.uptime() * 1000)}`,
            `RAM : ${ramMb} MB`,
            `PREFIX : [ ${prefix} ]`,
            `OWNER : ${config.ownerName}`
          ].join('\n');
          await sock.sendMessage(jid, { text: frame('PING', body) }, { quoted: msg });
          continue;
        }
        if (cmdName === 'alive') {
          await sock.sendMessage(
            jid,
            { text: frame('ALIVE', `${config.botName} ${config.version} actif\nUptime : ${runtime(process.uptime() * 1000)}`) },
            { quoted: msg }
          );
          continue;
        }
        if (cmdName === 'owner') {
          await sock.sendMessage(
            jid,
            { text: frame('OWNER', `Nom : ${config.ownerName}\nNuméro : ${config.ownerNumber}`) },
            { quoted: msg }
          );
          continue;
        }
        if (cmdName === 'info') {
          await sock.sendMessage(
            jid,
            { text: frame('INFO', `Bot : ${config.botName}\nVersion : ${config.version}\nCommandes chargées : ${commands.size}`) },
            { quoted: msg }
          );
          continue;
        }

        const cmd = aliasMap.get(cmdName);
        if (!cmd) {
          try { await sock.sendMessage(jid, { text: kadUnknown(cmdName, jid) }, { quoted: msg }); } catch {}
          continue;
        }
        if (cmd.ownerOnly && !isOwner) {
          await sock.sendMessage(jid, { text: 'Commande reservee au owner.' }, { quoted: msg });
          continue;
        }

        if (typeof cmd.run === 'function') {
          await cmd.run(sock, jid, msg, args, { sender, isOwner, text });
        } else if (typeof cmd.execute === 'function') {
          await cmd.execute(sock, msg, args, { sender, isOwner, text, jid });
        }
      } catch (e) {
        console.log('[NEXUS HANDLER]', e.message);
      }
    }
  });

  const totalCount = Math.max(commands.size, 6);
  return { bot: 'nexus', commandsCount: totalCount };
}

async function start() {
  const pairingNumber = process.env.PAIRING_NUMBER || config.ownerNumber;
  const sessionDir = process.env.SESSION_DIR || 'sessions';
  loadAll();
  console.log('NEXUS X ULTIMATE ' + config.version + ' - ' + commands.size + ' commandes');
  const { version } = await fetchLatestBaileysVersion();
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const sock = makeWASocket({
    retryRequestDelayMs: 2000,
    maxMsgRetryCount: 1,
    shouldSyncHistoryMessage: () => false,
    getMessage: async () => undefined,
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: ['Ubuntu', 'Chrome', '122.0.0.0'],
    syncFullHistory: false,
    markOnlineOnConnect: false
  });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    await new Promise((r) => setTimeout(r, 8000));
    try {
      const code = await sock.requestPairingCode(pairingNumber);
      console.log('KOD OU :', code);
    } catch (e) {
      console.log('Erè pairing:', e.message);
      process.exit(1);
    }
  }
  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'open') console.log('✅ CONNECTÉ — NEXUS X ULTIMATE en ligne');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code !== 440 && code !== 401 && code !== DisconnectReason.loggedOut) {
        setTimeout(start, 10000);
      }
    }
  });
  attachHandlers(sock);
}

if (require.main === module) {
  process.on('uncaughtException', (e) => { console.log('Erè kenbe, bot pa kraze:', e.message); });
  process.on('unhandledRejection', (e) => { console.log('Erè kenbe:', e && e.message ? e.message : e); });
  start();
}

module.exports = { attachHandlers, start, config, commands, kad };
