const axios = require('axios');
const { reply, formatReply } = require('../utils/style');

async function fetchImage(tag) {
  const t = String(tag).toLowerCase();
  const waifuMap = {
    kiss: 'hug', hug: 'hug', pat: 'pat', smug: 'smug',
    bonk: 'bonk', slap: 'slap', poke: 'poke', cuddle: 'hug',
    waifu: 'waifu', neko: 'neko', shinobu: 'waifu', megumin: 'waifu'
  };
  const nekoMap = {
    kiss: 'kiss', hug: 'hug', pat: 'pat', smug: 'smug',
    bonk: 'bonk', slap: 'slap', poke: 'poke', cuddle: 'cuddle',
    waifu: 'waifu', neko: 'neko', shinobu: 'waifu', megumin: 'waifu'
  };

  // 1) waifu.im
  try {
    const wt = waifuMap[t] || t;
    const r = await axios.get(`https://api.waifu.im/search?included_tags=${wt}`, { timeout: 5000 });
    if (r.data?.images?.[0]?.url) return r.data.images[0].url;
  } catch (e) {}

  // 2) nekos.best
  try {
    const nt = nekoMap[t] || 'neko';
    const r = await axios.get(`https://nekos.best/api/v2/${nt}`, { timeout: 5000 });
    if (r.data?.results?.[0]?.url) return r.data.results[0].url;
  } catch (e) {}

  // 3) otakugifs.xyz
  try {
    const r = await axios.get(`https://api.otakugifs.xyz/gif?reaction=${t}`, { timeout: 5000 });
    if (r.data?.url) return r.data.url;
  } catch (e) {}

  return null;
}

const { fetchRandomImageBuffer, fetchAnimeImageBuffer, downloadDirectMedia } = require('../../../lib/imageFetcher');

async function envoyerPhotoOuErreur(sock, jid, imageUrl, caption, fallbackQuery = '') {
  let dl = imageUrl ? await downloadDirectMedia(imageUrl) : null;
  if (!dl && fallbackQuery) {
    dl = await fetchAnimeImageBuffer(fallbackQuery, { botKey: 'aetherion' });
  }
  if (!dl || !dl.buffer) {
    return reply(sock, jid, 'API a pa disponib, eseye ankò nan 1 minit ❌');
  }
  return sock.sendMessage(jid, {
    image: dl.buffer,
    caption: formatReply(caption + ' ✅')
  });
}

async function reaction(sock, msg, tag) {
  const jid = msg.key.remoteJid;
  const url = await fetchImage(tag);
  return envoyerPhotoOuErreur(sock, jid, url, tag, `${tag} anime`);
}

const mod = {
  photo: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const sujet = args.join(' ').trim() || 'wallpaper';
    const got = await fetchRandomImageBuffer(sujet, { botKey: 'aetherion', is4k: false });
    if (!got || !got.buffer) {
      return reply(sock, jid, `Pa ka telechaje foto pou ${sujet} kounya ❌`);
    }
    return sock.sendMessage(jid, {
      image: got.buffer,
      caption: formatReply(`Photo : ${sujet} ✅`)
    });
  },

  wallpaper: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const sujet = args.join(' ').trim() || 'wallpaper';
    const got = await fetchRandomImageBuffer(sujet, { botKey: 'aetherion', is4k: false });
    if (!got || !got.buffer) {
      return reply(sock, jid, `Pa ka telechaje wallpaper pou ${sujet} kounya ❌`);
    }
    return sock.sendMessage(jid, {
      image: got.buffer,
      caption: formatReply(`Wallpaper : ${sujet} ✅`)
    });
  },

  wallpaper4k: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const sujet = args.join(' ').trim() || 'anime dark 4k';
    const got = await fetchRandomImageBuffer(sujet, { botKey: 'aetherion', is4k: true });
    if (!got || !got.buffer) {
      return reply(sock, jid, `Pa ka telechaje wallpaper 4K pou ${sujet} kounya ❌`);
    }
    return sock.sendMessage(jid, {
      image: got.buffer,
      caption: formatReply(`Wallpaper 4K : ${sujet} ✅`)
    });
  },

  picanime: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const sujet = args.join(' ').trim() || 'anime wallpaper';
    const got = await fetchAnimeImageBuffer(sujet, { botKey: 'aetherion', kind: 'character' });
    if (!got || !got.buffer) {
      return reply(sock, jid, 'API a pa disponib, eseye ankò nan 1 minit ❌');
    }
    const caption = args.length ? `Voici ton image : ${sujet}` : 'Voici ton image anime';
    return sock.sendMessage(jid, {
      image: got.buffer,
      caption: formatReply(caption + ' ✅')
    });
  },

  waifu: async (sock, msg) => reaction(sock, msg, 'waifu'),
  anime: async (sock, msg) => reaction(sock, msg, 'neko'),
  neko: async (sock, msg) => reaction(sock, msg, 'neko'),
  shinobu: async (sock, msg) => reaction(sock, msg, 'shinobu'),
  megumin: async (sock, msg) => reaction(sock, msg, 'megumin'),
  bully: async (sock, msg) => reaction(sock, msg, 'bonk'),
  cuddle: async (sock, msg) => reaction(sock, msg, 'cuddle'),
  hug: async (sock, msg) => reaction(sock, msg, 'hug'),
  kiss: async (sock, msg) => reaction(sock, msg, 'kiss'),
  pat: async (sock, msg) => reaction(sock, msg, 'pat'),
  smug: async (sock, msg) => reaction(sock, msg, 'smug'),
  bonk: async (sock, msg) => reaction(sock, msg, 'bonk'),
  slap: async (sock, msg) => reaction(sock, msg, 'slap'),
  poke: async (sock, msg) => reaction(sock, msg, 'poke')
};

module.exports = mod;
