const axios = require("axios");
const yts = require("yt-search");
const {
  UA,
  recentImageUrls: recentWallpaperUrls,
  normalizeQueryKey,
  shuffleArray,
  pickFreshCandidates,
  isValidImageBuffer,
  isDirectMediaUrl,
  downloadDirectMedia,
  tryWikimedia,
  tryRedditImages,
  fetchRandomImageBuffer,
} = require("../../lib/imageFetcher");

function getRecentUrlList(key) {
  const arr = recentWallpaperUrls.get(key);
  return Array.isArray(arr) ? arr : [];
}

function rememberWallpaperUrl(key, url) {
  const norm = String(url || "").trim();
  if (!norm) return;
  const current = getRecentUrlList(key).filter((u) => u !== norm);
  current.push(norm);
  while (current.length > 12) current.shift();
  recentWallpaperUrls.set(key, current);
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

async function fetchWallpaperImage(query, options = {}) {
  return fetchRandomImageBuffer(query, {
    ...options,
    botKey: options.botKey || "darklord",
  });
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
