const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const yts = require("yt-search");

const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";
const BLUE = "\x1b[34m";
const RESET = "\x1b[0m";

const MAX_RETRIES = 2;
const VIDEO_MAX_RETRIES = 3;
const VIDEO_TIMEOUT_MS = 120000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function uniqueBaseName(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
}

function makeCacheBase(title, url) {
  const slug = String(title || "audio")
    .toLowerCase()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60) || "audio";
  const hash = crypto.createHash("sha1").update(String(url || title)).digest("hex").slice(0, 8);
  return `${slug}_${hash}`;
}

function findCachedAudio(cacheDir, cacheBase) {
  for (const [ext, mimetype] of [[".mp3", "audio/mpeg"], [".m4a", "audio/mp4"]]) {
    const full = path.join(cacheDir, `${cacheBase}${ext}`);
    try {
      if (fs.existsSync(full) && fs.statSync(full).size > 0) {
        return { file: full, ext, mimetype };
      }
    } catch (_) {}
  }
  return null;
}

function findCachedVideo(cacheDir, cacheBase) {
  for (const ext of [".mp4", ".webm", ".mkv"]) {
    const full = path.join(cacheDir, `${cacheBase}${ext}`);
    try {
      if (fs.existsSync(full) && fs.statSync(full).size > 0) {
        return { file: full, ext, mimetype: "video/mp4" };
      }
    } catch (_) {}
  }
  return null;
}

function saveToCacheAtomic(srcFile, cacheDir, cacheBase, ext) {
  try {
    if (!fs.existsSync(cacheDir)) {
      fs.mkdirSync(cacheDir, { recursive: true });
    }
    const target = path.join(cacheDir, `${cacheBase}${ext}`);
    const tmpTarget = path.join(cacheDir, `.${cacheBase}_${process.pid}_${crypto.randomBytes(4).toString("hex")}.tmp`);
    fs.copyFileSync(srcFile, tmpTarget);
    fs.renameSync(tmpTarget, target);
  } catch (err) {
    console.log("PLAY CACHE ERROR:", err?.message || err);
  }
}

function runYtDlpWithProgress(args, label, timeoutMs = 0) {
  return new Promise((resolve, reject) => {
    const proc = spawn("yt-dlp", args);
    let stderrText = "";
    let lastPercent = "";
    let settled = false;

    const timer = timeoutMs > 0
      ? setTimeout(() => {
          if (settled) return;
          settled = true;
          try { proc.kill("SIGKILL"); } catch (_) {}
          reject(new Error(`yt-dlp timeout (${Math.round(timeoutMs / 1000)}s)`));
        }, timeoutMs)
      : null;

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
      if (timer) clearTimeout(timer);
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
      if (timer) clearTimeout(timer);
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

function cleanupBaseFiles(dir, baseName) {
  try {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir)) {
      if (entry.startsWith(baseName)) {
        removeIfExists(path.join(dir, entry));
      }
    }
  } catch (_) {}
}

async function runWithRetry(taskFn, label, tmpDir, baseName, retries = MAX_RETRIES) {
  let lastErr;
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      return await taskFn(attempt);
    } catch (err) {
      lastErr = err;
      console.log(`${YELLOW}[DRLNX PLAY - ${label}]${RESET} Eseye ${attempt}/${retries + 1} echwe: ${err?.message || err}`);
      if (attempt <= retries) {
        cleanupBaseFiles(tmpDir, baseName);
        await sleep(500);
      }
    }
  }
  throw lastErr;
}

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

