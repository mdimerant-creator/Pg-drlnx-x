'use strict';

const axios = require('axios');

let yts = null;
try { yts = require('yt-search'); } catch {}

let sharp = null;
try { sharp = require('sharp'); } catch {}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

// Central per-query memory shared across ALL bots so consecutive .photo / .wallpaper / .wallpaper4k calls never repeat recent photos
const recentImageUrls = new Map();
const MAX_RECENT_PER_QUERY = 12;
const MAX_TRACKED_KEYS = 400;

function normalizeQueryKey(query, is4k = false, scope = 'global') {
  const cleanScope = String(scope || 'global').trim().toLowerCase() || 'global';
  const cleanQ = String(query || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return `${cleanScope}:${is4k ? '4k' : 'sd'}:${cleanQ}`;
}

function getRecentUrlList(key) {
  const arr = recentImageUrls.get(key);
  return Array.isArray(arr) ? arr : [];
}

function rememberImageUrl(key, url) {
  const norm = String(url || '').trim();
  if (!norm) return;
  const current = getRecentUrlList(key).filter((u) => u !== norm);
  current.push(norm);
  while (current.length > MAX_RECENT_PER_QUERY) current.shift();
  recentImageUrls.set(key, current);
  while (recentImageUrls.size > MAX_TRACKED_KEYS) {
    const firstKey = recentImageUrls.keys().next().value;
    recentImageUrls.delete(firstKey);
  }
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffleArray(items) {
  const arr = [...(items || [])];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickFreshCandidates(urls, recentSet, lastUrl) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  const fresh = shuffleArray(unique.filter((u) => !recentSet.has(u)));
  if (fresh.length > 0) return fresh;
  const notLast = shuffleArray(unique.filter((u) => u !== lastUrl));
  if (notLast.length > 0) return notLast;
  return shuffleArray(unique);
}

function isValidImageBuffer(buf, contentType = '') {
  if (!Buffer.isBuffer(buf) || buf.length < 1024) return false;
  const head = buf.slice(0, 16);
  const headAscii = head.toString('ascii').toLowerCase();
  if (headAscii.includes('<!doc') || headAscii.includes('<html')) return false;
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isGif = head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x38;
  const isWebp = head.slice(0, 4).toString('ascii') === 'RIFF' && head.slice(8, 12).toString('ascii') === 'WEBP';
  if (isJpeg || isPng || isGif || isWebp) return true;
  return /^image\/(jpeg|jpg|png|webp|gif)/i.test(String(contentType || ''));
}

function isDirectMediaUrl(url) {
  const s = String(url || '').trim();
  if (!/^https?:\/\//i.test(s)) return false;
  // Strictly reject search pages and unstable placeholder redirectors
  if (/unsplash\.com\/s\/photos|wallhaven\.cc\/search|pexels\.com\/search|pixabay\.com\/images\/search|google\.com\/search|duckduckgo\.com\/\?q=|bing\.com\/images\/search|source\.unsplash\.com|loremflickr\.com/i.test(s)) {
    return false;
  }
  return (
    /\.(jpe?g|png|webp|gif|mp4)(\?.*)?$/i.test(s) ||
    /(w\.wallhaven\.cc|images\.unsplash\.com|i\.redd\.it|i\.imgur\.com|upload\.wikimedia\.org|images\.pexels\.com|cdn\.pixabay\.com|i\.ytimg\.com|media\.giphy\.com|media\d*\.tenor\.com|cdn\.myanimelist\.net|s4\.anilist\.co|covers\.openlibrary\.org|archive\.org\/services\/img|shared\.akamai\.steamstatic\.com|cdn\.cloudflare\.steamstatic\.com|avatars\.githubusercontent\.com|is\d-ssl\.mzstatic\.com|i\.waifu\.pics|cdn\.waifu\.im|nekos\.best|safebooru\.org|cdn\.donmai\.us|media\.kitsu\.app|media\.kitsu\.io|images\.openverse\.org|live\.staticflickr\.com)/i.test(s)
  );
}

async function downloadDirectMedia(url, options = {}) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  if (/unsplash\.com\/s\/photos|wallhaven\.cc\/search|pexels\.com\/search|pixabay\.com\/images\/search|google\.com\/search|duckduckgo\.com\/\?q=/i.test(url)) {
    return null;
  }
  const headers = {
    'User-Agent': UA,
    Accept: options.accept || 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
  };
  if (options.referer) headers.Referer = options.referer;
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: options.timeout || 20000,
      maxContentLength: options.maxBytes || 20 * 1024 * 1024,
      maxRedirects: 5,
      headers,
      validateStatus: (s) => s >= 200 && s < 300,
    });
    const buffer = Buffer.from(res.data || []);
    const contentType = String(res.headers?.['content-type'] || '').split(';')[0].trim();
    if (options.allowVideo && /^video\//i.test(contentType) && buffer.length >= 2048) {
      return { buffer, contentType, url, isVideo: true };
    }
    if (options.allowAny && buffer.length >= 512 && !/^text\/html/i.test(contentType)) {
      return { buffer, contentType, url, isVideo: /^video\//i.test(contentType) };
    }
    if (!isValidImageBuffer(buffer, contentType)) return null;
    return { buffer, contentType, url, isVideo: false };
  } catch {
    return null;
  }
}

