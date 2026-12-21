const axios = require('axios');
const { reply } = require('../utils/style');

async function wiki(sock, msg, args) {
  const jid = msg.key.remoteJid;
  if (!args.length) return reply(sock, jid, 'Usage : .wiki <sujet> ❌');
  try {
    const r = await axios.get(`https://fr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(args.join(' '))}`);
    return reply(sock, jid, r.data.extract || 'Aucun résumé');
  } catch {
    return reply(sock, jid, 'Article introuvable ❌');
  }
}

module.exports = {
  wiki,
  definition: wiki,
  synonyme: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Synonyme de : ' + args.join(' ')),
  antonyme: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Antonyme de : ' + args.join(' ')),
  conjugaison: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Conjugaison de : ' + args.join(' ')),
  orthographe: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Orthographe : ' + args.join(' ')),
  grammaire: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Grammaire : ' + args.join(' ')),
  citation: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Citation aléatoire : La vie est belle'),
  proverbe: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Proverbe : Petit à petit, l\'oiseau fait son nid'),
  histoire: async (sock, msg, args) => wiki(sock, msg, args),
  geographie: async (sock, msg, args) => wiki(sock, msg, args),
  science: async (sock, msg, args) => wiki(sock, msg, args),
  maths: async (sock, msg, args) => wiki(sock, msg, args),
  physique: async (sock, msg, args) => wiki(sock, msg, args),
  chimie: async (sock, msg, args) => wiki(sock, msg, args),
  biologie: async (sock, msg, args) => wiki(sock, msg, args),
  informatique: async (sock, msg, args) => wiki(sock, msg, args),
  economie: async (sock, msg, args) => wiki(sock, msg, args),
  politique: async (sock, msg, args) => wiki(sock, msg, args),
  culture: async (sock, msg, args) => wiki(sock, msg, args)
};
