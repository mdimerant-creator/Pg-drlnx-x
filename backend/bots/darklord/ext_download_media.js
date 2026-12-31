const fs = require("node:fs");
const sharp = require("sharp");
const { findMediaInMessage, downloadMediaBuffer } = require("./media");
const { L, formatBytes, runBin, makeTempPath, rmSafe } = require("./ext_helpers");

// 77 real download / search / metadata / media-link commands (23 existing + 77 = 100)
const DL_SEARCH_SPECS = {
  ytsearch: ["YouTube", (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`],
  ytchannel: ["YouTube Channel", (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAg%253D%253D`],
  ytlive: ["YouTube Live", (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgJAAQ%253D%253D`],
  ytmusic: ["YouTube Music", (q) => `https://music.youtube.com/search?q=${encodeURIComponent(q)}`],
  spotify: ["Spotify", (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`],
  deezer: ["Deezer", (q) => `https://www.deezer.com/search/${encodeURIComponent(q)}`],
  applemusic: ["Apple Music", (q) => `https://music.apple.com/us/search?term=${encodeURIComponent(q)}`],
  audiomack: ["Audiomack", (q) => `https://audiomack.com/search?q=${encodeURIComponent(q)}`],
  bandcamp: ["Bandcamp", (q) => `https://bandcamp.com/search?q=${encodeURIComponent(q)}`],
  mixcloud: ["Mixcloud", (q) => `https://www.mixcloud.com/search/?q=${encodeURIComponent(q)}`],
  boomplay: ["Boomplay", (q) => `https://www.boomplay.com/search/default/${encodeURIComponent(q)}`],
  tidal: ["Tidal", (q) => `https://listen.tidal.com/search?q=${encodeURIComponent(q)}`],
  lyrics: ["Lyrics", (q) => `https://genius.com/search?q=${encodeURIComponent(q)}`],
  genius: ["Genius", (q) => `https://genius.com/search?q=${encodeURIComponent(q)}`],
  azlyrics: ["AZLyrics", (q) => `https://search.azlyrics.com/search.php?q=${encodeURIComponent(q)}`],
  chords: ["Chords", (q) => `https://www.ultimate-guitar.com/search.php?search_type=title&value=${encodeURIComponent(q)}`],
  podcast: ["Podcast", (q) => `https://podcasts.apple.com/search?term=${encodeURIComponent(q)}`],
  radio: ["Radio", (q) => `https://tunein.com/search/?query=${encodeURIComponent(q)}`],
  ringtone: ["Ringtone", (q) => `https://www.zedge.net/find/ringtones/${encodeURIComponent(q)}`],
  wallpaper: ["Wallpaper", (q) => `https://unsplash.com/s/photos/${encodeURIComponent(q)}`],
  wallpaper4k: ["Wallpaper 4K", (q) => `https://wallhaven.cc/search?q=${encodeURIComponent(q)}`],
  pexels: ["Pexels", (q) => `https://www.pexels.com/search/${encodeURIComponent(q)}/`],
  pixabay: ["Pixabay", (q) => `https://pixabay.com/images/search/${encodeURIComponent(q)}/`],
  unsplash: ["Unsplash", (q) => `https://unsplash.com/s/photos/${encodeURIComponent(q)}`],
  imgur: ["Imgur", (q) => `https://imgur.com/search?q=${encodeURIComponent(q)}`],
  tenor: ["Tenor GIF", (q) => `https://tenor.com/search/${encodeURIComponent(q)}-gifs`],
  giphy: ["Giphy GIF", (q) => `https://giphy.com/search/${encodeURIComponent(q)}`],
  flaticon: ["Flaticon", (q) => `https://www.flaticon.com/search?word=${encodeURIComponent(q)}`],
  freepik: ["Freepik", (q) => `https://www.freepik.com/search?query=${encodeURIComponent(q)}`],
  fonts: ["Google Fonts", (q) => `https://fonts.google.com/?query=${encodeURIComponent(q)}`],
  dafont: ["DaFont", (q) => `https://www.dafont.com/search.php?q=${encodeURIComponent(q)}`],
  apk: ["APKMirror", (q) => `https://www.apkmirror.com/?s=${encodeURIComponent(q)}`],
  apkpure: ["APKPure", (q) => `https://apkpure.com/search?q=${encodeURIComponent(q)}`],
  fdroid: ["F-Droid", (q) => `https://search.f-droid.org/?q=${encodeURIComponent(q)}`],
  githubdl: ["GitHub", (q) => `https://github.com/search?q=${encodeURIComponent(q)}`],
  gitlabdl: ["GitLab", (q) => `https://gitlab.com/search?search=${encodeURIComponent(q)}`],
  npmpkg: ["NPM", (q) => `https://www.npmjs.com/search?q=${encodeURIComponent(q)}`],
  pypipkg: ["PyPI", (q) => `https://pypi.org/search/?q=${encodeURIComponent(q)}`],
  dockerhub: ["Docker Hub", (q) => `https://hub.docker.com/search?q=${encodeURIComponent(q)}`],
  archiveorg: ["Archive.org", (q) => `https://archive.org/search?query=${encodeURIComponent(q)}`],
  gutenberg: ["Project Gutenberg", (q) => `https://www.gutenberg.org/ebooks/search/?query=${encodeURIComponent(q)}`],
  openlibrary: ["OpenLibrary", (q) => `https://openlibrary.org/search?q=${encodeURIComponent(q)}`],
  pdfsearch: ["PDF Search", (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q + " filetype:pdf")}`],
  scholar: ["Google Scholar", (q) => `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`],
  wiki: ["Wikipedia", (q) => `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`],
  imdb: ["IMDb", (q) => `https://www.imdb.com/find/?q=${encodeURIComponent(q)}`],
  tmdb: ["TMDB", (q) => `https://www.themoviedb.org/search?query=${encodeURIComponent(q)}`],
  mal: ["MyAnimeList", (q) => `https://myanimelist.net/search/all?q=${encodeURIComponent(q)}`],
  anilist: ["AniList", (q) => `https://anilist.co/search/anime?search=${encodeURIComponent(q)}`],
  mangadex: ["MangaDex", (q) => `https://mangadex.org/search?q=${encodeURIComponent(q)}`],
  subtitles: ["OpenSubtitles", (q) => `https://www.opensubtitles.org/en/search2/sublanguageid-all/moviename-${encodeURIComponent(q)}`],
  twitchsearch: ["Twitch", (q) => `https://www.twitch.tv/search?term=${encodeURIComponent(q)}`],
  kicksearch: ["Kick", (q) => `https://kick.com/search?query=${encodeURIComponent(q)}`],
  rumble: ["Rumble", (q) => `https://rumble.com/search/video?q=${encodeURIComponent(q)}`],
  bilibili: ["Bilibili", (q) => `https://search.bilibili.com/all?keyword=${encodeURIComponent(q)}`],
  odyssey: ["Odysee", (q) => `https://odysee.com/$/search?q=${encodeURIComponent(q)}`],
  steam: ["Steam", (q) => `https://store.steampowered.com/search/?term=${encodeURIComponent(q)}`],
  itchio: ["Itch.io", (q) => `https://itch.io/search?q=${encodeURIComponent(q)}`],
  curseforge: ["CurseForge", (q) => `https://www.curseforge.com/search?search=${encodeURIComponent(q)}`],
  modrinth: ["Modrinth", (q) => `https://modrinth.com/mods?q=${encodeURIComponent(q)}`],
  soundcloudsearch: ["SoundCloud", (q) => `https://soundcloud.com/search?q=${encodeURIComponent(q)}`],
  ttsearch: ["TikTok", (q) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`],
  igsearch: ["Instagram", (q) => `https://www.instagram.com/explore/tags/${encodeURIComponent(q.replace(/\s+/g, ""))}/`],
  fbsearch: ["Facebook", (q) => `https://www.facebook.com/search/top?q=${encodeURIComponent(q)}`],
  xsearch: ["X / Twitter", (q) => `https://x.com/search?q=${encodeURIComponent(q)}`],
  redditsearch: ["Reddit", (q) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}`],
  pinsearch: ["Pinterest", (q) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}`],
  wikimedia: ["Wikimedia", (q) => `https://commons.wikimedia.org/w/index.php?search=${encodeURIComponent(q)}`],
  soundcloudtracks: ["SC Tracks", (q) => `https://soundcloud.com/search/sounds?q=${encodeURIComponent(q)}`],
  ytshortssearch: ["YT Shorts", (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q + " #shorts")}`],
};

const DL_META_CMDS = [
  "ytinfo", "ytthumb", "ytid", "ytformats", "yturl", "dlinfo", "dlsize",
];

const EXT_DL_LIST = [...Object.keys(DL_SEARCH_SPECS), ...DL_META_CMDS];

// 63 real media commands (37 existing + 63 = 100)
const EXT_MEDIA_IMG_SVG = [
  "textcard", "darkcard", "goldcard", "neoncard", "bluecard", "redcard", "greencard",
  "badge", "banner", "quoteimg", "titleimg", "logoimg", "namecard", "vipcard",
  "modcard", "admincard", "warnimg", "welcomecard", "goodbyecard", "certimg",
  "posterimg", "memeimg", "statcard", "rankcard",
];

const EXT_MEDIA_SHARP = [
  "flipx", "flipy", "rot90", "rot180", "rot270", "tintred", "tintblue", "tintgreen",
  "tintgold", "tintpurple", "sharpen", "bright", "darkimg", "saturate", "desaturate",
  "negate", "threshold", "median", "normalize", "pixelate", "thumb128", "thumb256",
  "thumb512", "sqcrop", "widecrop", "tallcrop", "towebp", "tojpg", "topng", "imginfo",
  "imgpalette", "borderwhite", "borderblack", "bordergold",
];

const EXT_MEDIA_FFMPEG = [
  "audioinfo", "videoinfo", "extractaudio", "loop2x", "fadein",
];

const EXT_MEDIA_LIST = [...EXT_MEDIA_IMG_SVG, ...EXT_MEDIA_SHARP, ...EXT_MEDIA_FFMPEG];

function escXml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSvgCard(cmd, text) {
  const palettes = {
    goldcard: ["#0a0a0a", "#f5c542", "#fff6d1"],
    neoncard: ["#06111c", "#00f0ff", "#e8fcff"],
    bluecard: ["#06142e", "#3b82f6", "#e0edff"],
    redcard: ["#1c0608", "#ef4444", "#ffe5e5"],
    greencard: ["#061a11", "#22c55e", "#e3ffe9"],
    vipcard: ["#140c1f", "#f5c542", "#ffe8a3"],
    modcard: ["#071821", "#06b6d4", "#d8f9ff"],
    admincard: ["#1c1006", "#f97316", "#ffedd5"],
    warnimg: ["#210707", "#f43f5e", "#ffe4e6"],
    welcomecard: ["#061d17", "#10b981", "#d1fae5"],
    goodbyecard: ["#141326", "#a78bfa", "#ede9fe"],
    certimg: ["#0f172a", "#eab308", "#fef9c3"],
  };
  const [bg, accent, fg] = palettes[cmd] || ["#0b1220", "#00e5ff", "#f8fafc"];
  const title = cmd.replace(/(card|img)$/i, "").toUpperCase();
  const body = escXml((text || "DARKLORD").slice(0, 72));
  return Buffer.from(
    `<svg width="800" height="420" xmlns="http://www.w3.org/2000/svg">` +
    `<rect width="800" height="420" rx="28" fill="${bg}"/>` +
    `<rect x="18" y="18" width="764" height="384" rx="22" fill="none" stroke="${accent}" stroke-width="5"/>` +
    `<text x="400" y="96" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="bold" fill="${accent}" text-anchor="middle">${escXml(title)}</text>` +
    `<line x1="120" y1="126" x2="680" y2="126" stroke="${accent}" stroke-width="2" opacity="0.55"/>` +
    `<text x="400" y="232" font-family="DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="bold" fill="${fg}" text-anchor="middle">${body}</text>` +
    `<text x="400" y="365" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" fill="${accent}" opacity="0.85" text-anchor="middle">DARKLORD</text>` +
    `</svg>`
  );
}

function extractYtId(url) {
  const s = String(url || "");
  const m = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : "";
}

async function handleExtDownload(ctx) {
  const { cmd, text, reply, lang } = ctx;
  if (DL_SEARCH_SPECS[cmd]) {
    if (!text) return reply(L(lang, `Itilize: .${cmd} [tèks]`, `Utilisation : .${cmd} [texte]`, `Usage: .${cmd} [query]`));
    const [label, fn] = DL_SEARCH_SPECS[cmd];
    return reply(`🔎 *${label}*\n${fn(text)}`);
  }

  if (!text) return reply(L(lang, `Itilize: .${cmd} [url oswa tit]`, `Utilisation : .${cmd} [url ou titre]`, `Usage: .${cmd} [url or title]`));

  if (cmd === "ytid") {
    const id = extractYtId(text);
    return reply(id ? `ID: ${id}` : L(lang, "ID YouTube pa jwenn.", "ID YouTube introuvable.", "YouTube ID not found."));
  }
  if (cmd === "yturl") {
    const id = extractYtId(text);
    if (id) return reply(`https://www.youtube.com/watch?v=${id}`);
    return reply(`https://www.youtube.com/results?search_query=${encodeURIComponent(text)}`);
  }
  if (cmd === "ytthumb") {
    const id = extractYtId(text);
    if (!id) return reply(L(lang, "Mete yon lyen YouTube valid.", "Entrez un lien YouTube valide.", "Provide a valid YouTube link."));
    return reply(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
  }

  // ytinfo / ytformats / dlinfo / dlsize via yt-dlp --dump-json
  const target = /^https?:\/\//i.test(text) ? text : `ytsearch1:${text}`;
  const flags = cmd === "ytformats"
    ? ["-F", "--no-playlist", "--no-warnings", target]
    : ["--dump-json", "--no-playlist", "--no-warnings", target];
  const res = await runBin("yt-dlp", flags, 30000);
  if (res.code !== 0 || !res.stdout.trim()) {
    return reply(L(lang, "Pa ka jwenn enfòmasyon medya a.", "Impossible de récupérer les infos média.", "Could not fetch media info."));
  }
  if (cmd === "ytformats") {
    return reply(res.stdout.trim().slice(0, 1800));
  }
  try {
    const info = JSON.parse(res.stdout.trim().split("\n")[0]);
    if (cmd === "dlsize") {
      const sz = info.filesize || info.filesize_approx || 0;
      return reply(`📦 *${info.title || text}*\n${L(lang, "Gwosè", "Taille", "Size")}: ${sz ? formatBytes(sz) : "N/A"}`);
    }
    const lines = [
      `🎬 *${info.title || text}*`,
      `👤 ${info.uploader || info.channel || "N/A"}`,
      `⏱ ${info.duration_string || "N/A"}`,
      `👁 ${info.view_count != null ? info.view_count : "N/A"}`,
      `🔗 ${info.webpage_url || text}`,
    ];
    return reply(lines.join("\n"));
  } catch {
    return reply(L(lang, "Erè lekti metadata.", "Erreur lecture métadonnées.", "Metadata parse error."));
  }
}

async function handleExtMedia(ctx) {
  const { sock, from, m, cmd, text, reply, lang } = ctx;

  if (EXT_MEDIA_IMG_SVG.includes(cmd)) {
    const svg = buildSvgCard(cmd, text || "DARKLORD");
    const png = await sharp(svg).png().toBuffer();
    return sock.sendMessage(from, { image: png, caption: text || cmd.toUpperCase() }, { quoted: m });
  }

  const media = findMediaInMessage(m);
  if (!media) {
    return reply(L(lang, "Reponn yon foto / videyo / audio pou kòmand sa a.", "Répondez à une image / vidéo / audio.", "Reply to an image / video / audio."));
  }

  if (EXT_MEDIA_FFMPEG.includes(cmd)) {
    const buf = await downloadMediaBuffer(media);
    const inPath = makeTempPath("extm_in", media.type === "audio" ? ".mp3" : ".mp4");
    let outPath = null;
    try {
      fs.writeFileSync(inPath, buf);
      if (cmd === "audioinfo" || cmd === "videoinfo") {
        const res = await runBin("ffprobe", ["-v", "error", "-show_entries", "format=duration,size,format_name:stream=codec_name,width,height,sample_rate", "-of", "default=noprint_wrappers=1", inPath], 20000);
        return reply(res.stdout.trim() || `${L(lang, "Gwosè", "Taille", "Size")}: ${formatBytes(buf.length)}`);
      }
      if (cmd === "extractaudio") {
        outPath = makeTempPath("extm_out", ".mp3");
        const r = await runBin("ffmpeg", ["-y", "-i", inPath, "-vn", "-b:a", "128k", outPath], 45000);
        if (r.code !== 0 || !fs.existsSync(outPath)) return reply(L(lang, "Echèk konvèsyon.", "Échec conversion.", "Conversion failed."));
        return sock.sendMessage(from, { audio: fs.readFileSync(outPath), mimetype: "audio/mpeg", ptt: false }, { quoted: m });
      }
      if (cmd === "loop2x") {
        outPath = makeTempPath("extm_out", media.type === "audio" ? ".mp3" : ".mp4");
        const args = media.type === "audio"
          ? ["-y", "-stream_loop", "1", "-i", inPath, "-c:a", "libmp3lame", outPath]
          : ["-y", "-stream_loop", "1", "-i", inPath, "-c:v", "libx264", "-preset", "veryfast", "-c:a", "aac", outPath];
        const r = await runBin("ffmpeg", args, 45000);
        if (r.code !== 0 || !fs.existsSync(outPath)) return reply(L(lang, "Echèk loop.", "Échec boucle.", "Loop failed."));
        return media.type === "audio"
          ? sock.sendMessage(from, { audio: fs.readFileSync(outPath), mimetype: "audio/mpeg" }, { quoted: m })
          : sock.sendMessage(from, { video: fs.readFileSync(outPath), mimetype: "video/mp4" }, { quoted: m });
      }
      if (cmd === "fadein") {
        outPath = makeTempPath("extm_out", ".mp3");
        const r = await runBin("ffmpeg", ["-y", "-i", inPath, "-af", "afade=t=in:ss=0:d=3", outPath], 45000);
        if (r.code !== 0 || !fs.existsSync(outPath)) return reply(L(lang, "Echèk efè.", "Échec effet.", "Effect failed."));
        return sock.sendMessage(from, { audio: fs.readFileSync(outPath), mimetype: "audio/mpeg" }, { quoted: m });
      }
    } finally {
      rmSafe(inPath);
      rmSafe(outPath);
    }
  }

  // Sharp image commands
  if (media.type !== "image" && media.type !== "sticker") {
    return reply(L(lang, "Reponn yon imaj oswa sticker.", "Répondez à une image ou un sticker.", "Reply to an image or sticker."));
  }
  const buf = await downloadMediaBuffer(media);
  let img = sharp(buf);
  const meta = await img.metadata();

  if (cmd === "imginfo") {
    return reply(`🖼 *IMAGE INFO*\n${meta.format || "?"} • ${meta.width || "?"}x${meta.height || "?"}\n${L(lang, "Gwosè", "Taille", "Size")}: ${formatBytes(buf.length)}\nAlpha: ${meta.hasAlpha ? "Yes" : "No"}`);
  }
  if (cmd === "imgpalette") {
    const stats = await img.stats();
    const dom = stats.dominant || { r: 0, g: 0, b: 0 };
    const hex = `#${[dom.r, dom.g, dom.b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("")}`;
    return reply(`🎨 ${L(lang, "Koulè dominan", "Couleur dominante", "Dominant color")}: ${hex} (rgb ${Math.round(dom.r)}, ${Math.round(dom.g)}, ${Math.round(dom.b)})`);
  }

  switch (cmd) {
    case "flipx": img = img.flop(); break;
    case "flipy": img = img.flip(); break;
    case "rot90": img = img.rotate(90); break;
    case "rot180": img = img.rotate(180); break;
    case "rot270": img = img.rotate(270); break;
    case "tintred": img = img.tint({ r: 239, g: 68, b: 68 }); break;
    case "tintblue": img = img.tint({ r: 59, g: 130, b: 246 }); break;
    case "tintgreen": img = img.tint({ r: 34, g: 197, b: 94 }); break;
    case "tintgold": img = img.tint({ r: 245, g: 197, b: 66 }); break;
    case "tintpurple": img = img.tint({ r: 168, g: 85, b: 247 }); break;
    case "sharpen": img = img.sharpen(2.5); break;
    case "bright": img = img.modulate({ brightness: 1.35 }); break;
    case "darkimg": img = img.modulate({ brightness: 0.6 }); break;
    case "saturate": img = img.modulate({ saturation: 1.8 }); break;
    case "desaturate": img = img.modulate({ saturation: 0.2 }); break;
    case "negate": img = img.negate(); break;
    case "threshold": img = img.threshold(128); break;
    case "median": img = img.median(5); break;
    case "normalize": img = img.normalize(); break;
    case "pixelate": {
      const w = Math.max(24, Math.floor((meta.width || 256) / 14));
      const h = Math.max(24, Math.floor((meta.height || 256) / 14));
      img = sharp(await sharp(buf).resize(w, h, { fit: "inside" }).toBuffer()).resize(meta.width || 512, meta.height || 512, { kernel: "nearest" });
      break;
    }
    case "thumb128": img = img.resize(128, 128, { fit: "inside" }); break;
    case "thumb256": img = img.resize(256, 256, { fit: "inside" }); break;
    case "thumb512": img = img.resize(512, 512, { fit: "inside" }); break;
    case "sqcrop": img = img.resize(512, 512, { fit: "cover" }); break;
    case "widecrop": img = img.resize(800, 450, { fit: "cover" }); break;
    case "tallcrop": img = img.resize(450, 800, { fit: "cover" }); break;
    case "borderwhite": img = img.extend({ top: 18, bottom: 18, left: 18, right: 18, background: "#ffffff" }); break;
    case "borderblack": img = img.extend({ top: 18, bottom: 18, left: 18, right: 18, background: "#000000" }); break;
    case "bordergold": img = img.extend({ top: 18, bottom: 18, left: 18, right: 18, background: "#f5c542" }); break;
    case "towebp": {
      const out = await img.webp({ quality: 85 }).toBuffer();
      return sock.sendMessage(from, { document: out, fileName: "image.webp", mimetype: "image/webp" }, { quoted: m });
    }
    case "tojpg": {
      const out = await img.jpeg({ quality: 88 }).toBuffer();
      return sock.sendMessage(from, { image: out, mimetype: "image/jpeg" }, { quoted: m });
    }
    case "topng": {
      const out = await img.png().toBuffer();
      return sock.sendMessage(from, { document: out, fileName: "image.png", mimetype: "image/png" }, { quoted: m });
    }
    default:
      break;
  }

  const out = await img.png().toBuffer();
  return sock.sendMessage(from, { image: out, caption: cmd.toUpperCase() }, { quoted: m });
}

module.exports = {
  EXT_DL_LIST,
  EXT_MEDIA_LIST,
  handleExtDownload,
  handleExtMedia,
};
