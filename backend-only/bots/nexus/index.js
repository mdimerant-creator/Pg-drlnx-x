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

const MENU_SECTIONS = [
  ['SYSTEM', ['alive','bot','calc','help','id','info','language','menu','myid','owner','ping','private','public','report','restart','runtime','shutdown','speed','stats','support','uptime','version']],
  ['GROUP', ['add','admingroup','adminonly','admins','announce','antiflood','antilink','antilink2','antispam','approveall','avatar','checkadmin','checkbotadmin','clearwarns','close','closetime','del','demote','demoteall','ephemeral','gavatar','gcount','getgoodbye','getlanggroup','getrules2','getwelcome','ginfo','ginvite','gname','goodbye','goodbye2','groupcreated','grouphelp','groupid','groupinfo2','grouplink2','groupmenu','groupowner','groupsettings','hidetag','hidetag2','invite','kick','kickall','kickbots','kickinactive','kickwarn','leave','link','linkreset','listwarns','lockdown','members','mute','mute2','mutelist','newmembers','oldmembers','open','opentime','poll','poll2','promote','promoteall','randomadmin','rejectall','requestlist','restrict','revoke','rules','setdesc','setdesc2','setdesc3','setgoodbye','setlanggroup','setname','setrules','setsubject2','setwelcome','shuffle','tagadmin','tagadmins2','tagall','tagall2','tagrandom','unlock','unmute2','unrestrict','unwarn','unwarnall','vote','warn','warnall','warnings','welcome','welcome2']],
  ['AI - GRATIS', ['ad','advice','affirmation','ai','analyse','ask','bio','biology','blog','brainstorm','business','caption','chat','chemistry','code','compare','correct','coverletter','crypto','culture','customer','cv','dating','debate','diet','dream','email','essay','exam','expand','explain','finance','fitness','friendship','game','geography','goal','grammar','habit','hashtag','health','history','homework','horoscope','idea','imagine','instagram','interview','invest','jokeai','law','leadership','linkedin','lyrics','marketing','math','motivate','movie','music','negotiation','news','paraphrase','parenting','philosophy','physics','plan','poem','presentation','product','productivity','proscons','psychology','quiz','rap','recipe','relationship','religion','resume','rewrite','riddle','sales','shorten','slogan','speech','spelling','startup','story','study','summarize','teacher','time','title','translate','travel','tutor','write','youtube']],
  ['FUN', ['8ball','agefun','alien','angel','animal','aquaman','aura','babyname','batman','beauty','bestie','brave','captain','car','chaos','clown','coin','color','compliment','confession','crazy','crush','dare','deadpool','demon','destiny','dice','dragon','dreamfun','enemy','energy','evil','fairy','famous','fear','flash','food','fortune','funny','future','gamefun','ghost','guess','heaven','hell','hero','hulk','iq','ironman','joke','joker','karma','kind','king','lazy','love','lucky','magic','meme','mermaid','monster','mood','moviefun','namefun','nightmare','ninja','panic','paradise','past','pet','pickup','pirate','prince','princess','queen','rich','roast','robot','roulette','rps','secret','ship','shy','slot','smart','song','spiderman','sport','storm','superman','superpower','team','thor','truth','unicorn','vampire','vibe','villain','wish','witch','wizard','wolverine','wonder','zombie']],
  ['MEDIA', ['addfilter','addframe2','addlogo','addmusic','addtext','audioinfo','avatar2','blur','boomerang','bright','caption2','cartoon','circle','collage','compress','confetti','contrast','crop','cut','dark','download','enhance','fade','filter1','filter2','fire','flip','frame','glitch','glow','gray','heartfilter','imageinfo','invert','loop','mediaduration','mediasize','mediatype','meme2','merge','mirror','mutevideo','neon','outline','paint','pan','pixel','profile','rain','remove','resize','retro','reversevideo','rotate','sendimg','sepia','shadow','sketch','slide','slowmo','snow','sparkle','starfilter','sticker','sticker2','sticker3','stickeremoji','stickerid','stickerinfo','stickerlist','stickerpack','stickertext','threed','timelapse','toaudio','toaudio2','togif','toimg','tojpeg','tojpg','tomp3','tomp4','topng','tosticker','tovideo','tovoice','tovoice2','towebp','trim','unmute','upscale','videoinfo','vintage','vintage2','wallpaper','water','watermark','zoom']],
  ['DOWNLOAD', ['fbdl','igdl','photo','photoanime','play','tiktok','video','videol','ytmp3','ytmp4']],
  ['AUTRE', ['8k','activity','analyticsreset','block','blocklist','botsettings','broadcast','create','groupstats','grouptrend','hourlyreport','maintenance','menupr','messagecount','ownerinfo','setlang','split','stickercr','topidentity','topmembers','unblock','weeklyreport']]
];

