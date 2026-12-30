const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const yts = require("yt-search");

const YELLOW = "\x1b[33m";
const GREEN = "\x1b[32m";
const BLUE = "\x1b[34m";
const RESET = "\x1b[0m";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runYtDlpWithProgress(args, label) {
  return new Promise((resolve, reject) => {
    const proc = spawn("yt-dlp", args);
    let stderrText = "";
    let lastPercent = "";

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
  if (!fs.existsSync(tmpDir)) {
    fs.mkdirSync(tmpDir, { recursive: true });
  }

  const baseName = `song_${Date.now()}`;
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
    let mimetype = "audio/mpeg";

    try {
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

      if (fs.existsSync(mp3Path)) {
        finalFile = mp3Path;
        mimetype = "audio/mpeg";
      }
    } catch (err1) {
      console.log("PLAY ERROR:", err1?.message || err1);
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

      if (fs.existsSync(m4aPath)) {
        finalFile = m4aPath;
        mimetype = "audio/mp4";
      }
    }

    clearInterval(fakeTimer);
    fakeTimer = null;
    await updateProgress(100);
    await sleep(1000);
    try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}

    if (!finalFile) {
      throw new Error("Fichye audio a pa jwenn apre telechajman.");
    }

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
  }
}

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

    const info = await searchTrack(text);
    if (!info || !info.url) {
      console.log("VIDEO ERROR:", `No search result URL found for "${text}"`);
      return reply(notFoundMsg);
    }

    const titre = String(info.title || text).trim().split("\n")[0];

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
  }
}

module.exports = {
  handlePlay,
  handleVideo,
  runYtDlpWithProgress,
  removeIfExists,
  searchTrack,
};
