const fs = require('fs');
const path = require('path');
const { reply } = require('../utils/style');

const DB_PATH = path.join(__dirname, '..', 'eco.json');

function load() { try { return JSON.parse(fs.readFileSync(DB_PATH, 'utf8')); } catch { return {}; } }
function save(d) { fs.writeFileSync(DB_PATH, JSON.stringify(d, null, 2)); }
function get(id) {
  const d = load();
  if (!d[id]) { d[id] = { argent: 1000, banque: 0, niveau: 1 }; save(d); }
  return d[id];
}

const mod = {
  balance: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    const e = get(uid);
    return reply(sock, jid, `Argent : ${e.argent}€\nBanque : ${e.banque}€\nNiveau : ${e.niveau}`);
  },
  solde: async (sock, msg) => mod.balance(sock, msg),
  daily: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    const d = load(); const e = get(uid);
    e.argent += 500; d[uid] = e; save(d);
    return reply(sock, jid, `+500€ reçus ✅\nSolde : ${e.argent}€`);
  },
  work: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    const d = load(); const e = get(uid);
    const g = Math.floor(Math.random() * 200) + 50;
    e.argent += g; d[uid] = e; save(d);
    return reply(sock, jid, `Tu as gagné ${g}€ ✅\nSolde : ${e.argent}€`);
  },
  travail: async (sock, msg) => mod.work(sock, msg),
  bank: async (sock, msg) => mod.balance(sock, msg),
  banque: async (sock, msg) => mod.balance(sock, msg),
  deposit: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    const d = load(); const e = get(uid);
    const m = parseInt(args[0]);
    if (!m || m <= 0) return reply(sock, jid, 'Usage : .deposit <montant> ❌');
    if (m > e.argent) return reply(sock, jid, 'Fonds insuffisants ❌');
    e.argent -= m; e.banque += m; d[uid] = e; save(d);
    return reply(sock, jid, `Déposé ${m}€ en banque ✅`);
  },
  deposer: async (sock, msg, args) => mod.deposit(sock, msg, args),
  withdraw: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    const d = load(); const e = get(uid);
    const m = parseInt(args[0]);
    if (!m || m <= 0) return reply(sock, jid, 'Usage : .withdraw <montant> ❌');
    if (m > e.banque) return reply(sock, jid, 'Banque insuffisante ❌');
    e.banque -= m; e.argent += m; d[uid] = e; save(d);
    return reply(sock, jid, `Retiré ${m}€ ✅`);
  },
  retirer: async (sock, msg, args) => mod.withdraw(sock, msg, args),
  transfer: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .transfer <@membre> <montant> ❌');
    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const m = parseInt(args[1]);
    if (!mentioned.length || !m) return reply(sock, jid, 'Usage : .transfer <@membre> <montant> ❌');
    const d = load(); const sender = get(uid);
    if (sender.argent < m) return reply(sock, jid, 'Fonds insuffisants ❌');
    const target = mentioned[0];
    const receiver = get(target);
    sender.argent -= m; receiver.argent += m;
    d[uid] = sender; d[target] = receiver; save(d);
    return reply(sock, jid, `Transféré ${m}€ ✅`);
  },
  transferer: async (sock, msg, args) => mod.transfer(sock, msg, args),
  riche: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Classement des plus riches'),
  classement: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Classement'),
  shop: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Boutique : rien à acheter pour le moment'),
  boutique: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Boutique vide'),
  buy: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Achat non implémenté'),
  acheter: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Achat non implémenté'),
  inventory: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Inventaire vide'),
  inventaire: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Inventaire vide')
};

module.exports = mod;