async function attachResolution(got) {
  if (!got || !got.buffer || got.resolution || !sharp) return got;
  try {
    const meta = await sharp(got.buffer).metadata();
    if (meta?.width && meta?.height) got.resolution = `${meta.width}x${meta.height}`;
  } catch {}
  return got;
}

async function tryWallhaven(query, is4k, recentSet, lastUrl, animeOnly = false) {
  const resList = is4k ? ['3840x2160', '2560x1440', '1920x1080', ''] : ['1920x1080', ''];
  const pagesToTry = shuffleArray([1, 2, 3, 4, 5]);
  for (const atleast of resList) {
    for (const page of pagesToTry.slice(0, 2)) {
      try {
        const useRandomSort = Math.random() < 0.65;
        const qs = new URLSearchParams({
          q: query,
          purity: '100',
          sorting: useRandomSort ? 'random' : 'relevance',
          order: 'desc',
          page: String(page),
        });
        if (animeOnly) qs.set('categories', '010');
        if (useRandomSort) qs.set('seed', Math.random().toString(36).slice(2, 8));
        if (atleast) qs.set('atleast', atleast);
        const { data } = await axios.get(`https://wallhaven.cc/api/v1/search?${qs.toString()}`, {
          timeout: 12000,
          headers: { 'User-Agent': UA },
        });
        const items = Array.isArray(data?.data) ? data.data : [];
        if (!items.length) continue;
        const itemMap = new Map();
        for (const it of items) {
          if (isDirectMediaUrl(it?.path)) itemMap.set(it.path, it);
        }
        const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
        for (const directUrl of candidates.slice(0, 5)) {
          if (recentSet.has(directUrl) && candidates.length > 1) continue;
          const dl = await downloadDirectMedia(directUrl, { referer: 'https://wallhaven.cc/' });
          if (dl) {
            return {
              ...dl,
              source: 'Wallhaven',
              resolution: itemMap.get(directUrl)?.resolution || '',
            };
          }
        }
      } catch {}
    }
  }
  return null;
}

async function tryUnsplash(query, is4k, recentSet, lastUrl) {
  const page = randomInt(1, 5);
  const pages = page === 1 ? [1] : [page, 1];
  for (const tryPage of pages) {
    try {
      const url = `https://unsplash.com/napi/search/photos?query=${encodeURIComponent(query)}&per_page=20&page=${tryPage}`;
      const { data } = await axios.get(url, {
        timeout: 12000,
        headers: { 'User-Agent': UA, Accept: 'application/json' },
      });
      const results = Array.isArray(data?.results) ? data.results : [];
      if (!results.length) continue;
      const itemMap = new Map();
      for (const item of results) {
        const rawUrl = is4k
          ? (item?.urls?.raw ? `${item.urls.raw}${item.urls.raw.includes('?') ? '&' : '?'}w=3840&q=85&fm=jpg` : item?.urls?.full || item?.urls?.regular)
          : (item?.urls?.regular || item?.urls?.full);
        if (isDirectMediaUrl(rawUrl)) itemMap.set(rawUrl, item);
      }
      const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
      for (const rawUrl of candidates.slice(0, 5)) {
        if (recentSet.has(rawUrl) && candidates.length > 1) continue;
        const dl = await downloadDirectMedia(rawUrl, { referer: 'https://unsplash.com/' });
        if (dl) {
          const item = itemMap.get(rawUrl);
          return {
            ...dl,
            source: 'Unsplash',
            resolution: item?.width && item?.height ? `${item.width}x${item.height}` : '',
          };
        }
      }
    } catch {}
  }
  return null;
}

