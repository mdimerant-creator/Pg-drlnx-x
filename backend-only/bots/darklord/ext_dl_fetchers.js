const axios = require("axios");
const yts = require("yt-search");
const sharp = require("sharp");

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// Per-query memory so consecutive .wallpaper / .wallpaper4k calls never repeat recent photos
const recentWallpaperUrls = new Map();
const MAX_RECENT_PER_QUERY = 12;

function normalizeQueryKey(query, is4k = false) {
  return `${is4k ? "4k:" : "sd:"}${String(query || "").trim().toLowerCase().replace(/\s+/g, " ")}`;
}

function getRecentUrlList(key) {
  const arr = recentWallpaperUrls.get(key);
  return Array.isArray(arr) ? arr : [];
}

function rememberWallpaperUrl(key, url) {
  const norm = String(url || "").trim();
  if (!norm) return;
  const current = getRecentUrlList(key).filter((u) => u !== norm);
  current.push(norm);
  while (current.length > MAX_RECENT_PER_QUERY) current.shift();
  recentWallpaperUrls.set(key, current);
  if (recentWallpaperUrls.size > 300) {
    const firstKey = recentWallpaperUrls.keys().next().value;
    recentWallpaperUrls.delete(firstKey);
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
  const unique = [...new Set(urls.filter(Boolean))];
  const fresh = shuffleArray(unique.filter((u) => !recentSet.has(u)));
  if (fresh.length > 0) return fresh;
  const notLast = shuffleArray(unique.filter((u) => u !== lastUrl));
  if (notLast.length > 0) return notLast;
  return shuffleArray(unique);
}

function dlBannerCaption(label, lines = []) {
  const body = (lines || []).filter(Boolean).map((l) => ` ▹ ${l}`).join("\n");
  return [
    "▰▰▰▰▰▰▰▰▰▰▰▰",
    "      ✧ [ DARKLORD ] ✧",
    "▰▰▰▰▰▰▰▰▰▰▰▰",
    ` ▹ ${label}`,
    body,
    "▱▱▱▱▱▱▱▱▱▱▱▱",
  ].filter(Boolean).join("\n");
}

function isValidImageBuffer(buf, contentType = "") {
  if (!Buffer.isBuffer(buf) || buf.length < 1024) return false;
  const head = buf.slice(0, 16);
  const headAscii = head.toString("ascii").toLowerCase();
  if (headAscii.includes("<!doc") || headAscii.includes("<html")) return false;
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isGif = head[0] === 0x47 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x38;
  const isWebp = head.slice(0, 4).toString("ascii") === "RIFF" && head.slice(8, 12).toString("ascii") === "WEBP";
  if (isJpeg || isPng || isGif || isWebp) return true;
  return /^image\/(jpeg|jpg|png|webp|gif)/i.test(String(contentType || ""));
}

function isDirectMediaUrl(url) {
  const s = String(url || "").trim();
  if (!/^https?:\/\//i.test(s)) return false;
  if (/unsplash\.com\/s\/photos|wallhaven\.cc\/search|pexels\.com\/search|pixabay\.com\/images\/search|google\.com\/search|duckduckgo\.com\/\?q=/i.test(s)) {
    return false;
  }
  return (
    /\.(jpe?g|png|webp|gif|mp4)(\?.*)?$/i.test(s) ||
    /(w\.wallhaven\.cc|images\.unsplash\.com|i\.redd\.it|i\.imgur\.com|upload\.wikimedia\.org|images\.pexels\.com|cdn\.pixabay\.com|i\.ytimg\.com|media\.giphy\.com|media\d*\.tenor\.com|cdn\.myanimelist\.net|s4\.anilist\.co|covers\.openlibrary\.org|archive\.org\/services\/img|shared\.akamai\.steamstatic\.com|cdn\.cloudflare\.steamstatic\.com|avatars\.githubusercontent\.com|is\d-ssl\.mzstatic\.com)/i.test(s)
  );
}

async function downloadDirectMedia(url, options = {}) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const headers = {
    "User-Agent": UA,
    Accept: options.accept || "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
  };
  if (options.referer) headers.Referer = options.referer;
  try {
    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: options.timeout || 20000,
      maxContentLength: options.maxBytes || 20 * 1024 * 1024,
      maxRedirects: 5,
      headers,
      validateStatus: (s) => s >= 200 && s < 300,
    });
    const buffer = Buffer.from(res.data || []);
    const contentType = String(res.headers?.["content-type"] || "").split(";")[0].trim();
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

async function tryWallhaven(query, is4k, recentSet, lastUrl) {
  const resList = is4k ? ["3840x2160", "2560x1440", "1920x1080", ""] : ["1920x1080", ""];
  const pagesToTry = shuffleArray([1, 2, 3, 4, 5]);
  for (const atleast of resList) {
    for (const page of pagesToTry.slice(0, 2)) {
      try {
        const useRandomSort = Math.random() < 0.65;
        const qs = new URLSearchParams({
          q: query,
          purity: "100",
          sorting: useRandomSort ? "random" : "relevance",
          order: "desc",
          page: String(page),
        });
        if (useRandomSort) qs.set("seed", Math.random().toString(36).slice(2, 8));
        if (atleast) qs.set("atleast", atleast);
        const { data } = await axios.get(`https://wallhaven.cc/api/v1/search?${qs.toString()}`, {
          timeout: 12000,
          headers: { "User-Agent": UA },
        });
        const items = Array.isArray(data?.data) ? data.data : [];
        if (!items.length) continue;
        const itemMap = new Map();
        for (const it of items) {
          if (isDirectMediaUrl(it?.path)) itemMap.set(it.path, it);
        }
        const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
        for (const directUrl of candidates.slice(0, 4)) {
          if (recentSet.has(directUrl) && candidates.length > 1) continue;
          const dl = await downloadDirectMedia(directUrl, { referer: "https://wallhaven.cc/" });
          if (dl) {
            return {
              ...dl,
              source: "Wallhaven",
              resolution: itemMap.get(directUrl)?.resolution || "",
            };
          }
        }
      } catch {
        // try next page / resolution / source
      }
    }
  }
  return null;
}

async function tryUnsplash(query, is4k, recentSet, lastUrl) {
  const page = randomInt(1, 5);
  for (const tryPage of [page, 1]) {
    try {
      const url = `https://unsplash.com/napi/search/photos?query=${encodeURIComponent(query)}&per_page=20&page=${tryPage}`;
      const { data } = await axios.get(url, {
        timeout: 12000,
        headers: { "User-Agent": UA, Accept: "application/json" },
      });
      const results = Array.isArray(data?.results) ? data.results : [];
      if (!results.length) continue;
      const itemMap = new Map();
      for (const item of results) {
        const rawUrl = is4k
          ? (item?.urls?.raw ? `${item.urls.raw}&w=3840&q=85&fm=jpg` : item?.urls?.full || item?.urls?.regular)
          : (item?.urls?.regular || item?.urls?.full);
        if (isDirectMediaUrl(rawUrl)) itemMap.set(rawUrl, item);
      }
      const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
      for (const rawUrl of candidates.slice(0, 4)) {
        const dl = await downloadDirectMedia(rawUrl, { referer: "https://unsplash.com/" });
        if (dl) {
          const item = itemMap.get(rawUrl);
          return {
            ...dl,
            source: "Unsplash",
            resolution: item?.width && item?.height ? `${item.width}x${item.height}` : "",
          };
        }
      }
    } catch {
      // fallback
    }
  }
  return null;
}

async function tryWikimedia(query, wantGif = false, recentSet = new Set(), lastUrl = "") {
  try {
    const gsr = wantGif ? `${query} filetype:bitmap gif` : query;
    const offset = randomInt(0, 3) * 10;
    const url =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search` +
      `&gsrsearch=${encodeURIComponent(gsr)}&gsrnamespace=6&gsrlimit=20&gsroffset=${offset}` +
      `&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1920&format=json`;
    const { data } = await axios.get(url, {
      timeout: 12000,
      headers: { "User-Agent": "DARKLORD-Bot/2.0 (media fetcher)" },
    });
    const pages = Object.values(data?.query?.pages || {});
    const itemMap = new Map();
    for (const p of pages) {
      const info = p?.imageinfo?.[0];
      if (!info?.url) continue;
      const mime = String(info.mime || "");
      if (wantGif && mime !== "image/gif") continue;
      if (!wantGif && !/^image\/(jpeg|png|webp)$/i.test(mime)) continue;
      const directUrl = (!wantGif && info.thumburl) ? info.thumburl : info.url;
      itemMap.set(directUrl, info);
    }
    const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
    for (const directUrl of candidates.slice(0, 5)) {
      const dl = await downloadDirectMedia(directUrl, { referer: "https://commons.wikimedia.org/" });
      if (dl) {
        const info = itemMap.get(directUrl);
        return {
          ...dl,
          source: "Wikimedia",
          resolution: info?.width && info?.height ? `${info.width}x${info.height}` : "",
        };
      }
    }
  } catch {
    // fallback
  }
  return null;
}

async function tryOpenverse(query, recentSet = new Set(), lastUrl = "") {
  const page = randomInt(1, 5);
  for (const tryPage of [page, 1]) {
    try {
      const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=20&page=${tryPage}`;
      const { data } = await axios.get(url, {
        timeout: 12000,
        headers: { "User-Agent": UA, Accept: "application/json" },
      });
      const items = Array.isArray(data?.results) ? data.results : [];
      if (!items.length) continue;
      const itemMap = new Map();
      for (const item of items) {
        if (isDirectMediaUrl(item?.url)) itemMap.set(item.url, item);
      }
      const candidates = pickFreshCandidates([...itemMap.keys()], recentSet, lastUrl);
      for (const directUrl of candidates.slice(0, 5)) {
        const dl = await downloadDirectMedia(directUrl);
        if (dl) {
          const item = itemMap.get(directUrl);
          return {
            ...dl,
            source: item?.source || "Openverse",
            resolution: item?.width && item?.height ? `${item.width}x${item.height}` : "",
          };
        }
      }
    } catch {
      // fallback
    }
  }
  return null;
}

