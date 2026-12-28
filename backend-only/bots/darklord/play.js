const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const yts = require("yt-search");

const DOWNLOAD_TIMEOUT_MS = 90000;
const MIN_AUDIO_BYTES = 10 * 1024;
const MAX_AUDIO_BYTES = 50 * 1024 * 1024; // 50 MB

const ALLOWED_AUDIO_EXTS = new Set([".mp3", ".m4a", ".webm", ".opus"]);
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
    console.log("PLAY ERROR:", err);
  }
}

function findDownloadedAudio(dir, prefix) {
  try {
    const candidates = fs.readdirSync(dir).filter((x) => {
      if (!x.startsWith(prefix)) return false;
      const lower = x.toLowerCase();
      if (lower.endsWith(".part") || lower.endsWith(".ytdl")) return false;
      const ext = path.extname(lower);
      if (IGNORED_EXTS.has(ext)) return false;
      return ALLOWED_AUDIO_EXTS.has(ext);
    });
    for (const file of candidates) {
      const full = path.join(dir, file);
      const stat = fs.statSync(full);
      if (stat.isFile() && stat.size >= MIN_AUDIO_BYTES) {
        return {
          file,
          full,
          size: stat.size,
          ext: path.extname(file).toLowerCase(),
          oversized: stat.size > MAX_AUDIO_BYTES,
        };
      }
    }
  } catch (err) {
    console.log("PLAY ERROR:", err);
  }
  return null;
}

function mimeForFile(fileName) {
  const ext = path.extname(String(fileName || "")).toLowerCase();
  if (ext === ".m4a") return "audio/mp4";
  if (ext === ".opus") return "audio/ogg; codecs=opus";
  if (ext === ".webm") return "audio/webm";
  return "audio/mpeg";
}

function sanitizeFilePart(str, fallback = "") {
  const cleaned = String(str || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || fallback).slice(0, 80);
}

function buildAudioFileName(title, author, ext = ".mp3") {
  const safeExt = ALLOWED_AUDIO_EXTS.has(ext.toLowerCase()) ? ext.toLowerCase() : ".mp3";
  const safeTitle = sanitizeFilePart(title, "Audio");
  const safeAuthor = sanitizeFilePart(author, "");
  if (!safeAuthor || safeTitle.toLowerCase().includes(safeAuthor.toLowerCase())) {
    return `${safeTitle}${safeExt}`;
  }
  return `${safeTitle} - ${safeAuthor}${safeExt}`;
}

async function compressToMp3128k(audio, tmpPrefix, timeoutMs = DOWNLOAD_TIMEOUT_MS) {
  const outFile = `${tmpPrefix}_128k.mp3`;
  const outFull = path.join(os.tmpdir(), outFile);
  const ffRes = await runCmdCapture(
    "ffmpeg",
    ["-y", "-i", audio.full, "-vn", "-ar", "44100", "-ac", "2", "-b:a", "128k", outFull],
    timeoutMs,
  );
  if (ffRes.code !== 0 || !fs.existsSync(outFull)) {
    console.log("PLAY ERROR:", ffRes.stderr || `ffmpeg compress exit ${ffRes.code}`);
    return null;
  }
  const stat = fs.statSync(outFull);
  if (!stat.isFile() || stat.size < MIN_AUDIO_BYTES) {
    console.log("PLAY ERROR:", `Compressed audio too small (${stat.size} bytes)`);
    return null;
  }
  return {
    file: outFile,
    full: outFull,
    size: stat.size,
    ext: ".mp3",
    oversized: stat.size > MAX_AUDIO_BYTES,
  };
}

// Search: yt-search only (no env vars required)
async function searchTrack(query) {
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
    console.log("PLAY ERROR:", `yt-search returned no URL for "${query}"`);
  } catch (err) {
    console.log("PLAY ERROR:", err);
  }
  return null;
}

