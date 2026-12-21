const axios = require('axios');
const { reply } = require('../utils/style');

module.exports = {
  paroles: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, 'Usage : .paroles <artiste - titre> ❌');
    try {
      const r = await axios.get(`https://api.lyrics.ovh/v1/${encodeURIComponent(args.join(' '))}`);
      return reply(sock, jid, (r.data.lyrics || 'Aucune parole').slice(0, 1500));
    } catch {
      return reply(sock, jid, 'Paroles introuvables ❌');
    }
  },
  lyrics: async (sock, msg, args) => module.exports.paroles(sock, msg, args),
  play: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Recherche musique : ' + args.join(' ') + ' (nécessite API YouTube)'),
  pause: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Pause'),
  skip: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Skip'),
  stop: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Stop'),
  queue: async (sock, msg) => reply(sock, msg.key.remoteJid, 'File vide'),
  volume: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Volume : ' + (args[0] || '100')),
  chanson: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Chanson : ' + args.join(' ')),
  artiste: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Artiste : ' + args.join(' ')),
  album: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Album : ' + args.join(' ')),
  playlist: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Playlist vide'),
  radio: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Radio non disponible'),
  top: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Top musique'),
  nouveaute: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Nouveautés'),
  genre: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Genre : ' + args.join(' ')),
  instrumental: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Instrumental'),
  karaoke: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Karaoké'),
  remix: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Remix'),
  cover: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Cover')
};
