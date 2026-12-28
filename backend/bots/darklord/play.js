const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const axios = require("axios");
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
    console.log("PLAY ERROR:", "[cleanup]", err);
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
    console.log("PLAY ERROR:", "[findAudio]", err);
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
  if (!safeAuthor) return `${safeTitle}${safeExt}`;
  // Avoid duplicating artist when title already contains it (e.g. "Alan Walker - Faded")
  if (safeTitle.toLowerCase().includes(safeAuthor.toLowerCase())) {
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
    console.log("PLAY ERROR:", "[ffmpeg]", ffRes.stderr || `ffmpeg compress exit ${ffRes.code}`);
    return null;
  }
  const stat = fs.statSync(outFull);
  if (!stat.isFile() || stat.size < MIN_AUDIO_BYTES) {
    console.log("PLAY ERROR:", "[ffmpeg]", `Compressed audio too small (${stat.size} bytes)`);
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

// Primary search: yt-search
// Authorized fallback 1: Official YouTube Data API v3 (if YOUTUBE_API_KEY env var is set)
// Authorized fallback 2: yt-dlp official metadata JSON lookup
async function searchTrack(query) {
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
    console.log("PLAY ERROR:", "[search]", `yt-search returned no URL for "${query}"`);
  } catch (err) {
    console.log("PLAY ERROR:", "[search]", err);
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
      console.log("PLAY ERROR:", "[search]", `YouTube Data API returned no video for "${query}"`);
    } catch (err) {
      console.log("PLAY ERROR:", "[search]", err);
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
    console.log("PLAY ERROR:", "[search]", metaRes.stderr || `yt-dlp metadata search exit ${metaRes.code}`);
  } catch (err) {
    console.log("PLAY ERROR:", "[search]", err);
  }

  return null;
}

