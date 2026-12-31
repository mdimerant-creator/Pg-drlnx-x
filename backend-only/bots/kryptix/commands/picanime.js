'use strict';

const axios = require('axios');
const { style } = require('./fontStyle');
const { replyCard } = require('./sysCard');

const TIMEOUT = 20000;
const MIN_HD_SIDE = 1080;

const BAR_STYLES = [
  { prefix: '◈ _𝗱𝗼𝘄𝗻𝗹𝗼𝗮𝗱_', empty: '▱', full: '▰' },
  { prefix: '⌬ _𝖉𝖔𝖜𝖓𝖑𝖔𝖆𝖉_', empty: '◇', full: '◆' },
  { prefix: '✣ _𝘥𝘰𝘸𝘯𝘭𝘰𝘢𝘥_', empty: '⬡', full: '⬢' },
  { prefix: '✧ _𝙙𝙤𝙬𝙣𝙡𝙤𝙖𝙙_', empty: '▱', full: '▰' }
];

function formatSearchBox(query) {
  return [
    '╔═══════════════════╗',
    '║ 〔 KRYPTIX-MD 〕',
    '╠═══════════════════╣',
    `║ ⌬ ${style('Recherche en cours...')}`,
    `║ ⌬ ${style(`Requête : ${query}`)}`,
    `║ ⌬ ${style('Veuillez patienter...')}`,
    '╚═══════════════════╝'
  ].join('\n');
}

function buildBarText(barStyle, pct) {
  const clamped = Math.max(0, Math.min(100, pct));
  const filled = Math.max(0, Math.min(4, Math.round(clamped / 25)));
  const bar = barStyle.full.repeat(filled) + barStyle.empty.repeat(4 - filled);
  return `${barStyle.prefix} ${bar} ${clamped}%`;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getImageDimensions(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 24) return null;

  // PNG: IHDR width/height at bytes 16..23
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20)
    };
  }

  // JPEG: scan SOF0 (0xC0) / SOF2 (0xC2)
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      const len = buf.readUInt16BE(offset + 2);
      if (marker === 0xc0 || marker === 0xc2) {
        return {
          height: buf.readUInt16BE(offset + 5),
          width: buf.readUInt16BE(offset + 7)
        };
      }
      if (len < 2) break;
      offset += 2 + len;
    }
  }

  return null;
}

function isHdDimensions(dim) {
  if (!dim) return false;
  return Math.max(dim.width, dim.height) >= MIN_HD_SIDE || (dim.width >= 1080 && dim.height >= 1080);
}

