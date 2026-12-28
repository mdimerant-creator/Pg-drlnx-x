const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const axios = require("axios");
const { handlePlay } = require("./play");
const {
  findMediaInMessage,
  downloadMediaBuffer,
  toProfileJpeg,
  imageToSticker,
  textToSticker,
  stickerToPng,
  getImageInfo,
  applyImageEffect,
  processAudioWithFfmpeg,
  processVideoWithFfmpeg,
} = require("./media");
const { jidDigits } = require("./handlers_group");
const { t } = require("./i18n");

const DL_YTDLP = [
  "tiktok", "tiktokmp3", "ig", "fb", "fbreel", "twitter", "threads",
  "pinterest", "reddit", "soundcloud", "vimeo", "dailymotion",
];
const DL_LIST = [
  "play", "song", "video", "ytmp3", "ytmp4", "ytshort", "ytplaylist",
  "audiodoc", "videodoc", ...DL_YTDLP, "playstore", "dlurl",
];
const MEDIA_IMAGE_FX = [
  "blur", "grayscale", "invert", "sepia", "rotate", "flip",
  "circle", "crop", "resize", "compress", "enhance", "upscale",
];
const MEDIA_AUDIO_FX = [
  "toaudio", "tomp3", "toptt", "bass", "nightcore", "slow", "fast",
  "reverse", "robot", "deep", "chipmunk", "volume", "trim",
];
const MEDIA_VIDEO_FX = ["togif", "mutevideo", "speedvideo", "reversevideo", "compressvideo"];
const MEDIA_LIST = ["sticker", "wm", "take", "toimg", "toonce", "stickerinfo", "ttp", ...MEDIA_IMAGE_FX, ...MEDIA_AUDIO_FX, ...MEDIA_VIDEO_FX];

const OWNER_LIST = [
  "setbotname", "setbotbio", "setpp", "delpp", "mode", "sudo", "delsudo", "listsudo",
  "block", "unblock", "blocklist", "broadcast", "bcgc", "setprefix", "resetprefix",
  "banuser", "unbanuser", "listbanned", "banchat", "unbanchat", "addprem", "delprem",
  "listprem", "autoread", "autotyping", "autorecord", "alwaysonline", "autoviewstatus",
  "autoreactstatus", "anticall", "setanticall", "clearcache", "backup", "resetdb",
  "maintenance", "logs", "ping", "status", "owner",
];

const FUN_LIST = [
  "ship", "couple", "topmembre", "compatibility", "crush", "luckmeter",
  "iqtest", "roast", "compliment", "rate", "randommember", "who", "hug", "slap", "fortune",
];

