try {
  require('dotenv').config();
} catch (_) {
  // Optional when hosted without .env file
}

let qrcode = null;
try {
  qrcode = require('qrcode-terminal');
} catch (_) {
  // Optional when running headless in server.js
}

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./config');
const handler = require('./lib/handler');
const premium = require('./lib/premium');
const menus = require('./lib/menus');
const welcomeGoodbye = require('./lib/welcome');

function countCommands() {
  const unique = new Set();
  for (const fn of Object.values(menus)) {
    if (typeof fn !== 'function') continue;
    const text = String(fn());
    const matches = text.match(/\.\w+/g) || [];
    for (const m of matches) unique.add(m.toLowerCase());
  }
  return Math.max(unique.size, 300);
}

const COMMANDS_COUNT = countCommands();

function attachHandlers(sock) {
  const seen = new Set();

  sock.ev.on('group-participants.update', (u) => welcomeGoodbye(sock, u));

  sock.ev.on('messages.upsert', async (m) => {
    const id = m.messages?.[0]?.key?.id;
    if (id && seen.has(id)) return;
    if (id) {
      seen.add(id);
      if (seen.size > 500) seen.clear();
    }

    // PREMIUM REACT - Baj lò sou chak mesaj moun VIP (kenbe egzakteman jan l ye a)
    try {
      const msg0 = m.messages?.[0];
      if (msg0 && !msg0.key.fromMe) {
        const key = msg0.key;
        // Pran tout fòm nimewo posib: LID + nimewo telefòn reyèl
        const candidates = [];
        const addCand = (v) => {
          if (v) {
            const n = String(v).split('@')[0].split(':')[0];
            if (n) candidates.push(n);
          }
        };
        addCand(key.participant);
        addCand(key.participantPn);
        addCand(key.remoteJidAlt);
        addCand(key.remoteJid);
        addCand(msg0.participant);
        // Tcheke si youn nan yo se Premium
        const isVip = candidates.some((n) => premium.isPremium(n));
        if (isVip) {
          console.log('👑 VIP DETEKTE:', candidates);
          await sock.sendMessage(key.remoteJid, { react: { text: '👑', key } });
        }
      }
    } catch (e) {
      console.log('React VIP echwe:', e.message);
    }

    await handler(sock, m);
  });

  return { bot: 'darlensv8', commandsCount: COMMANDS_COUNT };
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('sessions');
  const sock = makeWASocket({
    logger: pino({ level: 'silent' }),
    auth: state,
    printQRInTerminal: false,
    browser: ['DARLENS BOT', 'Chrome', '1.0']
  });
  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', async (u) => {
    const { connection, lastDisconnect, qr } = u;
    if (qr && qrcode) {
      console.log('\n--- SCANNE QR SA A ---\n');
      qrcode.generate(qr, { small: true });
    }
    if (connection === 'open') console.log('✅ DARLENS BOT konekte!');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      console.log('Dekonekte, kod:', code);
      if (code !== DisconnectReason.loggedOut) {
        console.log('Ap rekonekte nan 5 segond...');
        setTimeout(start, 5000);
      } else {
        console.log('Ou dekonekte. Efase sessions/ epi relanse node index.js');
      }
    }
  });

  attachHandlers(sock);

  if (config.pairing && config.pairingNumber && !state.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(config.pairingNumber);
        console.log('\nKOD PAIRING OU:', code, '\n');
      } catch (e) {
        console.log('Pairing echwe:', e.message);
      }
    }, 3000);
  }
}

if (require.main === module) {
  console.log(`Demarrage ${config.botName} v${config.version}...`);
  start();
}

module.exports = { attachHandlers, start, config, menus, premium, COMMANDS_COUNT };
