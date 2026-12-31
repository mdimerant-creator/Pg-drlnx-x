'use strict';

const { recordGroupMessage, cmdPurgeAll } = require('./commands/purgeAll');
const { setGroupAuthSock } = require('./commands/groupAuth');
const subMenus = require('./commands/subMenus');
const menuHandlers = require('./commands/menuHandlers');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const path = require('path');
const { CATALOG } = require('./commands/catalog');
const { HANDLERS } = require('./commands/handlers');
const { cmdDicton } = require('./commands/etap1');
const {
  cmdAnime,
  cmdWaifu,
  cmdNeko,
  cmdReaction,
  cmdManga,
  cmdCharacter,
  cmdQuoteAnime,
  cmdGifAnime,
  cmdAnimeImage
} = require('./commands/anime10');
const { cmdPicAnime, handleAnimeMediaCommand } = require('./commands/picanime');
const { DL_COMMANDS, handleDlCommand } = require('./commands/downloader');
const { BOT_NAME, replyCard, suggestCommand } = require('./commands/sysCard');
const { style } = require('./commands/fontStyle');
const { pingCard, formatUptime, formatRam, formatHaitiTime } = require('./commands/pingCard');

const config = {
  ownerName: 'Darlens',
  ownerNumber: process.env.OWNER_NUMBER || '18092508472'
};

const PREFIX = '.';
const MENU_IMAGES = ['small_menu1.jpg'];
let lastMenuIdx = -1;

function loadBanned(banFile) {
  try {
    if (!fs.existsSync(banFile)) return new Set();
    return new Set(JSON.parse(fs.readFileSync(banFile, 'utf8')));
  } catch {
    return new Set();
  }
}

function saveBanned(banFile, set) {
  try {
    fs.mkdirSync(path.dirname(banFile), { recursive: true });
    fs.writeFileSync(banFile, JSON.stringify([...set], null, 2));
  } catch {}
}

function extractPhone(jidOrLid) {
  const raw = String(jidOrLid || '').split('@')[0].split(':')[0];
  return raw.replace(/\D/g, '');
}

async function sendSys(sock, jid, m, text) {
  await sock.sendMessage(jid, { text: replyCard(text) }, { quoted: m });
}

function extractBody(msg) {
  if (!msg) return '';
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    msg.ephemeralMessage?.message?.conversation ||
    msg.ephemeralMessage?.message?.extendedTextMessage?.text ||
    ''
  );
}

function pickMenuImagePath() {
  const available = MENU_IMAGES
    .map((f) => path.join(__dirname, 'assets', 'kryptix', f))
    .filter((p) => fs.existsSync(p));
  if (available.length === 0) return null;
  let idx = Math.floor(Math.random() * available.length);
  if (available.length > 1 && idx === lastMenuIdx) {
    idx = (idx + 1 + Math.floor(Math.random() * (available.length - 1))) % available.length;
  }
  lastMenuIdx = idx;
  return available[idx];
}

async function sendMenuWithPhoto(sock, jid, m, captionText, logPrefix = 'KRYPTIX MENU') {
  const photoPath = pickMenuImagePath();
  console.log('>>> [' + logPrefix + '] Foto:', photoPath, 'Existe:', Boolean(photoPath));
  if (photoPath) {
    try {
      const buf = fs.readFileSync(photoPath);
      console.log('>>> [' + logPrefix + '] Buffer:', buf.length, 'bytes — voye kounye a...');
      await sock.sendMessage(jid, { image: buf, caption: captionText }, { quoted: m });
      console.log('>>> [' + logPrefix + '] ✅ Image+caption REUSSI');
      return;
    } catch (e) {
      console.log('>>> [' + logPrefix + '] ❌ ERÈ:', e.message);
    }
  }
  await sock.sendMessage(jid, { text: captionText }, { quoted: m });
}