// Download: yt-dlp only (3 attempts, zero env vars required)
async function downloadWithYtDlp(targetUrl, tmpPrefix, totalTimeoutMs = DOWNLOAD_TIMEOUT_MS) {
  const outTmpl = path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`);
  const common = ["--no-playlist", "--no-warnings", "--newline", "-o", outTmpl];
  const startedAt = Date.now();
  const attemptTimeout = () => Math.max(15000, Math.min(40000, totalTimeoutMs - (Date.now() - startedAt)));

  // Esè 1: mp3 128K
  const res1 = await runCmdCapture(
    "yt-dlp",
    [...common, "-f", "bestaudio/best", "-x", "--audio-format", "mp3", "--audio-quality", "128K", "--", targetUrl],
    attemptTimeout(),
  );
  let audio = findDownloadedAudio(os.tmpdir(), tmpPrefix);
  if (audio) return audio;
  console.log("PLAY ERROR:", res1.stderr || `yt-dlp attempt 1 exit ${res1.code}`);

  // Esè 2: bestaudio[ext=m4a]/bestaudio/best (san ffmpeg)
  cleanupPrefix(os.tmpdir(), tmpPrefix);
  const res2 = await runCmdCapture(
    "yt-dlp",
    [...common, "-f", "bestaudio[ext=m4a]/bestaudio/best", "--", targetUrl],
    attemptTimeout(),
  );
  audio = findDownloadedAudio(os.tmpdir(), tmpPrefix);
  if (audio) return audio;
  console.log("PLAY ERROR:", res2.stderr || `yt-dlp attempt 2 exit ${res2.code}`);

  // Esè 3: bestaudio[ext=webm]/bestaudio/best
  cleanupPrefix(os.tmpdir(), tmpPrefix);
  const res3 = await runCmdCapture(
    "yt-dlp",
    [...common, "-f", "bestaudio[ext=webm]/bestaudio/best", "--", targetUrl],
    Math.max(15000, totalTimeoutMs - (Date.now() - startedAt)),
  );
  audio = findDownloadedAudio(os.tmpdir(), tmpPrefix);
  if (audio) return audio;
  console.log("PLAY ERROR:", res3.stderr || `yt-dlp attempt 3 exit ${res3.code}`);

  return null;
}

async function handlePlay({ sock, from, m, cmd, text, reply, rechercheCard, downloadCard, progressBar }) {
  if (!text) return reply(`Utilise : .${cmd} [titre]`);

  const tmpPrefix = `dl_darklord_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  let fakeTimer = null;
  let progMsg = null;

  try {
    await sock.sendMessage(from, { text: rechercheCard(text) }, { quoted: m });

    const info = await searchTrack(text);
    if (!info || !info.url) {
      console.log("PLAY ERROR:", `No yt-search result URL found for "${text}"`);
      return reply("Musique introuvable, réessaie");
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
    let audio = await downloadWithYtDlp(info.url, tmpPrefix, DOWNLOAD_TIMEOUT_MS);

    if (audio && audio.oversized) {
      const remainingMs = Math.max(20000, DOWNLOAD_TIMEOUT_MS - (Date.now() - startedAt));
      const compressed = await compressToMp3128k(audio, tmpPrefix, remainingMs);
      if (compressed) {
        audio = compressed;
      } else {
        console.log("PLAY ERROR:", `Oversized audio (${audio.size} bytes) failed 128K MP3 conversion`);
        audio = null;
      }
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(1000);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!audio) {
      console.log("PLAY ERROR:", `All yt-dlp attempts returned empty for "${titre}" (${info.url})`);
      return reply("Musique introuvable, réessaie");
    }

    const sendFileName = buildAudioFileName(titre, artiste, audio.ext);
    const audioBuffer = fs.readFileSync(audio.full);
    await sock.sendMessage(
      from,
      {
        audio: audioBuffer,
        mimetype: mimeForFile(sendFileName),
        fileName: sendFileName,
      },
      { quoted: m },
    );
  } catch (err) {
    console.log("PLAY ERROR:", err);
    if (progMsg && progMsg.key) {
      try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
    }
    return reply("Musique introuvable, réessaie");
  } finally {
    if (fakeTimer) clearInterval(fakeTimer);
    cleanupPrefix(os.tmpdir(), tmpPrefix);
  }
}

module.exports = {
  handlePlay,
  searchTrack,
  downloadWithYtDlp,
  findDownloadedAudio,
  compressToMp3128k,
  buildAudioFileName,
};