const ROASTS = [
  "Wi-Fi ou a gen plis pasyans pase ou 😂",
  "Si parès te yon spò, ou t ap gen meday lò 🥇",
  "Ou tèlman dousman menm lè w ap dòmi ou an reta 😴",
];
const COMPLIMENTS = [
  "Ou gen yon bèl enèji 🌟",
  "Ou pi entèlijan pase w panse 💡",
  "Prensans ou fè gwoup la pi bon ✨",
];
const FORTUNES = [
  "Yon bèl sipriz ap tann ou semèn sa a 🍀",
  "Rete konsantre — siksè a pre 🎯",
  "Yon bon nouvèl ap rive byento 📩",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function runCmdCapture(bin, args, timeoutMs = 90000) {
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
  let count = 0;
  try {
    fs.readdirSync(dir)
      .filter((x) => x.startsWith(prefix))
      .forEach((x) => {
        try { fs.unlinkSync(path.join(dir, x)); count++; } catch {}
      });
  } catch {}
  return count;
}

function formatUptime(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${h}h ${m}m ${s}s`;
}

async function handleDownloadCommand(ctx) {
  const { sock, from, m, cmd, text, reply, rechercheCard, downloadCard, progressBar, replyCard } = ctx;
  try {
    if (cmd === "play" || cmd === "song" || cmd === "audiodoc" || cmd === "lyricsplay") {
      return handlePlay({ sock, from, m, cmd, text, reply, rechercheCard, downloadCard, progressBar });
    }
    if (cmd === "playstore") {
      if (!text) return reply("Usage: .playstore [app name]");
      return reply(`Play Store:\nhttps://play.google.com/store/search?q=${encodeURIComponent(text)}&c=apps`);
    }
    if (cmd === "ytplaylist") {
      if (!text) return reply("Usage: .ytplaylist [url]");
      await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
      const res = await runCmdCapture("yt-dlp", ["--flat-playlist", "-J", "--", text]);
      const j = JSON.parse(res.stdout || "{}");
      const entries = j.entries?.slice(0, 20).map((v, i) => `${i + 1}. ${v.title}`).join("\n");
      return reply(entries || "Playlist empty");
    }
    if (cmd === "video" || cmd === "ytmp4" || cmd === "videodoc" || cmd === "ytshort") {
      if (!text) return reply(`Usage: .${cmd} [title or url]`);
      await sock.sendMessage(from, { text: rechercheCard(text) }, { quoted: m });
      const q = /^https?:\/\//i.test(text) ? text : `ytsearch1:${text}`;
      const titleRes = await runCmdCapture("yt-dlp", ["--no-playlist", "--get-title", "--", q], 30000);
      const titre = (titleRes.stdout || text).trim().split("\n")[0];
      await sock.sendMessage(from, { text: downloadCard(titre) }, { quoted: m });
      await sleep(1000);
      const progMsg = await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
      const tmpPrefix = `vid_darklord_${Date.now()}`;
      const outPath = path.join(os.tmpdir(), `${tmpPrefix}.mp4`);
      await runCmdCapture(
        "yt-dlp",
        ["-f", "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720]/best", "--merge-output-format", "mp4", "--no-playlist", "--no-warnings", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", q],
        180000,
      );
      try { await sock.sendMessage(from, { text: progressBar(100), edit: progMsg.key }); } catch {}
      await sleep(500);
      try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
      if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 100000) {
        cleanupPrefix(os.tmpdir(), tmpPrefix);
        return reply("Video not found");
      }
      const mb = fs.statSync(outPath).size / 1024 / 1024;
      if (mb > 100) {
        cleanupPrefix(os.tmpdir(), tmpPrefix);
        return reply(`Video too large (${mb.toFixed(1)} MB)`);
      }
      if (cmd === "videodoc") {
        await sock.sendMessage(from, { document: fs.readFileSync(outPath), fileName: `${titre.slice(0, 60)}.mp4`, mimetype: "video/mp4" }, { quoted: m });
      } else {
        await sock.sendMessage(from, { video: fs.readFileSync(outPath), mimetype: "video/mp4", caption: replyCard(titre) }, { quoted: m });
      }
      cleanupPrefix(os.tmpdir(), tmpPrefix);
      return;
    }
    if (cmd === "ytmp3") {
      if (!text) return reply("Usage: .ytmp3 [url]");
      await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
      const tmpPrefix = `ytmp3_darklord_${Date.now()}`;
      await runCmdCapture("yt-dlp", ["-x", "--audio-format", "mp3", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", text], 120000);
      const files = fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith(tmpPrefix) && /\.(mp3|m4a|opus|webm)$/i.test(x));
      if (!files.length) return reply("Download failed");
      await sock.sendMessage(from, { audio: fs.readFileSync(path.join(os.tmpdir(), files[0])), mimetype: "audio/mpeg" }, { quoted: m });
      cleanupPrefix(os.tmpdir(), tmpPrefix);
      return;
    }
    if (cmd === "dlurl") {
      if (!text || !/^https?:\/\//i.test(text)) return reply("Usage: .dlurl [https://...]");
      await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
      const r = await axios.get(text, { responseType: "arraybuffer", timeout: 30000, maxContentLength: 50 * 1024 * 1024 });
      const ct = String(r.headers["content-type"] || "application/octet-stream").split(";")[0];
      const fname = path.basename(new URL(text).pathname) || "file";
      await sock.sendMessage(from, { document: Buffer.from(r.data), fileName: fname, mimetype: ct }, { quoted: m });
      return;
    }
    if (DL_YTDLP.includes(cmd)) {
      if (!text) return reply(`Usage: .${cmd} [url]`);
      await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
      const tmpPrefix = `soc_darklord_${Date.now()}`;
      const audioOnly = cmd === "tiktokmp3" || cmd === "soundcloud";
      const dlArgs = audioOnly
        ? ["-x", "--audio-format", "mp3", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", text]
        : ["-f", "best[ext=mp4]/best", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", text];
      await runCmdCapture("yt-dlp", dlArgs, 120000);
      const files = fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith(tmpPrefix) && !/\.(part|ytdl|json)$/i.test(x));
      if (!files.length) return reply("Invalid link or private account");
      const full = path.join(os.tmpdir(), files[0]);
      const buf = fs.readFileSync(full);
      if (audioOnly || /\.(mp3|m4a|opus)$/i.test(files[0])) {
        await sock.sendMessage(from, { audio: buf, mimetype: "audio/mpeg" }, { quoted: m });
      } else if (/\.(mp4|webm|mov)$/i.test(files[0])) {
        await sock.sendMessage(from, { video: buf, caption: replyCard("Downloaded by DARKLORD") }, { quoted: m });
      } else {
        await sock.sendMessage(from, { image: buf, caption: replyCard("Downloaded by DARKLORD") }, { quoted: m });
      }
      cleanupPrefix(os.tmpdir(), tmpPrefix);
      return;
    }
  } catch (err) {
    console.log("CMD ERROR:", err);
    return reply(t(ctx.lang, "cmdFailed", err?.message || "Download failed"));
  }
}

async function handleMediaCommand(ctx) {
  const { sock, from, m, cmd, text, reply, lang } = ctx;
  try {
    if (cmd === "ttp") {
      if (!text) return reply("Usage: .ttp [text]");
      const webp = await textToSticker(text);
      return sock.sendMessage(from, { sticker: webp }, { quoted: m });
    }
    if (cmd === "sticker" || cmd === "wm" || cmd === "take") {
      const media = findMediaInMessage(m, ["image", "video", "sticker"]);
      if (!media) return reply(t(lang, "needMedia", "image / video"));
      const buf = await downloadMediaBuffer(media);
      const webp = await imageToSticker(buf, media.type === "video");
      return sock.sendMessage(from, { sticker: webp }, { quoted: m });
    }
    if (cmd === "toimg") {
      const media = findMediaInMessage(m, ["sticker"]);
      if (!media) return reply(t(lang, "needMedia", "sticker"));
      const buf = await downloadMediaBuffer(media);
      const png = await stickerToPng(buf);
      return sock.sendMessage(from, { image: png }, { quoted: m });
    }
    if (cmd === "toonce") {
      const media = findMediaInMessage(m, ["image", "video"]);
      if (!media) return reply(t(lang, "needMedia", "image / video"));
      const buf = await downloadMediaBuffer(media);
      if (media.type === "video") {
        return sock.sendMessage(from, { video: buf, viewOnce: true }, { quoted: m });
      }
      return sock.sendMessage(from, { image: buf, viewOnce: true }, { quoted: m });
    }
    if (cmd === "stickerinfo") {
      const media = findMediaInMessage(m, ["sticker", "image"]);
      if (!media) return reply(t(lang, "needMedia", "sticker / image"));
      const buf = await downloadMediaBuffer(media);
      const info = await getImageInfo(buf);
      return reply(`Format: ${info.format}\nSize: ${info.width}x${info.height}\nFile: ${info.sizeKB} KB\nPages: ${info.pages}\nAlpha: ${info.hasAlpha ? "Yes" : "No"}`);
    }
    if (MEDIA_IMAGE_FX.includes(cmd)) {
      const media = findMediaInMessage(m, ["image", "sticker"]);
      if (!media) return reply(t(lang, "needMedia", "image"));
      const buf = await downloadMediaBuffer(media);
      const out = await applyImageEffect(buf, cmd, text);
      return sock.sendMessage(from, { image: out }, { quoted: m });
    }
    if (MEDIA_AUDIO_FX.includes(cmd)) {
      const media = findMediaInMessage(m, ["audio", "video"]);
      if (!media) return reply(t(lang, "needMedia", "audio / video"));
      const buf = await downloadMediaBuffer(media);
      const ext = media.type === "video" ? "mp4" : "ogg";
      const res = await processAudioWithFfmpeg(buf, cmd, text, ext);
      return sock.sendMessage(from, { audio: res.buffer, mimetype: res.mimetype, ptt: res.ptt }, { quoted: m });
    }
    if (MEDIA_VIDEO_FX.includes(cmd)) {
      const media = findMediaInMessage(m, ["video"]);
      if (!media) return reply(t(lang, "needMedia", "video"));
      const buf = await downloadMediaBuffer(media);
      const out = await processVideoWithFfmpeg(buf, cmd, text);
      return sock.sendMessage(from, { video: out, mimetype: "video/mp4", gifPlayback: cmd === "togif" }, { quoted: m });
    }
  } catch (err) {
    console.log("CMD ERROR:", err);
    return reply(t(lang, "cmdFailed", err?.message || "Media processing error"));
  }
}

async function handleOwnerCommand(ctx) {
  const { sock, from, sender, m, cmd, args, text, reply, store, isOwner, lang, cmdLogs, msgCache, config } = ctx;
  const openInfo = ["ping", "status", "owner"];
  if (!openInfo.includes(cmd) && !isOwner(sender) && !m.key.fromMe) {
    return reply(t(lang, "ownerOnly"));
  }
  const settings = store.getSettings();
  const target =
    m.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
    m.message?.extendedTextMessage?.contextInfo?.participant ||
    (args[0] && /\d{7,}/.test(args[0]) ? `${args[0].replace(/\D/g, "")}@s.whatsapp.net` : null);

  try {
    if (cmd === "ping") {
      const ms = Math.max(1, Date.now() - (Number(m.messageTimestamp || 0) * 1000 || Date.now()));
      return reply(t(lang, "pingReply", Math.min(ms, 9999), formatUptime(process.uptime())));
    }
    if (cmd === "status") {
      const mem = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
      return reply(`Bot: ${settings.botName}\nMode: ${settings.mode}\nPrefix: ${settings.prefix}\nLang: ${lang}\nAnticall: ${store.isAnticallEnabled() ? "ON" : "OFF"}\nUptime: ${formatUptime(process.uptime())}\nRAM: ${mem} MB`);
    }
    if (cmd === "owner") {
      return reply(`Owner: ${config.ownerName}\nWhatsApp: +${config.ownerNumber}`);
    }
    if (cmd === "setbotname") {
      if (!text) return reply("Usage: .setbotname [name]");
      store.updateSettings({ botName: text.slice(0, 40) });
      return reply(t(lang, "nameChanged", text.slice(0, 40)));
    }
    if (cmd === "setbotbio") {
      if (!text) return reply("Usage: .setbotbio [bio]");
      await sock.updateProfileStatus(text);
      return reply(t(lang, "bioChanged"));
    }
    if (cmd === "setpp") {
      const media = findMediaInMessage(m, ["image"]);
      if (!media) return reply(t(lang, "needMedia", "image"));
      const buf = await downloadMediaBuffer(media);
      const jpeg = await toProfileJpeg(buf);
      await sock.updateProfilePicture(sock.user.id, jpeg);
      return reply(t(lang, "ppChanged"));
    }
    if (cmd === "delpp") {
      await sock.removeProfilePicture(sock.user.id);
      return reply(t(lang, "ppDeleted"));
    }
    if (cmd === "mode") {
      const mode = (args[0] || "").toLowerCase();
      if (!["public", "self", "private"].includes(mode)) return reply("Usage: .mode public | self");
      store.updateSettings({ mode });
      return reply(t(lang, "modeChanged", mode));
    }
    if (cmd === "setprefix") {
      if (!text || text.length > 3) return reply("Usage: .setprefix [symbol]");
      store.updateSettings({ prefix: text });
      return reply(t(lang, "prefixChanged", text));
    }
    if (cmd === "resetprefix") {
      store.updateSettings({ prefix: config.prefix || "." });
      return reply(t(lang, "prefixChanged", config.prefix || "."));
    }
    if (cmd === "sudo") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      if (!settings.sudo.includes(num)) settings.sudo.push(num);
      store.saveSettings();
      return reply(`Sudo added: ${num} ✅`);
    }
    if (cmd === "delsudo") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      settings.sudo = settings.sudo.filter((x) => x !== num);
      store.saveSettings();
      return reply(`Sudo removed: ${num} ✅`);
    }
    if (cmd === "listsudo") return reply(settings.sudo.length ? settings.sudo.join("\n") : "Empty");
    if (cmd === "block") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.updateBlockStatus(target, "block");
      return reply(t(lang, "blocked", jidDigits(target)));
    }
    if (cmd === "unblock") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.updateBlockStatus(target, "unblock");
      return reply(t(lang, "unblocked", jidDigits(target)));
    }
    if (cmd === "blocklist") {
      const list = await sock.fetchBlocklist();
      return reply(list?.length ? list.map((j) => `• ${jidDigits(j)}`).join("\n") : "Empty");
    }
    if (cmd === "banuser") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      if (!settings.bannedUsers.includes(num)) settings.bannedUsers.push(num);
      store.saveSettings();
      return reply(`Banned user: ${num} ✅`);
    }
    if (cmd === "unbanuser") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      settings.bannedUsers = settings.bannedUsers.filter((x) => x !== num);
      store.saveSettings();
      return reply(`Unbanned user: ${num} ✅`);
    }
    if (cmd === "listbanned") return reply(settings.bannedUsers.length ? settings.bannedUsers.join("\n") : "Empty");
    if (cmd === "banchat") {
      if (!settings.bannedChats.includes(from)) settings.bannedChats.push(from);
      store.saveSettings();
      return reply("Chat muted for bot ✅");
    }
    if (cmd === "unbanchat") {
      settings.bannedChats = settings.bannedChats.filter((x) => x !== from);
      store.saveSettings();
      return reply("Chat unmuted for bot ✅");
    }
    if (cmd === "addprem") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      if (!settings.premium.includes(num)) settings.premium.push(num);
      store.saveSettings();
      return reply(`Premium added: ${num} ✅`);
    }
    if (cmd === "delprem") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      settings.premium = settings.premium.filter((x) => x !== num);
      store.saveSettings();
      return reply(`Premium removed: ${num} ✅`);
    }
    if (cmd === "listprem") return reply(settings.premium.length ? settings.premium.join("\n") : "Empty");
    if (cmd === "broadcast" || cmd === "bcgc") {
      if (!text) return reply(`Usage: .${cmd} [message]`);
      const groups = await sock.groupFetchAllParticipating();
      const jids = Object.keys(groups || {});
      let sent = 0;
      for (const gjid of jids) {
        try {
          await sock.sendMessage(gjid, { text: ctx.replyCard(text) });
          sent++;
        } catch (err) {
          console.log("CMD ERROR:", err);
        }
      }
      return reply(`Broadcast sent to ${sent}/${jids.length} groups ✅`);
    }
    if (cmd === "anticall" || cmd === "setanticall") {
      const a = (args[0] || "").toLowerCase();
      const next = a === "off" || a === "0" || a === "false" ? false : a === "on" || a === "1" || a === "true" ? true : !store.isAnticallEnabled();
      const enabled = store.setAnticall(next);
      return reply(enabled ? t(lang, "rejectOn") : t(lang, "rejectOff"));
    }
    const boolKeys = ["autoread", "autotyping", "autorecord", "alwaysonline", "autoviewstatus", "autoreactstatus", "maintenance"];
    if (boolKeys.includes(cmd)) {
      const a = (args[0] || "").toLowerCase();
      const next = a === "off" || a === "0" || a === "false" ? false : a === "on" || a === "1" || a === "true" ? true : !settings[cmd];
      store.updateSettings({ [cmd]: next });
      if (cmd === "alwaysonline") {
        await sock.sendPresenceUpdate(next ? "available" : "unavailable").catch(() => {});
      }
      return reply(t(lang, "toggleOk", cmd.toUpperCase(), next));
    }
    if (cmd === "clearcache") {
      const c1 = cleanupPrefix(os.tmpdir(), "darklord_");
      const c2 = cleanupPrefix(os.tmpdir(), "dl_darklord_");
      const c3 = cleanupPrefix(os.tmpdir(), "vid_darklord_");
      const c4 = cleanupPrefix(os.tmpdir(), "soc_darklord_");
      msgCache.clear();
      return reply(t(lang, "cacheCleared", c1 + c2 + c3 + c4));
    }
    if (cmd === "backup") {
      const payload = Buffer.from(JSON.stringify(store.getBackupObject(), null, 2), "utf8");
      return sock.sendMessage(from, { document: payload, fileName: "darklord-backup.json", mimetype: "application/json" }, { quoted: m });
    }
    if (cmd === "resetdb") {
      store.resetAll();
      return reply(t(lang, "dbReset"));
    }
    if (cmd === "logs") {
      return reply(cmdLogs.length ? cmdLogs.slice(-20).join("\n") : "No logs yet");
    }
  } catch (err) {
    console.log("CMD ERROR:", err);
    return reply(t(lang, "cmdFailed", err?.message || "Owner command error"));
  }
}