function attachHandlers(sock, options = {}) {
  const prefix = options.prefix || PREFIX;
  const sessionDir = options.sessionDir || path.join(__dirname, 'session');
  const banFile = path.join(sessionDir, 'banned.json');
  const bannedUsers = loadBanned(banFile);
  const processedMessageIds = new Set();

  setGroupAuthSock(sock);

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const m of (messages || [])) {
      if (!m?.message) continue;

      recordGroupMessage(m);

      const msgId = m.key?.id;
      if (msgId) {
        if (processedMessageIds.has(msgId)) continue;
        processedMessageIds.add(msgId);
        if (processedMessageIds.size > 5000) processedMessageIds.clear();
      }

      const body = extractBody(m.message).trim();
      if (!body.startsWith(prefix)) continue;

      const jid = m.key.remoteJid;
      const botPhone = extractPhone(sock.user?.id);
      const sender = m.key.fromMe ? (botPhone || config.ownerNumber) : extractPhone(m.key.participant || jid);
      const isOwner = Boolean(m.key.fromMe) || sender === config.ownerNumber || (botPhone && sender === botPhone);

      const parts = body.slice(prefix.length).trim().split(/\s+/);
      const cmdName = (parts.shift() || '').toLowerCase();
      if (!cmdName) continue;
      const argsText = parts.join(' ').trim();

      if (bannedUsers.has(sender) && !isOwner) {
        await sendSys(sock, jid, m, 'Accès refusé').catch(() => {});
        continue;
      }

      try {
        if (cmdName === 'menu' || cmdName === 'help' || cmdName === 'aide') {
          await sendMenuWithPhoto(sock, jid, m, style(subMenus.menuPrincipal()), 'KRYPTIX MENU');
          continue;
        }

        if (cmdName === 'economenu') { await menuHandlers.handleEconomieMenu(sock, jid, m); continue; }
        if (cmdName === 'animemenu') { await menuHandlers.handleAnimeMenu(sock, jid, m); continue; }
        if (cmdName === 'ecolemenu') { await menuHandlers.handleEcoleMenu(sock, jid, m); continue; }
        if (cmdName === 'cuisinemenu') { await menuHandlers.handleCuisineMenu(sock, jid, m); continue; }
        if (cmdName === 'ownermenu') { await menuHandlers.handleOwnerMenu(sock, jid, m); continue; }
        if (cmdName === 'diversmenu') { await menuHandlers.handleDiversMenu(sock, jid, m); continue; }
        if (cmdName === 'dlmenu') { await menuHandlers.handleDlMenu(sock, jid, m); continue; }
        if (cmdName === 'aimenu') { await menuHandlers.handleAiMenu(sock, jid, m); continue; }
        if (cmdName === 'jeuxmenu') { await menuHandlers.handleJeuxMenu(sock, jid, m); continue; }
        if (cmdName === 'groupmenu') { await menuHandlers.handleGroupMenu(sock, jid, m); continue; }
        if (cmdName === 'outilsmenu') { await menuHandlers.handleOutilsMenu(sock, jid, m); continue; }
        if (cmdName === 'infomenu') { await menuHandlers.handleInfoMenu(sock, jid, m); continue; }
        if (cmdName === 'musiquemenu') { await menuHandlers.handleMusiqueMenu(sock, jid, m); continue; }

        if (cmdName === 'owner') {
          await sendSys(sock, jid, m, `Propriétaire : ${config.ownerName} (${config.ownerNumber})`);
          continue;
        }

        if (cmdName === 'ping') {
          let rank = isOwner ? 'OWNER' : 'USER';
          if (!isOwner && jid && jid.endsWith('@g.us')) {
            const meta = await sock.groupMetadata(jid).catch(() => null);
            const participantJid = m.key?.participant || '';
            const found = (meta?.participants || []).find((p) => p.id === participantJid);
            if (found && found.admin) rank = 'ADMIN';
          }
          const userName = (m.pushName && String(m.pushName).trim()) || (isOwner ? config.ownerName : sender) || 'Utilisateur';
          const card = pingCard(
            userName,
            rank,
            formatUptime(process.uptime()),
            formatRam(),
            formatHaitiTime(),
            'PUBLIC',
            CATALOG.size
          );
          await sock.sendMessage(jid, { text: style(card) }, { quoted: m });
          continue;
        }

        if (cmdName === 'alive') {
          await sendSys(sock, jid, m, `${BOT_NAME} actif (${Math.floor(process.uptime())}s)`);
          continue;
        }

        if (cmdName === 'info') {
          await sendSys(sock, jid, m, `${BOT_NAME} | ${CATALOG.size} commandes | Propriétaire : ${config.ownerNumber}`);
          continue;
        }

        if (cmdName === 'anime') { await cmdAnime(sock, jid, m, argsText); continue; }
        if (cmdName === 'waifu') { await cmdWaifu(sock, jid, m); continue; }
        if (cmdName === 'neko') { await cmdNeko(sock, jid, m); continue; }
        if (['hug', 'kiss', 'slap', 'pat', 'cry', 'smile', 'wave', 'dance'].includes(cmdName)) {
          await cmdReaction(sock, jid, m, cmdName);
          continue;
        }
        if (cmdName === 'manga') { await cmdManga(sock, jid, m); continue; }
        if (cmdName === 'character') { await cmdCharacter(sock, jid, m, argsText); continue; }
        if (cmdName === 'quote' && /^anime/i.test(argsText)) { await cmdQuoteAnime(sock, jid, m); continue; }
        if (cmdName === 'gif') { await cmdGifAnime(sock, jid, m); continue; }
        if (cmdName === 'animeimage') { await cmdAnimeImage(sock, jid, m); continue; }
        if (cmdName === 'picanime') { await cmdPicAnime(sock, jid, m, argsText); continue; }
        if (cmdName === 'dicton') { await cmdDicton(sock, jid, m); continue; }

        if (['photo', 'wallpaper', 'wallpaper4k', 'image', 'img', 'photoanime', 'personnage'].includes(cmdName)) {
          await handleAnimeMediaCommand(sock, jid, m, cmdName, argsText);
          continue;
        }

        if (DL_COMMANDS.includes(cmdName)) {
          await handleDlCommand(sock, jid, m, cmdName, argsText);
          continue;
        }

        if (cmdName === 'purgeall') {
          await cmdPurgeAll(sock, jid, m, argsText, { sender, isOwner });
          continue;
        }

        if (!CATALOG.has(cmdName)) {
          if (menuHandlers.SUBMENU_COMMANDS.has(cmdName)) continue;
          const guess = suggestCommand(cmdName, [...CATALOG.keys()], prefix);
          const msg = guess
            ? `Commande pa egziste : ${prefix}${cmdName}\nVoulez-vous dire : ${guess} ?\nTapez ${prefix}menu pour voir toutes les commandes`
            : `Commande pa egziste : ${prefix}${cmdName}\nTapez ${prefix}menu pour voir toutes les commandes`;
          await sendSys(sock, jid, m, msg);
          continue;
        }

        if (cmdName === 'ban' && argsText) {
          if (!isOwner) {
            await sendSys(sock, jid, m, 'Cette commande est réservée au Propriétaire : Darlens');
            continue;
          }
          bannedUsers.add(extractPhone(argsText));
          saveBanned(banFile, bannedUsers);
          await sendSys(sock, jid, m, `Banni : ${argsText}`);
          continue;
        }

        if (cmdName === 'unban' && argsText) {
          if (!isOwner) {
            await sendSys(sock, jid, m, 'Cette commande est réservée au Propriétaire : Darlens');
            continue;
          }
          bannedUsers.delete(extractPhone(argsText));
          saveBanned(banFile, bannedUsers);
          await sendSys(sock, jid, m, `Débanni : ${argsText}`);
          continue;
        }

        const handler = HANDLERS[cmdName];
        const out = handler
          ? await handler({ argsText, sender, jid, sock, m, isOwner, prefix })
          : 'Commande pa egziste';
        await sendSys(sock, jid, m, out);
      } catch (e) {
        console.log('[KRYPTIX HANDLER]', e.message);
        await sendSys(sock, jid, m, 'Échec, réessayez').catch(() => {});
      }
    }
  });

  return { bot: 'kryptix', commandsCount: CATALOG.size };
}

