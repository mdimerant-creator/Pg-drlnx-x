'use strict';

const axios = require('axios');

function replyCard(text) {
  return `╭━━━━━〔 SYS 〕━━━━━╮\n┃ ╔▰▰▰▰▰▰▰▰▰╗\n┃      ║ [ KRYPTIX-MD ]\n┃ ╚▱▱▱▱▱▱▱▱▱╝\n┃ ⌬ ${text}\n╰━━━━━━━━━━━━━━━━━╯`;
}

// 1. .anime (Jikan API)
async function cmdAnime(sock, jid, m, query) {
  try {
    const q = (query || '').trim();
    const url = q
      ? `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1`
      : 'https://api.jikan.moe/v4/top/anime?limit=1';

    const res = await axios.get(url, { timeout: 12000 });
    const item = res.data && res.data.data && res.data.data[0];

    if (!item) {
      await sock.sendMessage(jid, { text: replyCard('Service anime indisponible, réessayez.') }, { quoted: m });
      return;
    }

    const titre = item.title;
    const genres = (item.genres || []).map((g) => g.name).join(', ') || 'Non spécifié';
    const imageUrl = item.images && item.images.jpg && (item.images.jpg.large_image_url || item.images.jpg.image_url);
    const texte = `Anime : ${titre}\nGenre : ${genres}`;

    if (imageUrl) {
      await sock.sendMessage(jid, { image: { url: imageUrl }, caption: replyCard(texte) }, { quoted: m });
    } else {
      await sock.sendMessage(jid, { text: replyCard(texte) }, { quoted: m });
    }
  } catch {
    await sock.sendMessage(jid, { text: replyCard('Service anime indisponible, réessayez.') }, { quoted: m });
  }
}

// 2. .waifu (waifu.pics API)
async function cmdWaifu(sock, jid, m) {
  try {
    const res = await axios.get('https://api.waifu.pics/sfw/waifu', { timeout: 12000 });
    const imageUrl = res.data && res.data.url;

    if (!imageUrl) {
      await sock.sendMessage(jid, { text: replyCard('Image indisponible, réessayez.') }, { quoted: m });
      return;
    }

    await sock.sendMessage(
      jid,
      { image: { url: imageUrl }, caption: replyCard('Waifu du moment') },
      { quoted: m }
    );
  } catch {
    await sock.sendMessage(jid, { text: replyCard('Image indisponible, réessayez.') }, { quoted: m });
  }
}

// 3. .dicton (20 dictons français exclusifs)
const dictonsFrancais = [
  'Tel père, tel fils.',
  'Petit à petit, l\'oiseau fait son nid.',
  'Qui sème le vent récolte la tempête.',
  'Après la pluie, le beau temps.',
  'L\'habit ne fait pas le moine.',
  'Mieux vaut tard que jamais.',
  'Qui vivra verra.',
  'Pierre qui roule n\'amasse pas mousse.',
  'Tout ce qui brille n\'est pas or.',
  'Les bons comptes font les bons amis.',
  'Il n\'y a pas de fumée sans feu.',
  'Chassez le naturel, il revient au galop.',
  'Aide-toi, le ciel t\'aidera.',
  'On ne fait pas d\'omelette sans casser des œufs.',
  'Rira bien qui rira le dernier.',
  'Faute avouée est à moitié pardonnée.',
  'Les absents ont toujours tort.',
  'À quelque chose malheur est bon.',
  'Il faut battre le fer pendant qu\'il est chaud.',
  'L\'union fait la force.'
];

async function cmdDicton(sock, jid, m) {
  const index = Math.floor(Math.random() * dictonsFrancais.length);
  const dicton = dictonsFrancais[index];
  await sock.sendMessage(jid, { text: replyCard(dicton) }, { quoted: m });
}

module.exports = { cmdAnime, cmdWaifu, cmdDicton };

