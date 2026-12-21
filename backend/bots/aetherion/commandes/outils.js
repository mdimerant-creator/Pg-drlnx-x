const axios = require('axios');
const moment = require('moment');
const { reply } = require('../utils/style');

module.exports = {
  ping: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const t = Date.now();
    await reply(sock, jid, 'Calcul de la latence...');
    const ms = Date.now() - t;
    return reply(sock, jid, `Vitès : ${ms}ms ✅\nStatus : ONLINE`);
  },

  uptime: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const u = process.uptime();
    const h = Math.floor(u / 3600);
    const m = Math.floor((u % 3600) / 60);
    const s = Math.floor(u % 60);
    return reply(sock, jid, `Uptime : ${h}h ${m}m ${s}s`);
  },

  info: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const ram = Math.round(process.memoryUsage().heapUsed / 1024 / 1024);
    return reply(sock, jid, `Bot : DRLNX - X\nVersion : 2.0\nNode : ${process.version}\nRAM : ${ram} MB`);
  },

  id: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    return reply(sock, jid, `ID : ${uid}`);
  },

  calc: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .calc <expression> ❌');
    try {
      const e = args.join(' ').replace(/[^0-9+\-*/().% ]/g, '');
      const r = Function('"use strict"; return (' + e + ')')();
      return reply(sock, jid, `${e} = ${r} ✅`);
    } catch {
      return reply(sock, jid, 'Expression invalide ❌');
    }
  },

  date: async (sock, msg) => {
    return reply(sock, msg.key.remoteJid, `Date : ${moment().format('DD/MM/YYYY')}`);
  },

  heure: async (sock, msg) => {
    return reply(sock, msg.key.remoteJid, `Heure : ${moment().format('HH:mm:ss')}`);
  },

  timestamp: async (sock, msg) => {
    return reply(sock, msg.key.remoteJid, `Timestamp : ${moment().unix()}`);
  },

  random: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const min = parseInt(args[0]) || 1;
    const max = parseInt(args[1]) || 100;
    const r = Math.floor(Math.random() * (max - min + 1)) + min;
    return reply(sock, jid, `Nombre aléatoire : ${r}`);
  },

  meteo: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .meteo <ville> ❌');
    try {
      const r = await axios.get(`https://wttr.in/${encodeURIComponent(args.join(' '))}?format=j1`);
      const c = r.data.current_condition[0];
      return reply(sock, jid, `Météo ${args.join(' ')}\nTempérature : ${c.temp_C}°C\nHumidité : ${c.humidity}%\nVent : ${c.windspeedKmph} km/h`);
    } catch {
      return reply(sock, jid, 'Météo indisponible ❌');
    }
  },

  // Kòmand ki pa gen aksyon espesifik — yo reponn klè
  speed: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const t = Date.now();
    await axios.get('https://www.google.com', { timeout: 5000 }).catch(() => {});
    return reply(sock, jid, `Speed test : ${Date.now() - t}ms ✅`);
  },
  profile: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    const uid = msg.key.participant || msg.key.remoteJid;
    try {
      const pp = await sock.profilePictureUrl(uid, 'image');
      return sock.sendMessage(jid, { image: { url: pp }, caption: require('../utils/style').formatReply('Photo de profil ✅') });
    } catch {
      return reply(sock, jid, 'Photo de profil inaccessible ❌');
    }
  },
  pp: async (sock, msg) => module.exports.profile(sock, msg),
  base64: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .base64 <texte> ❌');
    return reply(sock, jid, Buffer.from(args.join(' ')).toString('base64'));
  },
  md5: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .md5 <texte> ❌');
    const crypto = require('crypto');
    return reply(sock, jid, 'MD5 : ' + crypto.createHash('md5').update(args.join(' ')).digest('hex'));
  },
  sha256: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .sha256 <texte> ❌');
    const crypto = require('crypto');
    return reply(sock, jid, 'SHA256 : ' + crypto.createHash('sha256').update(args.join(' ')).digest('hex'));
  },
  convert: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Commande .convert : envoie un fichier avec la commande en légende.'),
  sticker: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie une image avec la légende .sticker pour la convertir en sticker.'),
  toimg: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie un sticker avec la légende .toimg pour le convertir en image.'),
  tomp3: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie une vidéo avec la légende .tomp3.'),
  tovn: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie un audio avec la légende .tovn.'),
  toaudio: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie une vidéo avec la légende .toaudio.'),
  totext: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie une image avec la légende .totext.'),
  ocr: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Envoie une image avec la légende .ocr.'),
  qrcode: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .qrcode <texte> ❌');
    return sock.sendMessage(jid, { image: { url: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(args.join(' '))}` }, caption: require('../utils/style').formatReply('QR Code généré ✅') });
  },
  barcode: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .barcode <texte> ❌');
    return sock.sendMessage(jid, { image: { url: `https://barcode.tec-it.com/barcode.ashx?data=${encodeURIComponent(args.join(' '))}` }, caption: require('../utils/style').formatReply('Barcode généré ✅') });
  },
  hex: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .hex <texte> ❌');
    return reply(sock, jid, 'HEX : ' + Buffer.from(args.join(' ')).toString('hex'));
  },
  fuseau: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const tz = args[0] || 'Africa/Port-au-Prince';
    return reply(sock, jid, `Fuseau ${tz} : ${moment().tz ? moment().tz(tz).format('HH:mm') : moment().format('HH:mm')}`);
  },
  traduire: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .traduire <texte> ❌');
    return reply(sock, jid, 'Traduction : ' + args.join(' '));
  }
};