async function tryOpenverse(query, recentSet = new Set(), lastUrl = '') {
  const page = randomInt(1, 5);
  const pages = page === 1 ? [1] : [page, 1];
  for (const tryPage of pages) {
    try {
      const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20&page=${tryPage}`;
      const { data } = await axios.get(url, {
        timeout: 12000,
        headers: { 'User-Agent': UA, Accept: 'application/json' },
      });
      const items = Array.isArray(data?.results) ? data.results : [];
      if (!items.length) continue;
      const itemMap = new Map();
      for (const item of items) {
        if (isDirectMediaUrl(item?.url)) itemMap.set(item.url, item);
      }
      const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
      for (const directUrl of candidates.slice(0, 5)) {
        if (recentSet.has(directUrl) && candidates.length > 1) continue;
        const dl = await downloadDirectMedia(directUrl);
        if (dl) {
          const item = itemMap.get(directUrl);
          return {
            ...dl,
            source: item?.source || 'Openverse',
            resolution: item?.width && item?.height ? `${item.width}x${item.height}` : '',
          };
        }
      }
    } catch {}
  }
  return null;
}

async function tryWikimedia(query, wantGif = false, recentSet = new Set(), lastUrl = '') {
  try {
    const gsr = wantGif ? `${query} filetype:bitmap gif` : query;
    const offset = randomInt(0, 3) * 10;
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(gsr)}&gsrnamespace=6&gsrlimit=20&gsroffset=${offset}` +
      `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1920&format=json`;
    const { data } = await axios.get(url, {
      timeout: 12000,
      headers: { 'User-Agent': 'DRLNX-MediaBot/2.0 (image fetcher)' },
    });
    const pages = Object.values(data?.query?.pages || {});
    const itemMap = new Map();
    for (const p of pages) {
      const info = p?.imageinfo?.[0];
      if (!info?.url) continue;
      const mime = String(info.mime || '');
      if (wantGif && mime !== 'image/gif') continue;
      if (!wantGif && !/^image\/(jpeg|png|webp)$/i.test(mime)) continue;
      const directUrl = (!wantGif && info.thumburl) ? info.thumburl : info.url;
      itemMap.set(directUrl, info);
    }
    const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
    for (const directUrl of candidates.slice(0, 5)) {
      if (recentSet.has(directUrl) && candidates.length > 1) continue;
      const dl = await downloadDirectMedia(directUrl, { referer: 'https://commons.wikimedia.org/' });
      if (dl) {
        const info = itemMap.get(directUrl);
        return {
          ...dl,
          source: 'Wikimedia',
          resolution: info?.width && info?.height ? `${info.width}x${info.height}` : '',
        };
      }
    }
  } catch {}
  return null;
}

async function tryRedditImages(query, wantGif = false, recentSet = new Set(), lastUrl = '') {
  try {
    const q = wantGif ? `${query} gif` : `${query} wallpaper`;
    const sortMode = shuffleArray(['relevance', 'hot', 'top', 'new'])[0];
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&type=link&limit=35&sort=${sortMode}&include_over_18=false`;
    const { data } = await axios.get(url, {
      timeout: 12000,
      headers: { 'User-Agent': 'DRLNX-MediaBot/2.0 (image fetcher)' },
    });
    const children = Array.isArray(data?.data?.children) ? data.data.children : [];
    const urls = [];
    for (const ch of children) {
      const u = String(ch?.data?.url_overridden_by_dest || ch?.data?.url || '').replace(/&amp;/g, '&');
      if (!isDirectMediaUrl(u)) continue;
      if (wantGif && !/\.(gif|mp4)(\?|$)/i.test(u)) continue;
      if (!wantGif && !/\.(jpe?g|png|webp)(\?|$)/i.test(u)) continue;
      urls.push(u);
    }
    const candidates = pickFreshCandidates(urls, recentSet, lastUrl);
    for (const u of candidates.slice(0, 6)) {
      if (recentSet.has(u) && candidates.length > 1) continue;
      const dl = await downloadDirectMedia(u, { allowVideo: wantGif });
      if (dl) {
        return {
          ...dl,
          source: 'Reddit',
          resolution: '',
        };
      }
    }
  } catch {}
  return null;
}

async function trySafebooru(query, recentSet = new Set(), lastUrl = '') {
  try {
    const tags = String(query || 'anime').trim().toLowerCase().replace(/\s+/g, '_');
    const pid = randomInt(0, 3);
    const url = `https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=25&pid=${pid}&tags=${encodeURIComponent(tags)}`;
    const { data } = await axios.get(url, { timeout: 12000, headers: { 'User-Agent': UA } });
    const posts = Array.isArray(data) ? data : [];
    const itemMap = new Map();
    for (const p of posts) {
      const raw = p?.file_url;
      if (!raw) continue;
      const directUrl = raw.startsWith('http') ? raw : `https:${raw}`;
      if (!/\.(jpe?g|png|webp)(\?|$)/i.test(directUrl)) continue;
      itemMap.set(directUrl, p);
    }
    const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
    for (const directUrl of candidates.slice(0, 5)) {
      if (recentSet.has(directUrl) && candidates.length > 1) continue;
      const dl = await downloadDirectMedia(directUrl, { referer: 'https://safebooru.org/' });
      if (dl) {
        const p = itemMap.get(directUrl);
        return {
          ...dl,
          source: 'Safebooru',
          resolution: p?.width && p?.height ? `${p.width}x${p.height}` : '',
        };
      }
    }
  } catch {}
  return null;
}

async function tryJikanAnime(query, kind = 'anime', recentSet = new Set(), lastUrl = '') {
  try {
    const ep =
      kind === 'manga'
        ? `https://api.jikan.moe/v4/manga?q=${encodeURIComponent(query)}&limit=10`
        : kind === 'character' || kind === 'personnage'
          ? `https://api.jikan.moe/v4/characters?q=${encodeURIComponent(query)}&limit=10`
          : `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(query)}&limit=10`;
    const { data } = await axios.get(ep, { timeout: 12000, headers: { 'User-Agent': UA } });
    const list = Array.isArray(data?.data) ? data.data : [];
    const urls = list
      .map((it) => it?.images?.jpg?.large_image_url || it?.images?.webp?.large_image_url || it?.images?.jpg?.image_url)
      .filter((u) => isDirectMediaUrl(u));
    const candidates = pickFreshCandidates(urls, recentSet, lastUrl);
    for (const directUrl of candidates.slice(0, 5)) {
      if (recentSet.has(directUrl) && candidates.length > 1) continue;
      const dl = await downloadDirectMedia(directUrl);
      if (dl) return { ...dl, source: 'MyAnimeList', resolution: '' };
    }
  } catch {}
  return null;
}

async function tryAniList(query, recentSet = new Set(), lastUrl = '') {
  try {
    const gql = `query ($search: String) { Page(perPage: 10) { media(search: $search, type: ANIME) { bannerImage coverImage { extraLarge large } } } }`;
    const { data } = await axios.post(
      'https://graphql.anilist.co',
      { query: gql, variables: { search: query } },
      { timeout: 12000, headers: { 'User-Agent': UA } }
    );
    const media = data?.data?.Page?.media || [];
    const urls = [];
    for (const m of media) {
      if (m?.bannerImage) urls.push(m.bannerImage);
      if (m?.coverImage?.extraLarge) urls.push(m.coverImage.extraLarge);
      else if (m?.coverImage?.large) urls.push(m.coverImage.large);
    }
    const candidates = pickFreshCandidates(urls, recentSet, lastUrl);
    for (const directUrl of candidates.slice(0, 5)) {
      if (recentSet.has(directUrl) && candidates.length > 1) continue;
      const dl = await downloadDirectMedia(directUrl);
      if (dl) return { ...dl, source: 'AniList', resolution: '' };
    }
  } catch {}
  return null;
}

async function tryYoutubeThumbFallback(query, is4k, recentSet = new Set(), lastUrl = '') {
  if (!yts) return null;
  try {
    const search = await yts(is4k ? `${query} 4k wallpaper` : `${query} wallpaper`);
    const videos = Array.isArray(search?.videos) ? search.videos : [];
    const urls = [];
    const idMeta = new Map();
    for (const v of videos.slice(0, 15)) {
      const id = v?.videoId;
      if (!id) continue;
      const u = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
      urls.push(u);
      idMeta.set(u, id);
    }
    const candidates = pickFreshCandidates(urls, recentSet, lastUrl);
    for (const u of candidates.slice(0, 5)) {
      const id = idMeta.get(u);
      for (const name of ['maxresdefault.jpg', 'sddefault.jpg', 'hqdefault.jpg']) {
        const directUrl = `https://i.ytimg.com/vi/${id}/${name}`;
        if (recentSet.has(directUrl) && candidates.length > 1) continue;
        const dl = await downloadDirectMedia(directUrl);
        if (dl) {
          return { ...dl, source: 'YouTube HD', resolution: name.startsWith('maxres') ? '1280x720' : '480x360' };
        }
      }
    }
  } catch {}
  return null;
}

async function runSourcesWithMemory(sources, qKey, recentSet, lastUrl) {
  let fallbackCandidate = null;
  for (const fn of sources) {
    const got = await fn();
    if (!got || !got.buffer) continue;
    await attachResolution(got);
    if (!recentSet.has(got.url)) {
      rememberImageUrl(qKey, got.url);
      return got;
    }
    if (!fallbackCandidate || got.url !== lastUrl) {
      fallbackCandidate = got;
    }
  }
  if (fallbackCandidate) {
    rememberImageUrl(qKey, fallbackCandidate.url);
    return fallbackCandidate;
  }
  return null;
}

async function fetchRandomImageBuffer(query, options = {}) {
  const q = String(query || '').trim() || 'wallpaper';
  const is4k = Boolean(options.is4k);
  const preferred = String(options.preferred || '').toLowerCase();
  const botKey = String(options.botKey || 'global').toLowerCase();
  const qKey = normalizeQueryKey(q, is4k, botKey);
  const recentList = getRecentUrlList(qKey);
  const recentSet = new Set(recentList);
  const lastUrl = recentList[recentList.length - 1] || '';

  const baseSources = [
    () => tryWallhaven(q, is4k, recentSet, lastUrl, Boolean(options.animeOnly)),
    () => tryRedditImages(q, false, recentSet, lastUrl),
    () => tryUnsplash(q, is4k, recentSet, lastUrl),
    () => tryOpenverse(q, recentSet, lastUrl),
    () => tryWikimedia(q, false, recentSet, lastUrl),
    () => tryYoutubeThumbFallback(q, is4k, recentSet, lastUrl),
  ];

  const sources = [];
  if (preferred === 'unsplash') sources.push(() => tryUnsplash(q, is4k, recentSet, lastUrl));
  if (preferred === 'wikimedia') sources.push(() => tryWikimedia(q, false, recentSet, lastUrl));
  if (preferred === 'openverse') sources.push(() => tryOpenverse(q, recentSet, lastUrl));
  if (preferred === 'imgur' || preferred === 'pinsearch' || preferred === 'reddit') {
    sources.push(() => tryRedditImages(q, false, recentSet, lastUrl));
  }

  if (recentList.length > 0) {
    sources.push(...shuffleArray(baseSources));
  } else {
    sources.push(...baseSources);
  }

  return runSourcesWithMemory(sources, qKey, recentSet, lastUrl);
}

async function fetchAnimeImageBuffer(query, options = {}) {
  const q = String(query || '').trim() || 'anime wallpaper';
  const kind = String(options.kind || 'anime').toLowerCase();
  const is4k = Boolean(options.is4k);
  const botKey = String(options.botKey || 'global').toLowerCase();
  const qKey = normalizeQueryKey(`anime:${kind}:${q}`, is4k, botKey);
  const recentList = getRecentUrlList(qKey);
  const recentSet = new Set(recentList);
  const lastUrl = recentList[recentList.length - 1] || '';

  const animeSources = [
    () => tryWallhaven(q, is4k, recentSet, lastUrl, true),
    () => trySafebooru(q, recentSet, lastUrl),
    () => tryAniList(q, recentSet, lastUrl),
    () => tryJikanAnime(q, kind, recentSet, lastUrl),
    () => tryRedditImages(`${q} anime`, false, recentSet, lastUrl),
    () => tryUnsplash(`${q} anime`, is4k, recentSet, lastUrl),
    () => tryOpenverse(`${q} anime`, recentSet, lastUrl),
    () => tryYoutubeThumbFallback(`${q} anime`, is4k, recentSet, lastUrl),
  ];

  const ordered = recentList.length > 0 ? shuffleArray(animeSources) : animeSources;
  return runSourcesWithMemory(ordered, qKey, recentSet, lastUrl);
}

module.exports = {
  UA,
  recentImageUrls,
  normalizeQueryKey,
  randomInt,
  shuffleArray,
  pickFreshCandidates,
  isValidImageBuffer,
  isDirectMediaUrl,
  downloadDirectMedia,
  tryWallhaven,
  tryUnsplash,
  tryOpenverse,
  tryWikimedia,
  tryRedditImages,
  trySafebooru,
  tryJikanAnime,
  tryAniList,
  tryYoutubeThumbFallback,
  fetchRandomImageBuffer,
  fetchAnimeImageBuffer,
};
