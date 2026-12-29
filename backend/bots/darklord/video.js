const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const axios = require("axios");
const yts = require("yt-search");

const DOWNLOAD_TIMEOUT_MS = 90000;
const MIN_VIDEO_BYTES = 50 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_VIDEO_EXTS = new Set([".mp4", ".mkv", ".webm"]);
const IGNORED_EXTS = new Set([".part", ".ytdl", ".webp", ".jpg", ".jpeg", ".png", ".json"]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runCmdCapture(bin, args, timeoutMs = DOWNLOAD_TIMEOUT_MS) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    };
    let child;
    try {
      child = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    } catch (err) {
      return resolve({ code: -1, stdout: "", stderr: String(err?.message || err) });
    }
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch {}
      finish(-1);
    }, timeoutMs);
    child.stdout.on("data", (d) => { stdout += d.toString(); });
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", (err) => { stderr += String(err?.message || err); finish(-1); });
    child.on("close", (code) => finish(code));
  });
}

function cleanupPrefix(dir, prefix) {
  try {
    fs.readdirSync(dir)
      .filter((x) => x.startsWith(prefix))
      .forEach((x) => {
        try { fs.unlinkSync(path.join(dir, x)); } catch {}
      });
  } catch (err) {
    console.log("VIDEO ERROR:", err);
  }
}

function findDownloadedVideo(dir, prefix) {
  try {
    const candidates = fs.readdirSync(dir).filter((x) => {
      if (!x.startsWith(prefix)) return false;
      const lower = x.toLowerCase();
      if (lower.endsWith(".part") || lower.endsWith(".ytdl")) return false;
      const ext = path.extname(lower);
      if (IGNORED_EXTS.has(ext)) return false;
      return ALLOWED_VIDEO_EXTS.has(ext);
    });
    for (const file of candidates) {
      const full = path.join(dir, file);
      const stat = fs.statSync(full);
      if (stat.isFile() && stat.size >= MIN_VIDEO_BYTES) {
        return {
          file,
          full,
          size: stat.size,
          ext: path.extname(file).toLowerCase(),
          oversized: stat.size > MAX_VIDEO_BYTES,
        };
      }
    }
  } catch (err) {
    console.log("VIDEO ERROR:", err);
  }
  return null;
}

function mimeForVideo(fileName) {
  const ext = path.extname(String(fileName || "")).toLowerCase();
  if (ext === ".mkv") return "video/x-matroska";
  if (ext === ".webm") return "video/webm";
  return "video/mp4";
}

function sanitizeFilePart(str, fallback = "") {
  const cleaned = String(str || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || fallback).slice(0, 80);
}

function buildVideoFileName(title, author, ext = ".mp4") {
  const safeExt = ALLOWED_VIDEO_EXTS.has(ext.toLowerCase()) ? ext.toLowerCase() : ".mp4";
  const safeTitle = sanitizeFilePart(title, "Video");
  const safeAuthor = sanitizeFilePart(author, "");
  return safeAuthor ? `${safeTitle} - ${safeAuthor}${safeExt}` : `${safeTitle}${safeExt}`;
}

async function compressVideoWithFfmpeg(video, tmpPrefix, maxHeight = 720, crf = 28, audioBitrate = "96k", timeoutMs = DOWNLOAD_TIMEOUT_MS) {
  const outFile = `${tmpPrefix}_${maxHeight}p.mp4`;
  const outFull = path.join(os.tmpdir(), outFile);
  const scaleExpr = `scale=-2:'min(${maxHeight},ih)'`;
  const ffRes = await runCmdCapture(
    "ffmpeg",
    [
      "-y", "-i", video.full,
      "-vf", scaleExpr,
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", String(crf),
      "-pix_fmt", "yuv420p",
      "-c:a", "aac",
      "-b:a", audioBitrate,
      "-movflags", "+faststart",
      outFull,
    ],
    timeoutMs,
  );
  if (ffRes.code !== 0 || !fs.existsSync(outFull)) {
    console.log("VIDEO ERROR:", ffRes.stderr || `ffmpeg compress ${maxHeight}p exit ${ffRes.code}`);
    return null;
  }
  const stat = fs.statSync(outFull);
  if (!stat.isFile() || stat.size < MIN_VIDEO_BYTES) {
    console.log("VIDEO ERROR:", `Compressed ${maxHeight}p video too small (${stat.size} bytes)`);
    return null;
  }
  return {
    file: outFile,
    full: outFull,
    size: stat.size,
    ext: ".mp4",
    oversized: stat.size > MAX_VIDEO_BYTES,
  };
}

