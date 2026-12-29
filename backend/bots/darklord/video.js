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

const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";
const RESET = "\x1b[0m";

function runYtDlpWithProgress(args, label, onProgress = null, timeoutMs = DOWNLOAD_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const proc = spawn("yt-dlp", args);
    let stderrText = "";
    let lastPercent = "";
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { proc.kill("SIGKILL"); } catch {}
      reject(new Error(`yt-dlp timeout (${Math.round(timeoutMs / 1000)}s)`));
    }, timeoutMs);

    const handleChunk = (chunk) => {
      const text = chunk.toString();
      const match = text.match(/\[download\]\s+(\d+(?:\.\d+)?)%/);
      if (match) {
        const pct = `${match[1]}%`;
        if (pct !== lastPercent) {
          lastPercent = pct;
          process.stdout.write(
            `\r${YELLOW}[DRLNX PLAY - ${label}]${RESET} Telechajman: ${GREEN}${pct}${RESET}   `
          );
          if (typeof onProgress === "function") {
            const num = Math.min(99, Math.max(0, Math.round(parseFloat(match[1]))));
            if (Number.isFinite(num)) onProgress(num);
          }
        }
      }
    };

    proc.stdout.on("data", handleChunk);
    proc.stderr.on("data", (chunk) => {
      const s = chunk.toString();
      stderrText += s;
      handleChunk(chunk);
    });

    proc.on("close", (code) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      if (lastPercent) {
        process.stdout.write("\n");
      }
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderrText.trim() || `yt-dlp soti ak kòd ${code}`));
      }
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function removeIfExists(filePath) {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (_) {}
}

async function downloadVideoWithYtDlp(targetUrl, tmpPrefix, timeoutMs = DOWNLOAD_TIMEOUT_MS, onProgress = null) {
  const tmpDir = path.join(__dirname, "temp");
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }

  const mp4Path = path.join(tmpDir, `${tmpPrefix}.mp4`);
  const outTmpl = path.join(tmpDir, `${tmpPrefix}.%(ext)s`);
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
        outTmpl,
        "--",
        targetUrl,
      ],
      "VIDEO",
      onProgress,
      timeoutMs,
    );

    if (fs.existsSync(mp4Path)) {
      finalFile = mp4Path;
    }
  } catch (err1) {
    console.log("VIDEO ERROR:", err1?.message || err1);
    cleanupPrefix(tmpDir, tmpPrefix);
    try {
      await runYtDlpWithProgress(
        [
          "--newline",
          "-f",
          "best",
          "--no-playlist",
          "-o",
          outTmpl,
          "--",
          targetUrl,
        ],
        "VIDEO-2",
        onProgress,
        timeoutMs,
      );

      for (const ext of [".mp4", ".webm", ".mkv"]) {
        const candidate = path.join(tmpDir, `${tmpPrefix}${ext}`);
        if (fs.existsSync(candidate)) {
          finalFile = candidate;
          break;
        }
      }
    } catch (err2) {
      console.log("VIDEO ERROR:", err2?.message || err2);
    }
  }

  if (!finalFile || !fs.existsSync(finalFile)) {
    return null;
  }

  const stat = fs.statSync(finalFile);
  if (!stat.isFile() || stat.size < MIN_VIDEO_BYTES) {
    console.log("VIDEO ERROR:", `Downloaded video too small (${stat.size} bytes)`);
    return null;
  }

  return {
    file: path.basename(finalFile),
    full: finalFile,
    size: stat.size,
    ext: path.extname(finalFile).toLowerCase() || ".mp4",
    oversized: stat.size > MAX_VIDEO_BYTES,
  };
}

async function handleVideo({ sock, from, m, cmd, text, reply, replyCard, rechercheCard, downloadCard, progressBar, lang = "ht" }) {
  const { t } = require("./lang");
  const notFoundMsg = t(lang, "videoNotFound") || "Video not found";
  if (!text) return reply(t(lang, "usage", `.${cmd} [title or url]`));

  const tmpDir = path.join(__dirname, "temp");
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }
  const tmpPrefix = `video_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const mp4Path = path.join(tmpDir, `${tmpPrefix}.mp4`);
  const fallbackPath = path.join(tmpDir, `${tmpPrefix}.mkv`);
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

    const startedAt = Date.now();
    let video = await downloadVideoWithYtDlp(info.url, tmpPrefix, DOWNLOAD_TIMEOUT_MS, (pct) => {
      if (pct > lastP) updateProgress(pct).catch(() => {});
    });

    // If downloaded file exceeds 50 MB, convert with ffmpeg (720p first, then 480p) instead of rejecting it
    if (video && video.oversized) {
      const rem720 = Math.max(25000, DOWNLOAD_TIMEOUT_MS - (Date.now() - startedAt));
      const comp720 = await compressVideoWithFfmpeg(video, tmpPrefix, 720, 28, "96k", rem720);
      if (comp720 && !comp720.oversized) {
        video = comp720;
      } else {
        const sourceFor480 = comp720 || video;
        const rem480 = Math.max(25000, DOWNLOAD_TIMEOUT_MS - (Date.now() - startedAt));
        const comp480 = await compressVideoWithFfmpeg(sourceFor480, tmpPrefix, 480, 32, "64k", rem480);
        if (comp480) {
          video = comp480;
        } else if (comp720) {
          video = comp720;
        } else {
          console.log("VIDEO ERROR:", `Oversized video (${video.size} bytes) failed 720p/480p ffmpeg compression`);
          video = null;
        }
      }
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(800);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!video) {
      console.log("VIDEO ERROR:", `All download methods returned empty for "${titre}" (${info.url})`);
      return reply(notFoundMsg);
    }

    const sendFileName = buildVideoFileName(titre, artiste, video.ext);
    const videoBuffer = fs.readFileSync(video.full);

    if (cmd === "videodoc") {
      await sock.sendMessage(
        from,
        {
          document: videoBuffer,
          fileName: sendFileName,
          mimetype: mimeForVideo(sendFileName),
        },
        { quoted: m },
      );
    } else {
      await sock.sendMessage(
        from,
        {
          video: videoBuffer,
          mimetype: mimeForVideo(sendFileName),
          fileName: sendFileName,
          caption: replyCard(titre),
        },
        { quoted: m },
      );
    }
  } catch (err) {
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
      removeIfExists(path.join(tmpDir, `${tmpPrefix}${ext}`));
    }
    cleanupPrefix(tmpDir, tmpPrefix);
    cleanupPrefix(os.tmpdir(), tmpPrefix);
  }
}

module.exports = {
  handleVideo,
  runYtDlpWithProgress,
  searchVideo,
  downloadVideoWithYtDlp,
  findDownloadedVideo,
  compressVideoWithFfmpeg,
  buildVideoFileName,
};
