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

async function envoyerPhotoOuErreur(sock, jid, imageUrl, caption) {
  if (!imageUrl) {
    return reply(sock, jid, 'API a pa disponib, eseye ankò nan 1 minit ❌');
  }
  return sock.sendMessage(jid, {
    image: { url: imageUrl },
    caption: formatReply(caption + ' ✅')
  });
}

async function reaction(sock, msg, tag) {
  const jid = msg.key.remoteJid;
  const url = await fetchImage(tag);
  return envoyerPhotoOuErreur(sock, jid, url, tag);
}

const mod = {
  picanime: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const sujet = args.join(' ').trim();
    let imageUrl = null;

    // Chèche karaktè a via Jikan (Naruto, etc.)
    if (sujet) {
      try {
        const j = await axios.get(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(sujet)}&limit=1`, { timeout: 5000 });
        const c = j.data?.data?.[0];
        if (c?.images?.jpg?.image_url) imageUrl = c.images.jpg.image_url;
      } catch (e) {}
    }

    if (!imageUrl) {
      try {
        const r = await axios.get('https://api.waifu.im/search?included_tags=maid', { timeout: 5000 });
        imageUrl = r.data?.images?.[0]?.url || null;
      } catch (e) {}
    }
    if (!imageUrl) {
      try {
        const r = await axios.get('https://nekos.best/api/v2/neko', { timeout: 5000 });
        imageUrl = r.data?.results?.[0]?.url || null;
      } catch (e) {}
    }

    const caption = sujet ? `Voici ton image : ${sujet}` : 'Voici ton image anime';
    return envoyerPhotoOuErreur(sock, jid, imageUrl, caption);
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
