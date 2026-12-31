const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const sharp = require("sharp");
const { handlePlay } = require("./play");
const { handleVideo } = require("./video");
const { findMediaInMessage, downloadMediaBuffer } = require("./media");
const { L, formatBytes, runBin, makeTempPath, rmSafe } = require("./ext_helpers");
const {
  dlBannerCaption,
  downloadDirectMedia,
  fetchWallpaperImage,
  fetchGifMedia,
  fetchYoutubeThumbByIdOrQuery,
  fetchEntityWithImage,
} = require("./ext_dl_fetchers");

// 77 real download commands (23 existing + 77 = 100) — ALWAYS sends real media, never bare links
const DL_IMAGE_CMDS = {
  wallpaper: { label: "Wallpaper", is4k: false, preferred: "wallhaven" },
  wallpaper4k: { label: "Wallpaper 4K", is4k: true, preferred: "wallhaven" },
  pexels: { label: "Pexels", is4k: false, preferred: "unsplash" },
  pixabay: { label: "Pixabay", is4k: false, preferred: "openverse" },
  unsplash: { label: "Unsplash", is4k: false, preferred: "unsplash" },
  imgur: { label: "Imgur", is4k: false, preferred: "imgur" },
  flaticon: { label: "Flaticon", is4k: false, preferred: "openverse" },
  freepik: { label: "Freepik", is4k: false, preferred: "unsplash" },
  pinsearch: { label: "Pinterest", is4k: false, preferred: "pinsearch" },
  wikimedia: { label: "Wikimedia", is4k: false, preferred: "wikimedia" },
};

const DL_GIF_CMDS = ["tenor", "giphy"];

const DL_AUDIO_CMDS = [
  "ytmusic", "spotify", "deezer", "applemusic", "audiomack", "bandcamp",
  "mixcloud", "boomplay", "tidal", "podcast", "radio", "ringtone",
  "soundcloudsearch", "soundcloudtracks",
];

const DL_VIDEO_CMDS = [
  "ytsearch", "ytshortssearch", "ttsearch", "igsearch", "fbsearch",
  "xsearch", "redditsearch", "rumble", "bilibili", "odyssey",
];

const DL_CHANNEL_THUMB_CMDS = ["ytchannel", "ytlive", "twitchsearch", "kicksearch"];

const DL_ENTITY_CMDS = [
  "lyrics", "genius", "azlyrics", "chords", "fonts", "dafont",
  "apk", "apkpure", "fdroid", "githubdl", "gitlabdl", "npmpkg",
  "pypipkg", "dockerhub", "archiveorg", "gutenberg", "openlibrary",
  "pdfsearch", "scholar", "wiki", "imdb", "tmdb", "mal", "anilist",
  "mangadex", "subtitles", "steam", "itchio", "curseforge", "modrinth",
];

const DL_META_CMDS = [
  "ytinfo", "ytthumb", "ytid", "ytformats", "yturl", "dlinfo", "dlsize",
];

const EXT_DL_LIST = [
  ...Object.keys(DL_IMAGE_CMDS),
  ...DL_GIF_CMDS,
  ...DL_AUDIO_CMDS,
  ...DL_VIDEO_CMDS,
  ...DL_CHANNEL_THUMB_CMDS,
  ...DL_ENTITY_CMDS,
  ...DL_META_CMDS,
];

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

async function sendSoundCloudOrPlay(ctx) {
  const { sock, from, m, text, reply, rechercheCard, downloadCard, progressBar, lang } = ctx;
  const tmpPrefix = `sc_dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const outTpl = path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`);
  const res = await runBin("yt-dlp", ["-x", "--audio-format", "mp3", "--no-playlist", "--no-warnings", "-o", outTpl, `scsearch1:${text}`], 60000);
  const files = fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith(tmpPrefix) && /\.(mp3|m4a|opus|webm)$/i.test(x));
  if (res.code === 0 && files.length) {
    const full = path.join(os.tmpdir(), files[0]);
    try {
      const buf = fs.readFileSync(full);
      return await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg", ptt: false }, { quoted: m });
    } finally {
      rmSafe(full);
    }
  }
  for (const f of files) rmSafe(path.join(os.tmpdir(), f));
  return handlePlay({ sock, from, m, cmd: "play", text, reply, rechercheCard, downloadCard, progressBar, lang });
}

