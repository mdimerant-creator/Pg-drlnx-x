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

const { handleVideo: playHandleVideo, runYtDlpWithProgress } = require("./play");

async function handleVideo(ctx) {
  return playHandleVideo({ ...ctx, searchFn: searchVideo });
}

module.exports = {
  handleVideo,
  runYtDlpWithProgress,
  searchVideo,
  findDownloadedVideo,
  compressVideoWithFfmpeg,
  buildVideoFileName,
};