function buildMenuCaption() {
  const total = MENU_SECTIONS.reduce((sum, [, list]) => sum + list.length, 0);
  const lines = [
    '╭━━━〔 NEXUS X ULTIMATE 〕━━━╮',
    `┃ 🤖 Total : ${total} kòmand`,
    '┃ 👑 Owner : NEXUS',
    '┃'
  ];
  for (const [label, cmds] of MENU_SECTIONS) {
    lines.push(`┃ ┏━━〔 ${label} (${cmds.length}) 〕━━┓`);
    for (const c of cmds) lines.push(`┃ ┃ ➤ .${c}`);
    lines.push('┃ ┗━━━━━━━━━━┛');
  }
  lines.push('┃');
  lines.push('┃ 💡 Ekri .menu pou wè tout');
  lines.push('╰━━━━〔 POWERED BY NEXUS 〕━━━━╯');
  return lines.join('\n');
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

  const antilink = require('./lib/antilink');
  const dbRef = require('./lib/db');
  const floodTracker = new Map();

  sock.ev.on('group-participants.update', async (update) => {
    try {
      const gid = update?.id;
      if (!gid || !gid.endsWith('@g.us')) return;
      const g = dbRef.getGroup(gid);
      const participants = update.participants || [];
      if (update.action === 'add' && g.welcome) {
        const tmpl = g.welcomeText || 'Byenvini @user nan gwoup la! 🎉';
        for (const p of participants) {
          const num = String(p).split('@')[0];
          await sock.sendMessage(gid, { text: tmpl.replace(/@user/gi, `@${num}`), mentions: [p] });
        }
      } else if (update.action === 'remove' && g.goodbye) {
        const tmpl = g.goodbyeText || 'Orevwa @user! 👋';
        for (const p of participants) {
          const num = String(p).split('@')[0];
          await sock.sendMessage(gid, { text: tmpl.replace(/@user/gi, `@${num}`), mentions: [p] });
        }
      }
    } catch {}
  });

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
        if (jid && jid.endsWith('@g.us') && !msg.key.fromMe) {
          try {
            const gCfg = require('./lib/db').getGroup(jid);
            if (gCfg.antilink) await antilink.check(sock, jid, msg);
            if (gCfg.antispam || gCfg.antiflood) {
              const key = `${jid}:${sender}`;
              const now = Date.now();
              const arr = (floodTracker.get(key) || []).filter((t) => now - t < 5000);
              arr.push(now);
              floodTracker.set(key, arr);
              if (arr.length >= 6) {
                floodTracker.set(key, []);
                try { await sock.sendMessage(jid, { delete: msg.key }); } catch {}
              }
            }
          } catch {}
        }
        const db = require('./lib/db');
        const clean = (v) => String(v || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '');
        const senderNum = clean(sender);
        const jidNum = clean(jid);
        const botNum = clean(sock.user?.id);
        const ownerNum = clean(config.ownerNumber);
        const ownerLid = clean(config.ownerLid);
        const WELCOME_OWNERS = new Set(['50958070727', '18092508472', ownerNum, ownerLid, botNum].filter(Boolean));
        const OWNERS = [ownerNum, ownerLid, botNum].filter(Boolean);
        const isOwner = msg.key.fromMe === true || OWNERS.includes(senderNum);
        const isGroup = Boolean(jid && jid.endsWith('@g.us'));
        const isSelfChat = Boolean(jidNum && (jidNum === botNum || jidNum === ownerNum || jidNum === ownerLid));
        const isCommand = Boolean(text && text.startsWith(prefix));

        // Trigger B: Send Fraktur welcome 1 time ONLY when a NEW non-owner user sends a FIRST NON-COMMAND DM
        // NEVER on commands (.ask, .menu, etc.), NEVER when owner/fromMe/self-chat writes.
        if (
          !msg.key.fromMe &&
          !isOwner &&
          !isGroup &&
          !isSelfChat &&
          !isCommand &&
          text.trim().length > 0 &&
          senderNum &&
          !WELCOME_OWNERS.has(senderNum)
        ) {
          if (!db.data.dejaBienvenue) db.data.dejaBienvenue = {};
          const alreadyFromServer = typeof options.isAlreadyWelcomed === 'function' && options.isAlreadyWelcomed(senderNum);
          if (!db.data.dejaBienvenue[senderNum] && !alreadyFromServer) {
            db.data.dejaBienvenue[senderNum] = Date.now();
            db.save();
            if (typeof options.markWelcomed === 'function') options.markWelcomed(senderNum);
            const welcomeText = [
              `𝕭𝖔𝖓𝖏𝖔𝖚𝖗 👋 𝕭𝖎𝖊𝖓𝖛𝖊𝖓𝖚 𝖘𝖚𝖗 ${config.botName} !`,
              '',
              '𝕿𝖆𝖕𝖊 .menu 𝖕𝖔𝖚𝖗 𝖛𝖔𝖎𝖗 𝖑𝖊𝖘 𝖈𝖔𝖒𝖒𝖆𝖓𝖉𝖊𝖘.',
              '',
              '𝕺𝖜𝖓𝖊𝖗 : +50958070727 / +18092508472'
            ].join('\n');
            const targetJid = `${senderNum}@s.whatsapp.net`;
            try { await sock.sendMessage(targetJid, { text: welcomeText }); } catch (e) { console.log('[NEXUS WELCOME ERR]', e.message); }
            continue;
          }
        }

        if (!isCommand) continue;

        const parts = text.slice(prefix.length).trim().split(/\s+/);
        const cmdName = (parts[0] || '').toLowerCase();
        if (!cmdName) continue;
        const args = parts.slice(1);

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