async function startBot() {
  const pairingNumber = process.env.PAIRING_NUMBER || config.ownerNumber;
  const sessionDir = process.env.SESSION_DIR || path.join(__dirname, 'session');
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: [BOT_NAME, 'Chrome', '1.0'],
    markOnlineOnConnect: false
  });

  sock.ev.on('creds.update', saveCreds);

  if (!state.creds.registered) {
    setTimeout(async () => {
      try {
        let c = await sock.requestPairingCode(pairingNumber);
        const clean = String(c || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
        const formatted = clean.length === 8 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : c;
        console.log('CODE PAIRING :', formatted);
      } catch (e) {
        console.log('Échec, réessayez :', e.message);
      }
    }, 3000);
  }

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'open') {
      console.log(`✅ ${BOT_NAME} CONNECTÉ - Propriétaire : ${config.ownerName}`);
    }
    if (connection === 'close') {
      const reason = lastDisconnect?.error?.output?.statusCode;
      if (reason !== DisconnectReason.loggedOut) {
        setTimeout(() => startBot().catch(() => {}), 3000);
      }
    }
  });

  attachHandlers(sock, { sessionDir });
}

if (require.main === module) {
  process.on('uncaughtException', () => {});
  process.on('unhandledRejection', () => {});
  startBot().catch(() => console.log('Échec, réessayez'));
}

module.exports = { attachHandlers, startBot, BOT_NAME, CATALOG };