async function resolveHdCandidates(query, kind = 'picanime') {
  const q = String(query || '').trim();
  const hdUrls = [];
  const fallbackUrls = [];

  if (q) {
    // 1. Wallhaven (souvan 1920x1080 / 2560x1440 / 4K)
    try {
      const r = await axios.get(
        `https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(q + ' anime')}&categories=110&purity=100&atleast=1080x1080&sorting=random`,
        { timeout: TIMEOUT }
      );
      const list = Array.isArray(r.data?.data) ? r.data.data : [];
      for (const item of list) {
        if (item?.path) hdUrls.push(item.path);
      }
    } catch {}

    // 2. AniList (extraLarge / large)
    try {
      const gql = `
        query ($search: String) {
          Page(perPage: 8) {
            media(search: $search, type: ANIME) {
              coverImage { extraLarge large }
              bannerImage
            }
          }
        }`;
      const r = await axios.post(
        'https://graphql.anilist.co',
        { query: gql, variables: { search: q } },
        { timeout: TIMEOUT }
      );
      const media = r.data?.data?.Page?.media || [];
      for (const m of media) {
        if (m?.bannerImage) hdUrls.push(m.bannerImage);
        if (m?.coverImage?.extraLarge) hdUrls.push(m.coverImage.extraLarge);
        else if (m?.coverImage?.large) fallbackUrls.push(m.coverImage.large);
      }
    } catch {}

    // 3. Danbooru (file_url orijinal, filtré pa gwosè)
    try {
      const tags = encodeURIComponent(q.toLowerCase().replace(/\s+/g, '_'));
      const r = await axios.get(
        `https://danbooru.donmai.us/posts.json?limit=15&tags=${tags}`,
        { timeout: TIMEOUT, headers: { 'User-Agent': 'KRYPTIX-MD/1.0' } }
      );
      const posts = Array.isArray(r.data) ? r.data : [];
      for (const p of posts) {
        const w = Number(p?.image_width || 0);
        const h = Number(p?.image_height || 0);
        const url = p?.file_url || p?.large_file_url;
        if (!url) continue;
        if (Math.max(w, h) >= MIN_HD_SIDE) hdUrls.push(url);
        else fallbackUrls.push(url);
      }
    } catch {}

    // 4. Safebooru (file_url orijinal)
    try {
      const tags = encodeURIComponent(q.toLowerCase().replace(/\s+/g, '_'));
      const r = await axios.get(
        `https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=15&tags=${tags}`,
        { timeout: TIMEOUT }
      );
      const posts = Array.isArray(r.data) ? r.data : [];
      for (const p of posts) {
        const w = Number(p?.width || 0);
        const h = Number(p?.height || 0);
        const raw = p?.file_url;
        if (!raw) continue;
        const url = raw.startsWith('http') ? raw : `https:${raw}`;
        if (Math.max(w, h) >= MIN_HD_SIDE) hdUrls.push(url);
        else fallbackUrls.push(url);
      }
    } catch {}

    // 5. Kitsu (original / large)
    try {
      const r = await axios.get(
        `https://kitsu.io/api/edge/anime?filter[text]=${encodeURIComponent(q)}&page[limit]=6`,
        { timeout: TIMEOUT }
      );
      const items = Array.isArray(r.data?.data) ? r.data.data : [];
      for (const it of items) {
        const poster = it?.attributes?.posterImage;
        if (poster?.original) hdUrls.push(poster.original);
        else if (poster?.large) fallbackUrls.push(poster.large);
      }
    } catch {}

    // 6. Jikan (large_image_url sèlman)
    try {
      const endpoint =
        kind === 'manga'
          ? `https://api.jikan.moe/v4/manga?q=${encodeURIComponent(q)}&limit=6`
          : kind === 'personnage' || kind === 'character'
            ? `https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=6`
            : `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=6`;
      const r = await axios.get(endpoint, { timeout: TIMEOUT });
      const items = Array.isArray(r.data?.data) ? r.data.data : [];
      for (const it of items) {
        const large = it?.images?.jpg?.large_image_url || it?.images?.webp?.large_image_url;
        if (large) fallbackUrls.push(large);
      }
    } catch {}
  }

  // Sous waifu / neko / nekos.best
  try {
    if (kind === 'waifu' || kind === 'photoanime') {
      const r = await axios.get('https://api.waifu.pics/sfw/waifu', { timeout: TIMEOUT });
      if (r.data?.url) hdUrls.push(r.data.url);
    } else if (kind === 'neko') {
      const r = await axios.get('https://api.waifu.pics/sfw/neko', { timeout: TIMEOUT });
      if (r.data?.url) hdUrls.push(r.data.url);
    }
  } catch {}

  try {
    const r = await axios.get('https://nekos.best/api/v2/neko', { timeout: TIMEOUT });
    const img = r.data?.results?.[0]?.url;
    if (img) hdUrls.push(img);
  } catch {}

  const shuffle = (arr) => {
    const copy = [...new Set(arr.filter(Boolean))];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  return { hdUrls: shuffle(hdUrls), fallbackUrls: shuffle(fallbackUrls) };
}

async function fetchBufferWithProgress(url, onProgress) {
  let lastBucket = 0;
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 45000,
    headers: { 'User-Agent': 'Mozilla/5.0' },
    onDownloadProgress: (evt) => {
      const total = evt?.total || 0;
      if (total > 0) {
        const pct = Math.min(75, Math.floor((evt.loaded / total) * 75));
        const bucket = Math.floor(pct / 25) * 25;
        if (bucket > lastBucket && bucket <= 75) {
          lastBucket = bucket;
          onProgress(bucket);
        }
      }
    }
  });

  const contentType = String(res.headers['content-type'] || '').toLowerCase();
  const buf = Buffer.from(res.data);
  if (buf.length < 4096 || contentType.includes('text/html')) return null;
  return buf;
}