async function tryRedditImages(query, wantGif = false, recentSet = new Set(), lastUrl = "") {
  try {
    const q = wantGif ? `${query} gif` : `${query} wallpaper`;
    const sortMode = shuffleArray(["relevance", "hot", "top", "new"])[0];
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&type=link&limit=35&sort=${sortMode}&include_over_18=false`;
    const { data } = await axios.get(url, {
      timeout: 12000,
      headers: { "User-Agent": "DARKLORD-Bot/2.0 (media fetcher)" },
    });
    const children = Array.isArray(data?.data?.children) ? data.data.children : [];
    const urls = [];
    for (const ch of children) {
      const u = String(ch?.data?.url_overridden_by_dest || ch?.data?.url || "").replace(/&amp;/g, "&");
      if (!isDirectMediaUrl(u)) continue;
      if (wantGif && !/\.(gif|mp4)(\?|$)/i.test(u)) continue;
      if (!wantGif && !/\.(jpe?g|png|webp)(\?|$)/i.test(u)) continue;
      urls.push(u);
    }
    const candidates = pickFreshCandidates(urls, recentSet, lastUrl);
    for (const u of candidates.slice(0, 6)) {
      const dl = await downloadDirectMedia(u, { allowVideo: wantGif });
      if (dl) {
        return {
          ...dl,
          source: "Reddit",
          resolution: "",
        };
      }
    }
  } catch {
    // fallback
  }
  return null;
}

async function tryYoutubeThumbFallback(query, is4k, recentSet = new Set(), lastUrl = "") {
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
      for (const name of ["maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg"]) {
        const directUrl = `https://i.ytimg.com/vi/${id}/${name}`;
        if (recentSet.has(directUrl) && candidates.length > 1) continue;
        const dl = await downloadDirectMedia(directUrl);
        if (dl) {
          return { ...dl, source: "YouTube HD", resolution: name.startsWith("maxres") ? "1280x720" : "480x360" };
        }
      }
    }
  } catch {
    // fallback
  }
  return null;
}

