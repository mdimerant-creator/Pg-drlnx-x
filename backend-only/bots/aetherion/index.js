const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const path = require('path');
const { formatReply } = require('./utils/style');

const CONFIG = {
  NUMERO: process.env.PAIRING_NUMBER || '50958070727',
  OWNER: process.env.OWNER_NUMBER || '50958070727',
  PREFIXE: '.',
  AUTH_DIR: process.env.SESSION_DIR || 'auth_info'
};

const commandes = new Map();
let commandesChargees = false;

function chargerCommandes() {
  if (commandesChargees) return commandes;
  const dossier = path.join(__dirname, 'commandes');
  if (!fs.existsSync(dossier)) return commandes;
  for (const fichier of fs.readdirSync(dossier)) {
    if (!fichier.endsWith('.js') || fichier === 'menu.js') continue;
    try {
      const mod = require(path.join(dossier, fichier));
      if (mod && typeof mod === 'object') {
        for (const [nom, handler] of Object.entries(mod)) {
          commandes.set(nom.toLowerCase(), handler);
        }
      }
      console.log(`✅ Chargé: ${fichier} (${Object.keys(mod).length} commandes)`);
    } catch (e) { console.log(`❌ ${fichier}: ${e.message}`); }
  }
  const menuPath = path.join(dossier, 'menu.js');
  if (fs.existsSync(menuPath)) {
    try {
      const mod = require(menuPath);
      for (const [nom, handler] of Object.entries(mod)) {
        commandes.set(nom.toLowerCase(), handler);
      }
      console.log(`✅ Chargé (priorité): menu.js (${Object.keys(mod).length} commandes)`);
    } catch (e) { console.log(`❌ menu.js: ${e.message}`); }
  }
  commandesChargees = true;
  return commandes;
}

function attachHandlers(sock, options = {}) {
  chargerCommandes();
  const prefix = options.prefix || CONFIG.PREFIXE;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of (messages || [])) {
      if (!msg || !msg.message || msg.key.fromMe) continue;
      const texte = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
      if (!texte.startsWith(prefix)) continue;
      const args = texte.slice(prefix.length).trim().split(/\s+/);
      const cmdNom = (args.shift() || '').toLowerCase();
      if (!cmdNom) continue;
      const handler = commandes.get(cmdNom);
      if (!handler) continue;
      try {
        await handler(sock, msg, args);
      } catch (e) {
        console.log(`❌ Erreur .${cmdNom}:`, e.message);
        try {
          await sock.sendMessage(msg.key.remoteJid, { text: formatReply(`Erreur .${cmdNom} : ${e.message} ❌`) });
        } catch {}
      }
    }
  });

  return { bot: 'aetherion', commandsCount: commandes.size };
}

async function demarrer() {
  chargerCommandes();
  const { state, saveCreds } = await useMultiFileAuthState(CONFIG.AUTH_DIR);
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: false,
    browser: ["Ubuntu", "Chrome", "20.0.04"],
    logger: pino({ level: 'silent' })
  });
  sock.ev.on('creds.update', saveCreds);

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(CONFIG.NUMERO);
        console.log("\n╔══════════════════════════════════════╗");
        console.log("║  ✦  DRLNX - X — PAIRING CODE  ✦     ║");
        console.log("╚══════════════════════════════════════╝");
        console.log("PAIRING CODE POU " + CONFIG.NUMERO + " : " + code);
        console.log("👉 WhatsApp > Appareils liés > Lier avec numéro");
      } catch (e) { console.log("❌ Erreur pairing:", e.message); }
    }, 5000);
  }

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) {
        console.log("Reconnexion...");
        setTimeout(() => demarrer(), 3000);
      } else {
        console.log("Déconnecté. Supprime auth_info et relance.");
      }
    }
    if (connection === 'open') {
      console.log("BOT CONNECTÉ ✓ - " + CONFIG.NUMERO);
      console.log("📋 Commandes chargées:", commandes.size);
    }
  });

  attachHandlers(sock);
}

if (require.main === module) {
  demarrer().catch(e => console.log('❌ Fatal:', e.message));
}

module.exports = { attachHandlers, chargerCommandes, demarrer, CONFIG };