// Primary search: yt-search (or direct URL metadata via yt-dlp --dump-json)
// Authorized fallback 1: Official YouTube Data API v3 (if YOUTUBE_API_KEY env var is set)
// Authorized fallback 2: yt-dlp --dump-json metadata search
async function searchVideo(query) {
  const isUrl = /^https?:\/\//i.test(query);

  if (isUrl) {
    try {
      const metaRes = await runCmdCapture(
        "yt-dlp",
        ["--dump-json", "--no-playlist", "--no-warnings", "--", query],
        30000,
      );
      if (metaRes.code === 0 && metaRes.stdout.trim()) {
        const info = JSON.parse(metaRes.stdout.trim().split("\n")[0]);
        return {
          title: info.title || query,
          url: info.webpage_url || info.original_url || query,
          author: info.artist || info.uploader || info.channel || "",
          duration: info.duration_string || "",
        };
      }
      console.log("VIDEO ERROR:", metaRes.stderr || `yt-dlp URL metadata exit ${metaRes.code}`);
    } catch (err) {
      console.log("VIDEO ERROR:", err);
    }
    return { title: query, url: query, author: "", duration: "" };
  }

  // 1. yt-search
  try {
    const res = await yts(query);
    const first = res && Array.isArray(res.videos) ? res.videos[0] : null;
    if (first && first.url) {
      return {
        title: first.title || query,
        url: first.url,
        author: first.author?.name || "",
        duration: first.timestamp || "",
      };
    }
    console.log("VIDEO ERROR:", `yt-search returned no URL for "${query}"`);
  } catch (err) {
    console.log("VIDEO ERROR:", err);
  }

  // 2. Official YouTube Data API v3 (authorized key via env)
  const ytApiKey = process.env.YOUTUBE_API_KEY;
  if (ytApiKey) {
    try {
      const apiRes = await axios.get("https://www.googleapis.com/youtube/v3/search", {
        params: {
          part: "snippet",
          type: "video",
          maxResults: 1,
          q: query,
          key: ytApiKey,
        },
        timeout: 15000,
      });
      const item = apiRes.data && Array.isArray(apiRes.data.items) ? apiRes.data.items[0] : null;
      const videoId = item && item.id ? item.id.videoId : "";
      if (videoId) {
        return {
          title: item.snippet?.title || query,
          url: `https://www.youtube.com/watch?v=${videoId}`,
          author: item.snippet?.channelTitle || "",
          duration: "",
        };
      }
      console.log("VIDEO ERROR:", `YouTube Data API returned no video for "${query}"`);
    } catch (err) {
      console.log("VIDEO ERROR:", err);
    }
  }

  // 3. yt-dlp metadata search fallback (keeps info.url populated)
  try {
    const metaRes = await runCmdCapture(
      "yt-dlp",
      ["--dump-json", "--no-playlist", "--no-warnings", "--default-search", "ytsearch1", "--", query],
      30000,
    );
    if (metaRes.code === 0 && metaRes.stdout.trim()) {
      const info = JSON.parse(metaRes.stdout.trim().split("\n")[0]);
      const resolvedUrl = info.webpage_url || info.original_url || (info.id ? `https://www.youtube.com/watch?v=${info.id}` : "");
      if (resolvedUrl) {
        return {
          title: info.title || query,
          url: resolvedUrl,
          author: info.artist || info.uploader || info.channel || "",
          duration: info.duration_string || "",
        };
      }
    }
    console.log("VIDEO ERROR:", metaRes.stderr || `yt-dlp metadata search exit ${metaRes.code}`);
  } catch (err) {
    console.log("VIDEO ERROR:", err);
  }

  return null;
}

const { runYtDlpWithProgress, removeIfExists } = require("./play");

const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";
const BLUE = "\x1b[34m";
const RESET = "\x1b[0m";

