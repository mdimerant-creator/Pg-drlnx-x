'use strict';

const axios = require('axios');

const BOT_NAME = 'KRYPTIX-MD';
const TIMEOUT = 12000;

function replyCard(text) {
  return [
    '╭━━━━━〔 SYS 〕━━━━━╮',
    '┃ ╔▰▰▰▰▰▰▰▰▰╗',
    `┃      ║ [ ${BOT_NAME} ]`,
    '┃ ╚▱▱▱▱▱▱▱▱▱╝',
    `┃ ⌬ ${text}`,
    '╰━━━━━━━━━━━━━━━━━╯'
  ].join('\n');
}

async function fetchBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: TIMEOUT,
    headers: { 'User-Agent': 'KRYPTIX-MD/1.0' }
  });
  return Buffer.from(res.data);
}

// 1. .anime (Jikan top/anime -> fallback Kitsu)
async function cmdAnime(sock, jid, m, query) {
  const q = String(query || '').trim();

  // 2. .anime naruto (Jikan ?q=... -> fallback AniList GraphQL)
  if (q) {
    try {
      const r = await axios.get(
        `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1`,
        { timeout: TIMEOUT }
      );
      const item = r.data && r.data.data && r.data.data[0];
      if (item) {
        const genres = (item.genres || []).map((g) => g.name).join(', ') || 'Non spécifié';
        const synopsis = String(item.synopsis || 'Aucun synopsis disponible.').slice(0, 220);
        const info = [
          `🎬 Anime : ${item.title}`,
          `Genre : ${genres}`,
          `Note : ${item.score ?? 'N/A'}/10`,
          `Épisodes : ${item.episodes ?? 'N/A'}`,
          `Synopsis : ${synopsis}`
        ].join('\n');
        const imgUrl = item.images && item.images.jpg && item.images.jpg.image_url;
        if (imgUrl) {
          await sock.sendMessage(jid, { image: { url: imgUrl }, caption: replyCard(info) }, { quoted: m });
        } else {
          await sock.sendMessage(jid, { text: replyCard(info) }, { quoted: m });
        }
        return;
      }
    } catch {}

    try {
      const gqlQuery = `
        query ($search: String) {
          Media(search: $search, type: ANIME) {
            title { romaji english }
            genres
            averageScore
            episodes
            description(asHtml: false)
            coverImage { large }
          }
        }
      `;
      const r = await axios.post(
        'https://graphql.anilist.co',
        { query: gqlQuery, variables: { search: q } },
        { timeout: TIMEOUT }
      );
      const media = r.data && r.data.data && r.data.data.Media;
      if (media) {
        const title = (media.title && (media.title.english || media.title.romaji)) || q;
        const genres = (media.genres || []).join(', ') || 'Non spécifié';
        const score = media.averageScore ? (media.averageScore / 10).toFixed(1) : 'N/A';
        const desc = String(media.description || 'Aucune description.').replace(/\s+/g, ' ').slice(0, 220);
        const info = [
          `🎬 Anime : ${title}`,
          `Genre : ${genres}`,
          `Note : ${score}/10`,
          `Épisodes : ${media.episodes ?? 'N/A'}`,
          `Synopsis : ${desc}`
        ].join('\n');
        const imgUrl = media.coverImage && media.coverImage.large;
        if (imgUrl) {
          await sock.sendMessage(jid, { image: { url: imgUrl }, caption: replyCard(info) }, { quoted: m });
        } else {
          await sock.sendMessage(jid, { text: replyCard(info) }, { quoted: m });
        }
        return;
      }
    } catch {}

    await sock.sendMessage(
      jid,
      { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
      { quoted: m }
    );
    return;
  }

  // 1. .anime sans argument (Jikan top/anime -> fallback Kitsu)
  try {
    const r = await axios.get('https://api.jikan.moe/v4/top/anime', { timeout: TIMEOUT });
    const list = r.data && r.data.data;
    if (Array.isArray(list) && list.length > 0) {
      const item = list[Math.floor(Math.random() * list.length)];
      const genres = (item.genres || []).map((g) => g.name).join(', ') || 'Non spécifié';
      const synopsis = String(item.synopsis || 'Aucun synopsis disponible.').slice(0, 220);
      const info = [
        `🎬 Anime : ${item.title}`,
        `Genre : ${genres}`,
        `Note : ${item.score ?? 'N/A'}/10`,
        `Épisodes : ${item.episodes ?? 'N/A'}`,
        `Synopsis : ${synopsis}`
      ].join('\n');
      const imgUrl = item.images && item.images.jpg && item.images.jpg.image_url;
      if (imgUrl) {
        await sock.sendMessage(jid, { image: { url: imgUrl }, caption: replyCard(info) }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: replyCard(info) }, { quoted: m });
      }
      return;
    }
  } catch {}

  try {
    const r = await axios.get('https://kitsu.io/api/edge/anime', { timeout: TIMEOUT });
    const list = r.data && r.data.data;
    if (Array.isArray(list) && list.length > 0) {
      const item = list[Math.floor(Math.random() * list.length)];
      const attr = item.attributes || {};
      const title = attr.canonicalTitle || 'Anime';
      const synopsis = String(attr.synopsis || 'Aucun synopsis disponible.').slice(0, 220);
      const info = [
        `🎬 Anime : ${title}`,
        'Genre : Kitsu',
        `Note : ${attr.averageRating ?? 'N/A'}`,
        `Épisodes : ${attr.episodeCount ?? 'N/A'}`,
        `Synopsis : ${synopsis}`
      ].join('\n');
      const imgUrl = attr.posterImage && (attr.posterImage.large || attr.posterImage.original);
      if (imgUrl) {
        await sock.sendMessage(jid, { image: { url: imgUrl }, caption: replyCard(info) }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: replyCard(info) }, { quoted: m });
      }
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 3. .waifu (Waifu.pics -> fallback Waifu.im)
async function cmdWaifu(sock, jid, m) {
  try {
    const r = await axios.get('https://api.waifu.pics/sfw/waifu', { timeout: TIMEOUT });
    const url = r.data && r.data.url;
    if (url) {
      await sock.sendMessage(jid, { image: { url }, caption: replyCard('Voici ta waifu !') }, { quoted: m });
      return;
    }
  } catch {}

  try {
    const r = await axios.get('https://api.waifu.im/search', { timeout: TIMEOUT });
    const url = r.data && r.data.images && r.data.images[0] && r.data.images[0].url;
    if (url) {
      await sock.sendMessage(jid, { image: { url }, caption: replyCard('Voici ta waifu !') }, { quoted: m });
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 4. .neko (Waifu.pics -> fallback Nekos.best)
async function cmdNeko(sock, jid, m) {
  try {
    const r = await axios.get('https://api.waifu.pics/sfw/neko', { timeout: TIMEOUT });
    const url = r.data && r.data.url;
    if (url) {
      await sock.sendMessage(jid, { image: { url }, caption: replyCard('Voici ton neko !') }, { quoted: m });
      return;
    }
  } catch {}

  try {
    const r = await axios.get('https://nekos.best/api/v2/neko', { timeout: TIMEOUT });
    const url = r.data && r.data.results && r.data.results[0] && r.data.results[0].url;
    if (url) {
      await sock.sendMessage(jid, { image: { url }, caption: replyCard('Voici ton neko !') }, { quoted: m });
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 5. .hug / .kiss / .slap / .pat / .cry / .smile / .wave / .dance
async function cmdReaction(sock, jid, m, reaction) {
  const act = String(reaction || 'hug').toLowerCase();

  try {
    const r = await axios.get(`https://api.waifu.pics/sfw/${act}`, { timeout: TIMEOUT });
    const url = r.data && r.data.url;
    if (url) {
      await sock.sendMessage(jid, { image: { url }, caption: replyCard(`Réaction : ${act}`) }, { quoted: m });
      return;
    }
  } catch {}

  if (['hug', 'kiss', 'pat'].includes(act)) {
    try {
      const r = await axios.get(`https://nekos.best/api/v2/${act}`, { timeout: TIMEOUT });
      const url = r.data && r.data.results && r.data.results[0] && r.data.results[0].url;
      if (url) {
        const buf = await fetchBuffer(url);
        await sock.sendMessage(jid, { video: buf, gifPlayback: true, caption: replyCard(`Réaction : ${act}`) }, { quoted: m });
        return;
      }
    } catch {}
  }

  try {
    const r = await axios.get(`https://api.otakugifs.xyz/gif?reaction=${encodeURIComponent(act)}`, { timeout: TIMEOUT });
    const url = r.data && r.data.url;
    if (url) {
      const buf = await fetchBuffer(url);
      await sock.sendMessage(jid, { video: buf, gifPlayback: true, caption: replyCard(`Réaction : ${act}`) }, { quoted: m });
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 6. .manga (Jikan top/manga)
async function cmdManga(sock, jid, m) {
  try {
    const r = await axios.get('https://api.jikan.moe/v4/top/manga', { timeout: TIMEOUT });
    const list = r.data && r.data.data;
    if (Array.isArray(list) && list.length > 0) {
      const item = list[Math.floor(Math.random() * list.length)];
      const authors = (item.authors || []).map((a) => a.name).join(', ') || 'Inconnu';
      const info = [
        `📚 Manga : ${item.title}`,
        `Auteur : ${authors}`,
        `Chapitres : ${item.chapters ?? 'N/A'}`,
        `Note : ${item.score ?? 'N/A'}/10`
      ].join('\n');
      const imgUrl = item.images && item.images.jpg && item.images.jpg.image_url;
      if (imgUrl) {
        await sock.sendMessage(jid, { image: { url: imgUrl }, caption: replyCard(info) }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: replyCard(info) }, { quoted: m });
      }
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 7. .character (Jikan characters)
async function cmdCharacter(sock, jid, m, query) {
  const q = (String(query || '').trim() || 'naruto');
  try {
    const r = await axios.get(
      `https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=1`,
      { timeout: TIMEOUT }
    );
    const item = r.data && r.data.data && r.data.data[0];
    if (item) {
      const info = [
        `🧑 Personnage : ${item.name}`,
        `Anime : ${q}`
      ].join('\n');
      const imgUrl = item.images && item.images.jpg && item.images.jpg.image_url;
      if (imgUrl) {
        await sock.sendMessage(jid, { image: { url: imgUrl }, caption: replyCard(info) }, { quoted: m });
      } else {
        await sock.sendMessage(jid, { text: replyCard(info) }, { quoted: m });
      }
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 8. .quote anime (Animechan uniquement)
async function cmdQuoteAnime(sock, jid, m) {
  try {
    const r = await axios.get('https://animechan.xyz/api/v2/quotes/random', { timeout: TIMEOUT });
    const d = r.data && r.data.data ? r.data.data : r.data;
    if (d && d.quote) {
      const animeName = (d.anime && (d.anime.name || d.anime)) || 'Anime';
      const charName = (d.character && (d.character.name || d.character)) || 'Personnage';
      await sock.sendMessage(
        jid,
        { text: replyCard(`« ${d.quote} » - ${charName} (${animeName})`) },
        { quoted: m }
      );
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 9. .gif anime (Otaku API -> fallback Pic.re)
async function cmdGifAnime(sock, jid, m) {
  try {
    const r = await axios.get('https://api.otakugifs.xyz/gif?reaction=hug', { timeout: TIMEOUT });
    const url = r.data && r.data.url;
    if (url) {
      const buf = await fetchBuffer(url);
      await sock.sendMessage(jid, { video: buf, gifPlayback: true, caption: replyCard('GIF anime') }, { quoted: m });
      return;
    }
  } catch {}

  try {
    const buf = await fetchBuffer('https://pic.re/image');
    await sock.sendMessage(jid, { image: buf, caption: replyCard('Image anime') }, { quoted: m });
    return;
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

// 10. .animeimage (Safebooru)
async function cmdAnimeImage(sock, jid, m) {
  try {
    const r = await axios.get(
      'https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&tags=anime',
      { timeout: TIMEOUT }
    );
    const posts = Array.isArray(r.data) ? r.data : [];
    const valid = posts.filter((p) => p && p.file_url);
    if (valid.length > 0) {
      const post = valid[Math.floor(Math.random() * valid.length)];
      await sock.sendMessage(jid, { image: { url: post.file_url }, caption: replyCard('Image Safebooru') }, { quoted: m });
      return;
    }
  } catch {}

  await sock.sendMessage(
    jid,
    { text: replyCard('Service anime indisponible, réessayez dans 1 minute.') },
    { quoted: m }
  );
}

module.exports = {
  cmdAnime,
  cmdWaifu,
  cmdNeko,
  cmdReaction,
  cmdManga,
  cmdCharacter,
  cmdQuoteAnime,
  cmdGifAnime,
  cmdAnimeImage
};