async function fetchWallpaperImage(query, options = {}) {
  const is4k = Boolean(options.is4k);
  const preferred = String(options.preferred || "").toLowerCase();
  const qKey = normalizeQueryKey(query, is4k);
  const recentList = getRecentUrlList(qKey);
  const recentSet = new Set(recentList);
  const lastUrl = recentList[recentList.length - 1] || "";

  const baseSources = [
    () => tryWallhaven(query, is4k, recentSet, lastUrl),
    () => tryRedditImages(query, false, recentSet, lastUrl),
    () => tryUnsplash(query, is4k, recentSet, lastUrl),
    () => tryOpenverse(query, recentSet, lastUrl),
    () => tryWikimedia(query, false, recentSet, lastUrl),
    () => tryYoutubeThumbFallback(query, is4k, recentSet, lastUrl),
  ];

  // Shuffle sources when repeating a query so variety comes from multiple providers too
  const sources = [];
  if (preferred === "unsplash") sources.push(() => tryUnsplash(query, is4k, recentSet, lastUrl));
  if (preferred === "wikimedia") sources.push(() => tryWikimedia(query, false, recentSet, lastUrl));
  if (preferred === "imgur" || preferred === "pinsearch") sources.push(() => tryRedditImages(query, false, recentSet, lastUrl));

  if (recentList.length > 0) {
    sources.push(...shuffleArray(baseSources));
  } else {
    sources.push(...baseSources);
  }

  let fallbackCandidate = null;
  for (const fn of sources) {
    const got = await fn();
    if (!got || !got.buffer) continue;
    if (!got.resolution) {
      try {
        const meta = await sharp(got.buffer).metadata();
        if (meta?.width && meta?.height) got.resolution = `${meta.width}x${meta.height}`;
      } catch {}
    }
    if (!recentSet.has(got.url)) {
      rememberWallpaperUrl(qKey, got.url);
      return got;
    }
    if (!fallbackCandidate || got.url !== lastUrl) {
      fallbackCandidate = got;
    }
  }
  if (fallbackCandidate) {
    rememberWallpaperUrl(qKey, fallbackCandidate.url);
    return fallbackCandidate;
  }
  return null;
}