async function downloadBestHdBuffer(candidates, onProgress) {
  // Premye pas : chèche vre HD (>= 1080p oswa gwo gwosè)
  for (const url of candidates.hdUrls) {
    try {
      const buf = await fetchBufferWithProgress(url, onProgress);
      if (!buf) continue;
      const dim = getImageDimensions(buf);
      if (isHdDimensions(dim) || buf.length >= 350 * 1024) {
        return buf;
      }
    } catch {}
  }

  // Dezyèm pas : fallback si okenn HD pa t disponib sou rezo a
  for (const url of candidates.fallbackUrls) {
    try {
      const buf = await fetchBufferWithProgress(url, onProgress);
      if (buf) return buf;
    } catch {}
  }

  return null;
}

const { fetchRandomImageBuffer, fetchAnimeImageBuffer } = require('../../../lib/imageFetcher');

async function runThreeStepImage(sock, jid, m, query, kind = 'picanime') {
  const isGeneral = ['photo', 'wallpaper', 'wallpaper4k', 'image', 'img'].includes(kind);
  const is4k = kind === 'wallpaper4k';
  const label = String(query || (is4k ? 'anime dark 4k' : isGeneral ? 'wallpaper' : kind)).trim() || kind;

  // ETAP 1 - RECHERCHE (AK KAD)
  await sock.sendMessage(jid, { text: formatSearchBox(label) }, { quoted: m });

  // ETAP 2 - DOWNLOAD (SAN KAD, SÈLMAN BAR LA)
  const chosenBar = pickRandom(BAR_STYLES);
  const downloadMsg = await sock.sendMessage(jid, { text: buildBarText(chosenBar, 0) });

  let currentPct = 0;
  const updateBar = async (pct) => {
    if (pct <= currentPct || !downloadMsg?.key) return;
    currentPct = pct;
    await sock.sendMessage(jid, { text: buildBarText(chosenBar, pct), edit: downloadMsg.key }).catch(() => {});
  };

  await updateBar(25);
  let got = isGeneral
    ? await fetchRandomImageBuffer(label, { botKey: 'kryptix', is4k })
    : await fetchAnimeImageBuffer(label, { botKey: 'kryptix', kind, is4k });

  await updateBar(65);
  let buffer = got?.buffer || null;

  if (!buffer) {
    const candidates = await resolveHdCandidates(label, kind);
    buffer = await downloadBestHdBuffer(candidates, updateBar);
    if (buffer) got = { buffer, source: 'HD Cache', resolution: '' };
  }

  if (!buffer || buffer.length === 0) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Image introuvable, veuillez réessayer.') },
      { quoted: m }
    );
    return;
  }

  // ETAP 3 - 100% -> SIPRIME -> VRE IMAGE A AK KAD SYS / KRYPTIX-MD
  await updateBar(100);
  if (downloadMsg?.key) {
    await sock.sendMessage(jid, { delete: downloadMsg.key }).catch(() => {});
  }

  const title =
    kind === 'wallpaper4k' ? 'Wallpaper 4K'
    : kind === 'wallpaper' ? 'Wallpaper'
    : kind === 'photo' || kind === 'image' || kind === 'img' ? 'Photo'
    : kind;
  const info = [`${title} : ${label}`, got?.source ? `Source : ${got.source}` : '', got?.resolution ? `Résolution : ${got.resolution}` : ''].filter(Boolean).join('\n');
  await sock.sendMessage(jid, { image: buffer, caption: replyCard(info) }, { quoted: m });
}

async function cmdPicAnime(sock, jid, m, argsText) {
  await runThreeStepImage(sock, jid, m, argsText || 'Anime', 'picanime');
}

async function handleAnimeMediaCommand(sock, jid, m, cmdName, argsText) {
  const map = {
    photo: 'photo',
    wallpaper: 'wallpaper',
    wallpaper4k: 'wallpaper4k',
    image: 'image',
    img: 'img',
    picanime: 'picanime',
    photoanime: 'photoanime',
    waifu: 'waifu',
    neko: 'neko',
    anime: 'anime',
    manga: 'manga',
    personnage: 'personnage',
    character: 'personnage'
  };
  const kind = map[cmdName] || 'picanime';
  const defaultQuery = ['photo', 'wallpaper', 'wallpaper4k', 'image', 'img'].includes(kind) ? '' : kind;
  await runThreeStepImage(sock, jid, m, argsText || defaultQuery, kind);
}

module.exports = { cmdPicAnime, handleAnimeMediaCommand };