async function handleVideo({ sock, from, m, cmd, text, reply, replyCard, rechercheCard, downloadCard, progressBar, lang = "ht" }) {
  const { t } = require("./lang");
  const notFoundMsg = t(lang, "videoNotFound") || "Video not found";
  if (!text) return reply(t(lang, "usage", `.${cmd} [title or url]`));

  const tmpDir = path.join(__dirname, "temp");
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }

  const baseName = `video_${Date.now()}`;
  const mp4Path = path.join(tmpDir, `${baseName}.mp4`);
  const fallbackPath = path.join(tmpDir, `${baseName}.mkv`);
  let fakeTimer = null;
  let progMsg = null;

  try {
    await sock.sendMessage(from, { text: rechercheCard(text) }, { quoted: m });

    const info = await searchVideo(text);
    if (!info || !info.url) {
      console.log("VIDEO ERROR:", `No search result URL found for "${text}"`);
      return reply(notFoundMsg);
    }

    const titre = String(info.title || text).trim().split("\n")[0];
    const artiste = String(info.author || "").trim().split("\n")[0];

    await sock.sendMessage(from, { text: downloadCard(titre) }, { quoted: m });
    await sleep(1500);

    progMsg = await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
    let lastP = 0;
    const updateProgress = async (p) => {
      if (p === lastP) return;
      lastP = p;
      try {
        await sock.sendMessage(from, { text: progressBar(p), edit: progMsg.key });
      } catch {
        try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
        progMsg = await sock.sendMessage(from, { text: progressBar(p) }, { quoted: m });
      }
    };

    fakeTimer = setInterval(() => {
      if (lastP < 95) updateProgress(Math.min(95, lastP + 6 + Math.floor(Math.random() * 5))).catch(() => {});
    }, 1800);

    let finalFile = null;

    try {
      await runYtDlpWithProgress(
        [
          "--newline",
          "-f",
          "bestvideo[ext=mp4][height<=720]+bestaudio[ext=m4a]/best[ext=mp4]/best",
          "--merge-output-format",
          "mp4",
          "--no-playlist",
          "-o",
          path.join(tmpDir, `${baseName}.%(ext)s`),
          info.url,
        ],
        "VIDEO"
      );

      if (fs.existsSync(mp4Path)) {
        finalFile = mp4Path;
      }
    } catch (err1) {
      console.log("VIDEO ERROR:", err1?.message || err1);
      await runYtDlpWithProgress(
        [
          "--newline",
          "-f",
          "best",
          "--no-playlist",
          "-o",
          path.join(tmpDir, `${baseName}.%(ext)s`),
          info.url,
        ],
        "VIDEO-2"
      );

      for (const ext of [".mp4", ".webm", ".mkv"]) {
        const candidate = path.join(tmpDir, `${baseName}${ext}`);
        if (fs.existsSync(candidate)) {
          finalFile = candidate;
          break;
        }
      }
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(800);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!finalFile) {
      throw new Error("Fichye videyo a pa jwenn apre telechajman.");
    }

    console.log(`${BLUE}[DRLNX PLAY]${RESET} Ap voye videyo sou WhatsApp...`);
    const videoBuffer = fs.readFileSync(finalFile);

    if (cmd === "videodoc") {
      const sendFileName = buildVideoFileName(titre, artiste, path.extname(finalFile));
      await sock.sendMessage(
        from,
        {
          document: videoBuffer,
          fileName: sendFileName,
          mimetype: "video/mp4",
        },
        { quoted: m }
      );
    } else {
      await sock.sendMessage(
        from,
        {
          video: videoBuffer,
          mimetype: "video/mp4",
          caption: replyCard(titre),
        },
        { quoted: m }
      );
    }

    console.log(`${GREEN}[DRLNX PLAY]${RESET} Videyo voye sou WhatsApp!`);
  } catch (err) {
    console.log(`${YELLOW}[DRLNX PLAY] Erè:${RESET} ${err.message}`);
    console.log("VIDEO ERROR:", err);
    if (progMsg && progMsg.key) {
      try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
    }
    return reply(notFoundMsg);
  } finally {
    if (fakeTimer) clearInterval(fakeTimer);
    removeIfExists(mp4Path);
    removeIfExists(fallbackPath);
    for (const ext of [".webm", ".mkv"]) {
      removeIfExists(path.join(tmpDir, `${baseName}${ext}`));
    }
  }
}

module.exports = {
  handleVideo,
  runYtDlpWithProgress,
  searchVideo,
  findDownloadedVideo,
  compressVideoWithFfmpeg,
  buildVideoFileName,
};