async function downloadWithYtDlp(targetUrl, tmpPrefix, totalTimeoutMs = DOWNLOAD_TIMEOUT_MS) {
  const outTmpl = path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`);
  const common = [
    "--no-playlist",
    "--no-warnings",
    "--newline",
    "-o", outTmpl,
  ];
  const startedAt = Date.now();
  const attempt1Timeout = Math.max(15000, Math.min(45000, totalTimeoutMs));

  // Attempt 1: bestaudio[ext=m4a]/bestaudio/best directly (no forced ffmpeg mp3 conversion)
  const rawRes = await runCmdCapture(
    "yt-dlp",
    [...common, "-f", "bestaudio[ext=m4a]/bestaudio/best", "--", targetUrl],
    attempt1Timeout,
  );
  let audio = findDownloadedAudio(os.tmpdir(), tmpPrefix);
  if (audio) return audio;
  console.log("PLAY ERROR:", "[yt-dlp-1]", rawRes.stderr || `yt-dlp raw exit ${rawRes.code}`);

  // Attempt 2: extract 128K MP3 via ffmpeg
  cleanupPrefix(os.tmpdir(), tmpPrefix);
  const remaining = Math.max(15000, totalTimeoutMs - (Date.now() - startedAt));
  const mp3Res = await runCmdCapture(
    "yt-dlp",
    [...common, "-f", "bestaudio/best", "-x", "--audio-format", "mp3", "--audio-quality", "128K", "--", targetUrl],
    remaining,
  );
  audio = findDownloadedAudio(os.tmpdir(), tmpPrefix);
  if (audio) return audio;
  console.log("PLAY ERROR:", "[yt-dlp-2]", mp3Res.stderr || `yt-dlp mp3 exit ${mp3Res.code}`);
  return null;
}

// Authorized external audio API fallback (AUDIO_API_URL / AUDIO_API_KEY)
// If AUDIO_API_URL is not configured, tries a 3rd fallback using YouTube Data API (if YOUTUBE_API_KEY is set)
// and yt-dlp with format "bestaudio[ext=webm]/bestaudio/best" + alternate User-Agent.
async function downloadWithAuthorizedApiFallback(info, tmpPrefix, remainingMs) {
  const apiUrl = process.env.AUDIO_API_URL;
  if (!info || !info.url) {
    console.log("PLAY ERROR:", "[fallback]", "Missing track info/URL for fallback");
    return null;
  }

  if (apiUrl) {
    try {
      const headers = { Accept: "application/json, audio/*", "Content-Type": "application/json" };
      if (process.env.AUDIO_API_KEY) {
        headers.Authorization = `Bearer ${process.env.AUDIO_API_KEY}`;
      }

      const reqTimeout = Math.max(10000, Math.min(35000, remainingMs));
      const useGet = String(process.env.AUDIO_API_METHOD || "POST").toUpperCase() === "GET";
      const apiRes = useGet
        ? await axios.get(apiUrl, {
          params: { url: info.url, title: info.title, author: info.author, format: "mp3" },
          timeout: reqTimeout,
          headers,
        })
        : await axios.post(
          apiUrl,
          { url: info.url, title: info.title, author: info.author, format: "mp3", bitrate: 128 },
          { timeout: reqTimeout, headers },
        );

      const data = apiRes.data || {};
      const mediaUrl = data.url || data.downloadUrl || data.link || data.audio || data.data?.url || "";
      if (!mediaUrl) {
        console.log("PLAY ERROR:", "[fallback]", "Authorized AUDIO_API_URL returned no media URL");
      } else {
        const mediaRes = await axios.get(mediaUrl, {
          responseType: "arraybuffer",
          timeout: Math.max(10000, Math.min(45000, remainingMs)),
        });
        const buf = Buffer.from(mediaRes.data || []);
        if (buf.length < MIN_AUDIO_BYTES) {
          console.log("PLAY ERROR:", "[fallback]", `Authorized API audio too small (${buf.length} bytes)`);
        } else {
          const ct = String(mediaRes.headers?.["content-type"] || "").toLowerCase();
          const ext = ct.includes("mp4") || ct.includes("m4a") ? ".m4a" : ct.includes("webm") ? ".webm" : ct.includes("opus") ? ".opus" : ".mp3";
          const file = `${tmpPrefix}${ext}`;
          const full = path.join(os.tmpdir(), file);
          fs.writeFileSync(full, buf);
          return {
            file,
            full,
            size: buf.length,
            ext,
            oversized: buf.length > MAX_AUDIO_BYTES,
          };
        }
      }
    } catch (err) {
      console.log("PLAY ERROR:", "[fallback]", err);
    }
  } else {
    console.log("PLAY ERROR:", "[fallback]", "AUDIO_API_URL not configured — trying 3rd fallback");
  }

  // 3rd fallback (works without AUDIO_API_URL):
  // Re-resolve via official YouTube Data API v3 if YOUTUBE_API_KEY exists,
  // then run yt-dlp with bestaudio[ext=webm]/bestaudio/best and an alternate User-Agent.
  let targetUrl = info.url;
  const ytApiKey = process.env.YOUTUBE_API_KEY;
  if (ytApiKey && info.title) {
    try {
      const apiRes = await axios.get("https://www.googleapis.com/youtube/v3/search", {
        params: {
          part: "snippet",
          type: "video",
          maxResults: 1,
          q: `${info.title} ${info.author || ""}`.trim(),
          key: ytApiKey,
        },
        timeout: 15000,
      });
      const item = apiRes.data && Array.isArray(apiRes.data.items) ? apiRes.data.items[0] : null;
      const videoId = item && item.id ? item.id.videoId : "";
      if (videoId) {
        targetUrl = `https://www.youtube.com/watch?v=${videoId}`;
      } else {
        console.log("PLAY ERROR:", "[fallback]", `YouTube Data API returned no video for "${info.title}"`);
      }
    } catch (err) {
      console.log("PLAY ERROR:", "[fallback]", err);
    }
  }

  cleanupPrefix(os.tmpdir(), tmpPrefix);
  const outTmpl = path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`);
  const altUserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
  const webmRes = await runCmdCapture(
    "yt-dlp",
    [
      "--no-playlist",
      "--no-warnings",
      "--newline",
      "--user-agent", altUserAgent,
      "-f", "bestaudio[ext=webm]/bestaudio/best",
      "-o", outTmpl,
      "--", targetUrl,
    ],
    Math.max(15000, remainingMs),
  );
  const audio = findDownloadedAudio(os.tmpdir(), tmpPrefix);
  if (audio) return audio;
  console.log("PLAY ERROR:", "[fallback]", webmRes.stderr || `yt-dlp webm fallback exit ${webmRes.code}`);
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
      console.log("PLAY ERROR:", "[search]", `No authorized search result URL found for "${text}"`);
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

    // If yt-dlp fails twice, call authorized fallback API immediately
    if (!audio) {
      const remainingMs = Math.max(20000, DOWNLOAD_TIMEOUT_MS - (Date.now() - startedAt));
      audio = await downloadWithAuthorizedApiFallback(info, tmpPrefix, remainingMs);
    }

    // If downloaded file exceeds 50 MB, convert it to 128K MP3 instead of rejecting it
    if (audio && audio.oversized) {
      const remainingMs = Math.max(20000, DOWNLOAD_TIMEOUT_MS - (Date.now() - startedAt));
      const compressed = await compressToMp3128k(audio, tmpPrefix, remainingMs);
      if (compressed) {
        audio = compressed;
      } else {
        console.log("PLAY ERROR:", "[ffmpeg]", `Oversized audio (${audio.size} bytes) failed 128K MP3 conversion`);
        audio = null;
      }
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(1000);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!audio) {
      console.log("PLAY ERROR:", "[download]", `All download methods returned empty for "${titre}" (${info.url})`);
      return reply("Musique introuvable, réessaie");
    }

    const sendFileName = buildAudioFileName(titre, artiste, audio.ext);
    try {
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
    } catch (sendErr) {
      console.log("PLAY ERROR:", "[send]", sendErr);
      return reply("Musique introuvable, réessaie");
    }
  } catch (err) {
    console.log("PLAY ERROR:", "[handler]", err);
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
  downloadWithAuthorizedApiFallback,
  findDownloadedAudio,
  compressToMp3128k,
  buildAudioFileName,
};