async function fetchGifMedia(query) {
  const qKey = `gif:${normalizeQueryKey(query, false)}`;
  const recentList = getRecentUrlList(qKey);
  const recentSet = new Set(recentList);
  const lastUrl = recentList[recentList.length - 1] || "";

  const sources = [
    () => tryRedditImages(query, true, recentSet, lastUrl),
    () => tryWikimedia(query, true, recentSet, lastUrl),
    () => fetchWallpaperImage(`${query} gif`, { is4k: false }),
  ];
  for (const fn of sources) {
    const got = await fn();
    if (got && got.buffer) {
      rememberWallpaperUrl(qKey, got.url);
      return got;
    }
  }
  return null;
}

async function fetchYoutubeThumbByIdOrQuery(input) {
  const match = String(input || "").match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  let id = match ? match[1] : "";
  let title = input;
  if (!id) {
    try {
      const search = await yts(input);
      const vid = search?.videos?.[0];
      if (vid?.videoId) {
        id = vid.videoId;
        title = vid.title || input;
      }
    } catch {}
  }
  if (!id) return null;
  for (const name of ["maxresdefault.jpg", "sddefault.jpg", "hqdefault.jpg"]) {
    const dl = await downloadDirectMedia(`https://i.ytimg.com/vi/${id}/${name}`);
    if (dl) return { ...dl, id, title };
  }
  return null;
}