async function handlePlay({ sock, from, m, cmd, text, reply, rechercheCard, downloadCard, progressBar }) {
  if (!text) return reply(`Utilise : .${cmd} [titre]`);

  const tmpDir = path.join(__dirname, "temp");
  const cacheDir = path.join(tmpDir, "cache");
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
  if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

  const baseName = uniqueBaseName("song");
  const mp3Path = path.join(tmpDir, `${baseName}.mp3`);
  const m4aPath = path.join(tmpDir, `${baseName}.m4a`);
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
    const cacheBase = makeCacheBase(titre, info.url);

    // CACHE HIT: instant send without re-downloading
    const cached = findCachedAudio(cacheDir, cacheBase);
    if (cached) {
      console.log(`${GREEN}[DRLNX PLAY - CACHE]${RESET} Voye dirèkteman: ${path.basename(cached.file)}`);
      const cachedBuffer = fs.readFileSync(cached.file);
      await sock.sendMessage(
        from,
        {
          audio: cachedBuffer,
          mimetype: cached.mimetype,
          ptt: false,
        },
        { quoted: m }
      );
      return;
    }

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
    let finalExt = ".mp3";
    let mimetype = "audio/mpeg";

    try {
      await runWithRetry(
        async () => {
          await runYtDlpWithProgress(
            [
              "--newline",
              "-x",
              "--audio-format",
              "mp3",
              "--no-playlist",
              "-o",
              path.join(tmpDir, `${baseName}.%(ext)s`),
              info.url,
            ],
            "MP3"
          );
          if (!fs.existsSync(mp3Path)) {
            throw new Error("Fichye MP3 a pa jwenn.");
          }
        },
        "MP3",
        tmpDir,
        baseName,
        MAX_RETRIES
      );

      finalFile = mp3Path;
      finalExt = ".mp3";
      mimetype = "audio/mpeg";
    } catch (err1) {
      console.log("PLAY ERROR:", err1?.message || err1);
      cleanupBaseFiles(tmpDir, baseName);

      await runWithRetry(
        async () => {
          await runYtDlpWithProgress(
            [
              "--newline",
              "-f",
              "bestaudio[ext=m4a]/bestaudio",
              "--extract-audio",
              "--audio-format",
              "m4a",
              "--no-playlist",
              "-o",
              path.join(tmpDir, `${baseName}.%(ext)s`),
              info.url,
            ],
            "M4A"
          );
          if (!fs.existsSync(m4aPath)) {
            throw new Error("Fichye M4A a pa jwenn.");
          }
        },
        "M4A",
        tmpDir,
        baseName,
        MAX_RETRIES
      );

      finalFile = m4aPath;
      finalExt = ".m4a";
      mimetype = "audio/mp4";
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(1000);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!finalFile || !fs.existsSync(finalFile)) {
      throw new Error("Fichye audio a pa jwenn apre telechajman.");
    }

    saveToCacheAtomic(finalFile, cacheDir, cacheBase, finalExt);

    console.log(`${BLUE}[DRLNX PLAY]${RESET} Ap voye audio sou WhatsApp...`);
    const audioBuffer = fs.readFileSync(finalFile);

    await sock.sendMessage(
      from,
      {
        audio: audioBuffer,
        mimetype,
        ptt: false,
      },
      { quoted: m }
    );

    console.log(`${GREEN}[DRLNX PLAY]${RESET} Audio voye sou WhatsApp!`);
  } catch (err) {
    console.log(`${YELLOW}[DRLNX PLAY] Erè:${RESET} ${err.message}`);
    console.log("PLAY ERROR:", err);
    if (progMsg && progMsg.key) {
      try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
    }
    return reply("Musique introuvable, réessaie");
  } finally {
    if (fakeTimer) clearInterval(fakeTimer);
    removeIfExists(mp3Path);
    removeIfExists(m4aPath);
    cleanupBaseFiles(tmpDir, baseName);
  }
}

