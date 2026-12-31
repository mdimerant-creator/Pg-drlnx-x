'use strict';

const axios = require('axios');
const { downloadDirectMedia, fetchAnimeImageBuffer } = require('../../../lib/imageFetcher');

async function sendImageBufferOrFallback(sock, jid, m, imgUrl, caption, fallbackQuery) {
  let dl = imgUrl ? await downloadDirectMedia(imgUrl) : null;
  if (!dl && fallbackQuery) dl = await fetchAnimeImageBuffer(fallbackQuery, { botKey: 'kryptix' });
  if (dl?.buffer) {
    await sock.sendMessage(jid, { image: dl.buffer, caption }, { quoted: m });
    return true;
  }
  return false;
}

const WAIFU_ENDPOINTS = {
  waifu: 'https://api.waifu.pics/sfw/waifu',
  neko: 'https://api.waifu.pics/sfw/neko',
  calin: 'https://api.waifu.pics/sfw/hug',
  salut: 'https://api.waifu.pics/sfw/wave',
  sourire: 'https://api.waifu.pics/sfw/smile',
  danse: 'https://api.waifu.pics/sfw/dance',
  applaudir: 'https://api.waifu.pics/sfw/yeet'
};

async function fetchJson(url, timeout = 12000) {
  const res = await axios.get(url, { timeout });
  return res.data;
}

async function handleAnimeCommand({ name, argsText, jid, sock, m }) {
  const query = String(argsText || '').trim();

  // 1. Images / réactions animé (waifu.pics uniquement, jamais de proverbe)
  if (Object.prototype.hasOwnProperty.call(WAIFU_ENDPOINTS, name)) {
    try {
      const data = await fetchJson(WAIFU_ENDPOINTS[name]);
      if (!data?.url) {
        return 'Image indisponible, réessayez.';
      }
      const ok = await sendImageBufferOrFallback(sock, jid, m, data.url, `Animé (${name})`, `${name} anime`);
      if (!ok) return 'Image indisponible, réessayez.';
      return `Image ${name} envoyée.`;
    } catch {
      return 'Image indisponible, réessayez.';
    }
  }

  // 2. Fiche animé (Jikan API)
  if (name === 'anime') {
    try {
      const url = query
        ? `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=1`
        : 'https://api.jikan.moe/v4/top/anime?limit=1';
      const data = await fetchJson(url);
      const item = data?.data?.[0];
      if (!item) {
        return 'Service anime indisponible, réessayez.';
      }
      const genres = (item.genres || []).map((g) => g.name).join(' / ') || 'Non spécifié';
      const score = item.score ? `${item.score}/10` : 'N/A';
      const episodes = item.episodes ?? 'N/A';
      const caption = [
        `🎬 Anime : ${item.title}`,
        `Genre : ${genres}`,
        `Note : ${score}`,
        `Épisodes : ${episodes}`
      ].join('\n');

      const imgUrl = item.images?.jpg?.large_image_url || item.images?.jpg?.image_url;
      await sendImageBufferOrFallback(sock, jid, m, imgUrl, caption, `${item.title} anime`);
      return caption;
    } catch {
      return 'Service anime indisponible, réessayez.';
    }
  }

  // 3. Fiche manga (Jikan API)
  if (name === 'manga') {
    try {
      const url = query
        ? `https://api.jikan.moe/v4/manga?q=${encodeURIComponent(query)}&limit=1`
        : 'https://api.jikan.moe/v4/top/manga?limit=1';
      const data = await fetchJson(url);
      const item = data?.data?.[0];
      if (!item) {
        return 'Service anime indisponible, réessayez.';
      }
      const chapters = item.chapters ?? 'N/A';
      const authors = (item.authors || []).map((a) => a.name).join(', ') || 'Inconnu';
      const caption = [
        `📚 Manga : ${item.title}`,
        `Auteur : ${authors}`,
        `Chapitres : ${chapters}`
      ].join('\n');

      const imgUrl = item.images?.jpg?.large_image_url || item.images?.jpg?.image_url;
      await sendImageBufferOrFallback(sock, jid, m, imgUrl, caption, `${item.title} manga`);
      return caption;
    } catch {
      return 'Service anime indisponible, réessayez.';
    }
  }

  // 4. Personnage animé (Jikan API)
  if (name === 'personnage') {
    if (!query) {
      return 'Utilisez : .personnage [nom]\nExemple : .personnage Naruto';
    }
    try {
      const data = await fetchJson(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(query)}&limit=1`);
      const item = data?.data?.[0];
      if (!item) {
        return 'Service anime indisponible, réessayez.';
      }
      const about = String(item.about || 'Aucune description disponible.')
        .replace(/\s+/g, ' ')
        .slice(0, 220);
      const caption = [
        `🧑 Personnage : ${item.name}`,
        `Description : ${about}`
      ].join('\n');

      const imgUrl = item.images?.jpg?.image_url;
      await sendImageBufferOrFallback(sock, jid, m, imgUrl, caption, `${item.name} anime`);
      return caption;
    } catch {
      return 'Service anime indisponible, réessayez.';
    }
  }

  return 'Service anime indisponible, réessayez.';
}

module.exports = { handleAnimeCommand };