async function fetchEntityWithImage(cmd, query) {
  const q = String(query || "").trim();
  const makeOut = async (title, lines, imgUrl, fallbackQ = q) => {
    let dl = imgUrl ? await downloadDirectMedia(imgUrl) : null;
    if (!dl) dl = await fetchWallpaperImage(fallbackQ, { is4k: false });
    return { title, lines, media: dl };
  };

  try {
    if (cmd === "wiki") {
      for (const langCode of ["fr", "en"]) {
        try {
          const { data } = await axios.get(
            `https://${langCode}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q)}`,
            { timeout: 10000, headers: { "User-Agent": UA } },
          );
          if (data?.title && data?.extract) {
            const img = data?.originalimage?.source || data?.thumbnail?.source || "";
            return makeOut(`WIKIPEDIA • ${data.title}`, [data.extract.slice(0, 420)], img, data.title);
          }
        } catch {}
      }
    }
    if (cmd === "mal" || cmd === "anilist" || cmd === "mangadex") {
      const kind = cmd === "mangadex" ? "manga" : "anime";
      const { data } = await axios.get(`https://api.jikan.moe/v4/${kind}?q=${encodeURIComponent(q)}&limit=1`, { timeout: 12000 });
      const it = data?.data?.[0];
      if (it) {
        const img = it?.images?.jpg?.large_image_url || it?.images?.jpg?.image_url || "";
        return makeOut(
          `${cmd.toUpperCase()} • ${it.title || q}`,
          [
            `Score: ${it.score ?? "N/A"} | ${kind === "anime" ? `Ep: ${it.episodes ?? "?"}` : `Ch: ${it.chapters ?? "?"}`}`,
            String(it.synopsis || "").slice(0, 320),
          ],
          img,
          `${it.title || q} ${kind}`,
        );
      }
    }
    if (cmd === "imdb" || cmd === "tmdb" || cmd === "subtitles") {
      const { data } = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=movie&limit=1`, { timeout: 10000 });
      const it = data?.results?.[0];
      if (it) {
        const img = String(it.artworkUrl100 || "").replace("100x100bb", "600x600bb");
        return makeOut(
          `${cmd.toUpperCase()} • ${it.trackName || q}`,
          [
            `${it.primaryGenreName || "Movie"} • ${String(it.releaseDate || "").slice(0, 4)}`,
            String(it.longDescription || it.shortDescription || "").slice(0, 320),
          ],
          img,
          `${it.trackName || q} poster`,
        );
      }
    }
    if (cmd === "githubdl" || cmd === "gitlabdl") {
      const { data } = await axios.get(`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=1`, {
        timeout: 10000,
        headers: { "User-Agent": "DARKLORD-Bot/2.0", Accept: "application/vnd.github+json" },
      });
      const r = data?.items?.[0];
      if (r) {
        return makeOut(
          `${cmd.toUpperCase()} • ${r.full_name}`,
          [`⭐ ${r.stargazers_count || 0} | 🍴 ${r.forks_count || 0} | ${r.language || "Code"}`, String(r.description || "").slice(0, 220)],
          r.owner?.avatar_url || "",
          q,
        );
      }
    }
    if (cmd === "npmpkg") {
      const { data } = await axios.get(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(q)}&size=1`, { timeout: 10000 });
      const p = data?.objects?.[0]?.package;
      if (p) {
        return makeOut(`NPM • ${p.name}`, [`v${p.version || "?"}`, String(p.description || "").slice(0, 220)], "", `nodejs ${p.name}`);
      }
    }
    if (cmd === "pypipkg") {
      const { data } = await axios.get(`https://pypi.org/pypi/${encodeURIComponent(q)}/json`, { timeout: 10000 });
      if (data?.info) {
        return makeOut(`PYPI • ${data.info.name}`, [`v${data.info.version || "?"}`, String(data.info.summary || "").slice(0, 220)], "", `python ${q}`);
      }
    }
    if (cmd === "dockerhub") {
      const { data } = await axios.get(`https://hub.docker.com/v2/search/repositories/?query=${encodeURIComponent(q)}&page_size=1`, { timeout: 10000 });
      const r = data?.results?.[0];
      if (r) {
        return makeOut(`DOCKER • ${r.repo_name}`, [`Pulls: ${r.pull_count || 0} | ⭐ ${r.star_count || 0}`, String(r.short_description || "").slice(0, 200)], "", "docker container");
      }
    }
    if (cmd === "openlibrary" || cmd === "pdfsearch" || cmd === "scholar") {
      const { data } = await axios.get(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=1`, { timeout: 10000 });
      const doc = data?.docs?.[0];
      if (doc) {
        const cover = doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : "";
        return makeOut(
          `${cmd.toUpperCase()} • ${doc.title || q}`,
          [`${(doc.author_name || []).slice(0, 2).join(", ") || "N/A"} (${doc.first_publish_year || "?"})`],
          cover,
          `${doc.title || q} book cover`,
        );
      }
    }
    if (cmd === "gutenberg") {
      const { data } = await axios.get(`https://gutendex.com/books?search=${encodeURIComponent(q)}`, { timeout: 10000 });
      const b = data?.results?.[0];
      if (b) {
        const cover = b?.formats?.["image/jpeg"] || "";
        return makeOut(
          `GUTENBERG • ${b.title || q}`,
          [`${(b.authors || []).map((a) => a.name).join(", ") || "N/A"} • ↓ ${b.download_count || 0}`],
          cover,
          `${b.title || q} book`,
        );
      }
    }
    if (cmd === "archiveorg") {
      const { data } = await axios.get(
        `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&output=json&rows=1&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year`,
        { timeout: 10000 },
      );
      const doc = data?.response?.docs?.[0];
      if (doc?.identifier) {
        return makeOut(
          `ARCHIVE • ${doc.title || q}`,
          [`${doc.creator || "N/A"} (${doc.year || "?"})`],
          `https://archive.org/services/img/${doc.identifier}`,
          q,
        );
      }
    }
    if (cmd === "steam" || cmd === "itchio" || cmd === "curseforge" || cmd === "modrinth") {
      if (cmd === "modrinth") {
        const { data } = await axios.get(`https://api.modrinth.com/v2/search?query=${encodeURIComponent(q)}&limit=1`, { timeout: 10000 });
        const h = data?.hits?.[0];
        if (h) return makeOut(`MODRINTH • ${h.title}`, [`↓ ${h.downloads || 0}`, String(h.description || "").slice(0, 200)], h.icon_url || "", q);
      }
      const { data } = await axios.get(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=US`, { timeout: 10000 });
      const g = data?.items?.[0];
      if (g) {
        return makeOut(`${cmd.toUpperCase()} • ${g.name}`, [g.price ? `${(g.price.final / 100).toFixed(2)} ${g.price.currency}` : "Free / N/A"], g.tiny_image || "", `${g.name} game`);
      }
    }
    if (cmd === "lyrics" || cmd === "genius" || cmd === "azlyrics" || cmd === "chords") {
      const parts = q.split(/\s*[-–|]\s*/);
      let lyricsSnippet = "";
      if (parts.length >= 2) {
        try {
          const { data } = await axios.get(
            `https://api.lyrics.ovh/v1/${encodeURIComponent(parts[0].trim())}/${encodeURIComponent(parts.slice(1).join(" ").trim())}`,
            { timeout: 10000 },
          );
          if (data?.lyrics) lyricsSnippet = String(data.lyrics).trim().slice(0, 680);
        } catch {}
      }
      const thumb = await fetchYoutubeThumbByIdOrQuery(`${q} lyrics`);
      if (thumb || lyricsSnippet) {
        return {
          title: `${cmd.toUpperCase()} • ${thumb?.title || q}`,
          lines: [lyricsSnippet || `${q}`],
          media: thumb || (await fetchWallpaperImage(q, { is4k: false })),
        };
      }
    }
    if (cmd === "apk" || cmd === "apkpure" || cmd === "fdroid") {
      const { data } = await axios.get(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=software&limit=1`, { timeout: 10000 });
      const a = data?.results?.[0];
      if (a) {
        const img = String(a.artworkUrl512 || a.artworkUrl100 || "").replace("100x100bb", "512x512bb");
        return makeOut(`${cmd.toUpperCase()} • ${a.trackName}`, [`${a.sellerName || ""} • ⭐ ${a.averageUserRating ? a.averageUserRating.toFixed(1) : "N/A"}`, String(a.description || "").slice(0, 220)], img, `${a.trackName} app`);
      }
    }
  } catch {
    // fallback to wallpaper image below
  }

  return makeOut(`${cmd.toUpperCase()} • ${q}`, [q], "", q);
}

module.exports = {
  dlBannerCaption,
  isValidImageBuffer,
  isDirectMediaUrl,
  downloadDirectMedia,
  fetchWallpaperImage,
  fetchGifMedia,
  fetchYoutubeThumbByIdOrQuery,
  fetchEntityWithImage,
  recentWallpaperUrls,
};