async function handleVideo({ sock, from, m, cmd, text, reply, replyCard, rechercheCard, downloadCard, progressBar, lang = "ht", searchFn = searchTrack }) {
  const { t } = require("./lang");
  const notFoundMsg = t(lang, "videoNotFound") || "Video not found";
  if (!text) return reply(t(lang, "usage", `.${cmd} [title or url]`));

  const tmpDir = path.join(__dirname, "temp");
  const cacheDir = path.join(tmpDir, "cache");
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
  if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

  const baseName = uniqueBaseName("video");
  const mp4Path = path.join(tmpDir, `${baseName}.mp4`);
  const fallbackPath = path.join(tmpDir, `${baseName}.mkv`);
  let fakeTimer = null;
  let progMsg = null;

  try {
    await sock.sendMessage(from, { text: rechercheCard(text) }, { quoted: m });

    const info = await searchFn(text);
    if (!info || !info.url) {
      console.log("VIDEO ERROR:", `No search result URL found for "${text}"`);
      return reply(notFoundMsg);
    }

    const titre = String(info.title || text).trim().split("\n")[0];
    const cacheBase = `vid_${makeCacheBase(titre, info.url)}`;

    // CACHE HIT: instant send without re-downloading
    const cached = findCachedVideo(cacheDir, cacheBase);
    if (cached) {
      console.log(`${GREEN}[DRLNX PLAY - VIDEO CACHE]${RESET} Voye dirèkteman: ${path.basename(cached.file)}`);
      const cachedBuffer = fs.readFileSync(cached.file);
      if (cmd === "videodoc") {
        await sock.sendMessage(
          from,
          {
            document: cachedBuffer,
            fileName: `${titre.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").slice(0, 80) || "video"}.mp4`,
            mimetype: "video/mp4",
          },
          { quoted: m }
        );
      } else {
        await sock.sendMessage(
          from,
          {
            video: cachedBuffer,
            mimetype: "video/mp4",
            caption: replyCard(titre),
          },
          { quoted: m }
        );
      }
      return;
    }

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
    let finalExt = ".mp4";

    // Start directly with 480p / 360p (no 720p), 120s timeout, 3 silent retries
    try {
      await runWithRetry(
        async () => {
          await runYtDlpWithProgress(
            [
              "--newline",
              "-f",
              "bestvideo[ext=mp4][height<=480]+bestaudio[ext=m4a]/best[ext=mp4][height<=480]/best[height<=480]/best[height<=360]/best",
              "--merge-output-format",
              "mp4",
              "--no-playlist",
              "-o",
              path.join(tmpDir, `${baseName}.%(ext)s`),
              info.url,
            ],
            "VIDEO",
            VIDEO_TIMEOUT_MS
          );
          if (fs.existsSync(mp4Path)) {
            finalFile = mp4Path;
            finalExt = ".mp4";
            return;
          }
          for (const ext of [".mp4", ".webm", ".mkv"]) {
            const candidate = path.join(tmpDir, `${baseName}${ext}`);
            if (fs.existsSync(candidate)) {
              finalFile = candidate;
              finalExt = ext;
              return;
            }
          }
          throw new Error("Fichye 480p/360p a pa jwenn.");
        },
        "VIDEO",
        tmpDir,
        baseName,
        VIDEO_MAX_RETRIES
      );
    } catch (err1) {
      console.log("VIDEO ERROR:", err1?.message || err1);
      cleanupBaseFiles(tmpDir, baseName);

      // Fallback VIDEO-2 only if 480p/360p failed, 120s timeout, 3 silent retries
      await runWithRetry(
        async () => {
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
            "VIDEO-2",
            VIDEO_TIMEOUT_MS
          );
          let found = null;
          let foundExt = ".mp4";
          for (const ext of [".mp4", ".webm", ".mkv"]) {
            const candidate = path.join(tmpDir, `${baseName}${ext}`);
            if (fs.existsSync(candidate)) {
              found = candidate;
              foundExt = ext;
              break;
            }
          }
          if (!found) {
            throw new Error("Fichye videyo a pa jwenn.");
          }
          finalFile = found;
          finalExt = foundExt;
        },
        "VIDEO-2",
        tmpDir,
        baseName,
        VIDEO_MAX_RETRIES
      );
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(800);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!finalFile || !fs.existsSync(finalFile)) {
      throw new Error("Fichye videyo a pa jwenn apre telechajman.");
    }

    saveToCacheAtomic(finalFile, cacheDir, cacheBase, finalExt);

    console.log(`${BLUE}[DRLNX PLAY]${RESET} Ap voye videyo sou WhatsApp...`);
    const videoBuffer = fs.readFileSync(finalFile);

    if (cmd === "videodoc") {
      await sock.sendMessage(
        from,
        {
          document: videoBuffer,
          fileName: `${titre.replace(/[<>:"/\\|?*\x00-\x1f]/g, "").slice(0, 80) || "video"}.mp4`,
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
    cleanupBaseFiles(tmpDir, baseName);
  }
}

module.exports = {
  handlePlay,
  handleVideo,
  runYtDlpWithProgress,
  removeIfExists,
  searchTrack,
};