async function handleFunCommand(ctx) {
  const { sock, from, m, cmd, args, reply, isGroup, lang } = ctx;
  const target =
    m.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
    m.message?.extendedTextMessage?.contextInfo?.participant;

  try {
    if (cmd === "couple" || cmd === "topmembre" || cmd === "randommember" || cmd === "who") {
      if (!isGroup) return reply(t(lang, "coupleNeed2"));
      const meta = await sock.groupMetadata(from);
      const members = meta.participants.map((p) => p.id);
      if (cmd === "couple") {
        const pool = members.filter((id) => id !== sock.user?.id);
        if (pool.length < 2) return reply(t(lang, "coupleNeed2"));
        const shuffled = [...pool].sort(() => Math.random() - 0.5);
        const [j1, j2] = shuffled;
        const compat = Math.floor(Math.random() * 100) + 1;
        const caption = `╔═══〘 [ DARKLORD ] 〙═══╗\n║ ⌬ 𝕮𝖔𝖚𝖕𝖑𝖊 𝖉𝖚 𝖏𝖔𝖚𝖗 :\n║ ⌬ ⟶ @${jidDigits(j1)} + @${jidDigits(j2)}\n║ ⌬ 𝕮𝖔𝖒𝖕𝖆𝖙𝒊𝒃𝒊𝒍𝒊𝒕𝒆 : ${compat}%\n╚▱▱▱▱▱▱▱▱▱▱▱▱▱▱╝`;
        return sock.sendMessage(from, { text: caption, mentions: [j1, j2] }, { quoted: m });
      }
      if (cmd === "topmembre") {
        const top = [...members].sort(() => Math.random() - 0.5).slice(0, 5);
        return sock.sendMessage(from, {
          text: `🏆 TOP:\n${top.map((j, i) => `${i + 1}. @${jidDigits(j)}`).join("\n")}`,
          mentions: top,
        }, { quoted: m });
      }
      const picked = pick(members);
      return sock.sendMessage(from, { text: `🎲 @${jidDigits(picked)}`, mentions: [picked] }, { quoted: m });
    }
    if (cmd === "ship" || cmd === "compatibility") {
      return reply(`${args[0] || "You"} + ${args[1] || "Them"} = ${Math.floor(Math.random() * 101)}%`);
    }
    if (cmd === "luckmeter") return reply(`🍀 ${Math.floor(Math.random() * 101)}%`);
    if (cmd === "iqtest") return reply(`🧠 IQ: ${Math.floor(Math.random() * 90) + 70}`);
    if (cmd === "rate") return reply(`${args.join(" ") || "This"}: ${Math.floor(Math.random() * 11)}/10 ⭐`);
    if (cmd === "roast") return reply(pick(ROASTS));
    if (cmd === "compliment") return reply(pick(COMPLIMENTS));
    if (cmd === "fortune") return reply(pick(FORTUNES));
    if (cmd === "crush") return reply("Someone who always views your status 👀");
    if (cmd === "hug" && target) return sock.sendMessage(from, { text: `🤗 @${jidDigits(ctx.sender)} hugged @${jidDigits(target)}`, mentions: [ctx.sender, target] }, { quoted: m });
    if (cmd === "slap" && target) return sock.sendMessage(from, { text: `👋 @${jidDigits(ctx.sender)} slapped @${jidDigits(target)}`, mentions: [ctx.sender, target] }, { quoted: m });
    if (cmd === "hug") return reply("🤗 *hugs*");
    if (cmd === "slap") return reply("👋 *slap!*");
  } catch (err) {
    console.log("CMD ERROR:", err);
    return reply(t(lang, "cmdFailed", err?.message || "Fun command error"));
  }
}

module.exports = {
  DL_LIST,
  MEDIA_LIST,
  OWNER_LIST,
  FUN_LIST,
  handleDownloadCommand,
  handleMediaCommand,
  handleOwnerCommand,
  handleFunCommand,
};