async function handleExtDownload(ctx) {
  const { sock, from, m, cmd, text, reply, replyCard, rechercheCard, downloadCard, progressBar, lang } = ctx;
  if (!text) {
    return reply(L(lang, `Itilize: .${cmd} [non / tèks]`, `Utilisation : .${cmd} [nom / texte]`, `Usage: .${cmd} [query]`));
  }

  // 1) Wallpapers & direct image download commands -> ALWAYS send { image: buffer, caption }
  if (DL_IMAGE_CMDS[cmd]) {
    const spec = DL_IMAGE_CMDS[cmd];
    const got = await fetchWallpaperImage(text, spec);
    if (!got?.buffer) {
      return reply(dlBannerCaption(spec.label, [L(lang, `Pa ka telechaje imaj pou "${text}".`, `Impossible de télécharger l'image pour "${text}".`, `Could not download image for "${text}".`)]));
    }
    const details = [
      `${L(lang, "Rechèch", "Recherche", "Query")}: ${text}`,
      got.resolution ? `${L(lang, "Kalite", "Qualité", "Quality")}: ${got.resolution}` : "",
      `${L(lang, "Sous", "Source", "Source")}: ${got.source}`,
    ];
    return sock.sendMessage(from, { image: got.buffer, caption: dlBannerCaption(spec.label, details) }, { quoted: m });
  }

  // 2) GIF download commands -> real GIF/MP4 media buffer
  if (DL_GIF_CMDS.includes(cmd)) {
    const got = await fetchGifMedia(text);
    if (!got?.buffer) {
      return reply(dlBannerCaption(cmd.toUpperCase(), [L(lang, `Pa ka telechaje GIF pou "${text}".`, `Impossible de télécharger le GIF pour "${text}".`, `Could not download GIF for "${text}".`)]));
    }
    const caption = dlBannerCaption(`${cmd.toUpperCase()} GIF`, [text, `${L(lang, "Sous", "Source", "Source")}: ${got.source}`]);
    if (got.isVideo) {
      return sock.sendMessage(from, { video: got.buffer, gifPlayback: true, mimetype: "video/mp4", caption }, { quoted: m });
    }
    return sock.sendMessage(from, { image: got.buffer, caption }, { quoted: m });
  }

  // 3) Audio search & download commands -> real audio file via yt-dlp / play.js
  if (DL_AUDIO_CMDS.includes(cmd)) {
    if (cmd === "soundcloudsearch" || cmd === "soundcloudtracks") {
      return sendSoundCloudOrPlay(ctx);
    }
    const q = cmd === "ringtone" ? `${text} ringtone` : cmd === "podcast" ? `${text} podcast` : text;
    return handlePlay({ sock, from, m, cmd: "play", text: q, reply, rechercheCard, downloadCard, progressBar });
  }

  // 4) Video search & download commands -> real video file via video.js (480p/360p cached)
  if (DL_VIDEO_CMDS.includes(cmd)) {
    const q = cmd === "ytshortssearch" ? `${text} shorts` : text;
    return handleVideo({ sock, from, m, cmd: "video", text: q, reply, replyCard, rechercheCard, downloadCard, progressBar, lang });
  }

  // 5) Channel / live stream preview commands -> real thumbnail image buffer
  if (DL_CHANNEL_THUMB_CMDS.includes(cmd)) {
    const got = await fetchYoutubeThumbByIdOrQuery(text);
    if (!got?.buffer) {
      const fb = await fetchWallpaperImage(text, { is4k: false });
      if (!fb?.buffer) {
        return reply(dlBannerCaption(cmd.toUpperCase(), [L(lang, "Pa ka telechaje apèsi a.", "Impossible de télécharger l'aperçu.", "Could not download preview.")]));
      }
      return sock.sendMessage(from, { image: fb.buffer, caption: dlBannerCaption(cmd.toUpperCase(), [text]) }, { quoted: m });
    }
    return sock.sendMessage(from, { image: got.buffer, caption: dlBannerCaption(cmd.toUpperCase(), [got.title || text]) }, { quoted: m });
  }

  // 6) Knowledge / anime / movie / app / code / lyrics commands -> real image + info caption (never bare URL)
  if (DL_ENTITY_CMDS.includes(cmd)) {
    const info = await fetchEntityWithImage(cmd, text);
    const caption = dlBannerCaption(info.title, info.lines);
    if (info.media?.buffer) {
      return sock.sendMessage(from, { image: info.media.buffer, caption }, { quoted: m });
    }
    const cardPng = await sharp(buildSvgCard("titleimg", info.title)).png().toBuffer();
    return sock.sendMessage(from, { image: cardPng, caption }, { quoted: m });
  }

  // 7) Meta / Thumbnail / URL commands -> ALWAYS send real media (image/video), never bare URL
  if (cmd === "yturl") {
    return handleVideo({ sock, from, m, cmd: "video", text, reply, replyCard, rechercheCard, downloadCard, progressBar, lang });
  }
  if (cmd === "ytthumb") {
    const got = await fetchYoutubeThumbByIdOrQuery(text);
    if (!got?.buffer) {
      return reply(dlBannerCaption("YT THUMB", [L(lang, "Pa ka telechaje miniature a.", "Impossible de télécharger la miniature.", "Could not download thumbnail.")]));
    }
    return sock.sendMessage(from, { image: got.buffer, caption: dlBannerCaption("YT THUMB", [got.title || text, `ID: ${got.id}`]) }, { quoted: m });
  }
  if (cmd === "ytid") {
    const got = await fetchYoutubeThumbByIdOrQuery(text);
    const id = extractYtId(text) || got?.id || "";
    if (!id) return reply(dlBannerCaption("YT ID", [L(lang, "ID YouTube pa jwenn.", "ID YouTube introuvable.", "YouTube ID not found.")]));
    if (got?.buffer) {
      return sock.sendMessage(from, { image: got.buffer, caption: dlBannerCaption("YT ID", [got.title || text, `ID: ${id}`]) }, { quoted: m });
    }
    const cardPng = await sharp(buildSvgCard("badge", `ID: ${id}`)).png().toBuffer();
    return sock.sendMessage(from, { image: cardPng, caption: dlBannerCaption("YT ID", [`ID: ${id}`]) }, { quoted: m });
  }

  // ytinfo / ytformats / dlinfo / dlsize via yt-dlp --dump-json + real thumbnail image
  const target = /^https?:\/\//i.test(text) ? text : `ytsearch1:${text}`;
  const flags = cmd === "ytformats"
    ? ["-F", "--no-playlist", "--no-warnings", target]
    : ["--dump-json", "--no-playlist", "--no-warnings", target];
  const res = await runBin("yt-dlp", flags, 30000);
  if (res.code !== 0 || !res.stdout.trim()) {
    return reply(dlBannerCaption(cmd.toUpperCase(), [L(lang, "Pa ka jwenn enfòmasyon medya a.", "Impossible de récupérer les infos média.", "Could not fetch media info.")]));
  }
  if (cmd === "ytformats") {
    const thumb = await fetchYoutubeThumbByIdOrQuery(text);
    const caption = dlBannerCaption("YT FORMATS", [res.stdout.trim().slice(0, 900)]);
    if (thumb?.buffer) return sock.sendMessage(from, { image: thumb.buffer, caption }, { quoted: m });
    return reply(caption);
  }
  try {
    const info = JSON.parse(res.stdout.trim().split("\n")[0]);
    const thumbUrl = info.thumbnail || (info.id ? `https://i.ytimg.com/vi/${info.id}/hqdefault.jpg` : "");
    const thumb = thumbUrl ? await downloadDirectMedia(thumbUrl) : await fetchYoutubeThumbByIdOrQuery(text);
    const sz = info.filesize || info.filesize_approx || 0;
    const lines = cmd === "dlsize"
      ? [info.title || text, `${L(lang, "Gwosè", "Taille", "Size")}: ${sz ? formatBytes(sz) : "N/A"}`, `${L(lang, "Dire", "Durée", "Duration")}: ${info.duration_string || "N/A"}`]
      : [
          info.title || text,
          `👤 ${info.uploader || info.channel || "N/A"}`,
          `⏱ ${info.duration_string || "N/A"}`,
          `👁 ${info.view_count != null ? info.view_count : "N/A"}`,
          sz ? `📦 ${formatBytes(sz)}` : "",
        ];
    const caption = dlBannerCaption(cmd.toUpperCase(), lines);
    if (thumb?.buffer) {
      return sock.sendMessage(from, { image: thumb.buffer, caption }, { quoted: m });
    }
    return reply(caption);
  } catch {
    return reply(dlBannerCaption(cmd.toUpperCase(), [L(lang, "Erè lekti metadata.", "Erreur lecture métadonnées.", "Metadata parse error.")]));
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
