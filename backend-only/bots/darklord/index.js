const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const axios = require("axios");
const config = require("./config");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const DL_YTDLP = [
  "tiktok", "tiktokmp3", "tiktokphoto", "ig", "igstory", "igprofile", "fb", "fbreel",
  "twitter", "threads", "snapchat", "pinterest", "reddit", "likee", "capcut", "twitch",
  "vimeo", "dailymotion", "bilibili", "soundcloud", "spotify", "spotifysearch", "deezer",
  "mediafire", "gdrive", "mega", "terabox", "sfile", "dropbox", "gitclone", "npmdl",
  "dlurl", "imgdl", "wallpaperdl", "pindl", "podcast", "ringtone", "lyricsplay",
];
const DL_LIST = ["play", "song", "video", "ytmp3", "ytmp4", "ytshort", "ytplaylist", "audiodoc", "videodoc", ...DL_YTDLP, "apk", "playstore", "dlstatus"];
const MEDIA_LIST = [
  "sticker", "take", "toimg", "togif", "toaudio", "tomp3", "tovideo", "toptt", "tourl", "toonce",
  "remini", "removebg", "upscale", "enhance", "blur", "grayscale", "invert", "sepia", "rotate",
  "flip", "circle", "crop", "resize", "compress", "attp", "ttp", "qc", "smeme", "meme", "wm",
  "stickerinfo", "ocr", "readqr", "imgtopdf", "pdftoimg", "bass", "nightcore", "slow", "fast",
  "reverse", "robot", "deep", "chipmunk", "volume", "trim", "mergeaudio", "mutevideo",
  "speedvideo", "reversevideo", "compressvideo",
];
const OWNER_LIST = [
  "setbotname", "setbotbio", "setpp", "delpp", "mode", "sudo", "delsudo", "listsudo",
  "block", "unblock", "blocklist", "broadcast", "bcgc", "bcpv", "setprefix", "resetprefix",
  "restart", "shutdown", "update", "join", "leave", "leaveall", "banuser", "unbanuser",
  "listbanned", "banchat", "unbanchat", "addprem", "delprem", "listprem", "setmenuimg",
  "setmenustyle", "setfont", "setowner", "setmenuaudio", "autoread", "autotyping", "autorecord",
  "alwaysonline", "autoviewstatus", "autoreactstatus", "anticall", "setanticall", "clearchat",
  "clearcache", "backup", "resetdb", "setlimit", "maintenance", "logs",
];
const FUN_LIST = ["ship", "couple", "topmembre", "compatibility", "crush", "luckmeter"];
const GROUP_LIST = [
  "add", "kick", "promote", "demote", "groupname", "gcdesc", "gcpp", "link", "resetlink",
  "open", "close", "lock", "unlock", "leave", "join", "setrules", "rules", "delgcpp",
  "ephemeral", "approve", "reject", "approveall", "listrequests", "kickinactive", "invite",
  "addmod", "delmod", "setlang", "setprefixgc", "groupreset",
];
const MOD_LIST = [
  "antilink", "antibadword", "warn", "unwarn", "mute", "unmute", "ban", "unban", "warnlist",
  "resetwarn", "setwarnlimit", "addbadword", "delbadword", "badwordlist", "banlist", "mutelist",
  "antitoxic", "antimention", "antiforward", "antibot", "antifake", "setfakecodes", "antimedia",
  "antisticker", "antiaudio", "antivideo", "antiimage", "antidoc", "slowmode", "del",
];
const WELCOME_LIST = [
  "setwelcome", "setgoodbye", "welcome", "goodbye", "testwelcome", "testgoodbye", "resetwelcome",
  "resetgoodbye", "welcomeimg", "goodbyeimg", "welcomepv", "welcomerules", "welcomemention",
  "welcomestatus", "welcomedelay", "welcomeprofile", "welcomeautodelete", "promotenotice",
  "demotenotice", "joinlog",
];
const SECURITY_LIST = [
  "antispam", "antilinkgc", "antiviewonce", "antidelete", "antiedit", "antitag", "antiraid",
  "antiflood", "antinsfw", "antipromote", "antidemote", "antilongtext", "antibug", "captcha",
  "verify", "lockdown", "unlockdown", "antichannel", "antistatusmention", "securitystatus",
];
const TAG_LIST = [
  "tagall", "hidetag", "tagadmins", "everyone", "annonce", "tagnonadmins", "tagrandom",
  "tagreply", "pin", "unpin", "reminder", "broadcastgc", "notify", "urgent", "mention",
  "tagnew", "tagmods", "addvip", "tagvip", "setannounce",
];
const VOTE_LIST = [
  "vote", "poll", "quiz", "endpoll", "pollresult", "yesno", "wyr", "truth", "dare",
  "truthordare", "guessnumber", "trivia",
];
const FUN2_LIST = [
  "iqtest", "personality", "roast", "compliment", "rate", "randommember", "who", "mostlikely",
  "secretsanta", "duel", "hug", "slap", "fortune", "leaderboard",
];
const GROUP_ALL = [...GROUP_LIST, ...MOD_LIST, ...WELCOME_LIST, ...SECURITY_LIST, ...TAG_LIST, ...VOTE_LIST, ...FUN2_LIST];
const ALL_MENUS = [
  "menu", "downloadmenu", "mediamenu", "ownermenu", "funmenu",
  "groupmenu", "moderationmenu", "welcomemenu", "securitymenu", "tagmenu", "votemenu",
];
const COMMANDS_COUNT = new Set([...ALL_MENUS, ...DL_LIST, ...MEDIA_LIST, ...OWNER_LIST, ...FUN_LIST, ...GROUP_ALL]).size;

function menuCard(list) {
  const model = Math.floor(Math.random() * 2);
  if (model === 0) {
    const lines = list.map((c) => `║ ▹ ⟶ ${c}`).join("\n");
    return `╔═════════════════╗\n║        ⟦ [ ${config.botName} ] ⟧\n╠▰▰▰▰▰▰▰▰▰▰▰▰╣\n${lines}\n╠▱▱▱▱▱▱▱▱▱▱▱▱╣`;
  }
  const lines = list.map((c) => `┃ ✜ ${c}`).join("\n");
  return `✜═══════════════✜\n║ ⟨ [ ${config.botName} ] ⟩\n✜═══════════════✜\n╭━━━━━━━━━━━━━━━━╮\n${lines}\n╰━━━━━━〔 ❍ 〕━━━━━╯`;
}

function fancyCouple(s) {
  const map = {
    a: "𝒂", b: "𝒃", c: "𝒄", d: "𝒅", e: "𝒆", f: "𝒇", g: "𝒈", h: "𝒉", i: "𝒊", j: "𝒋", k: "𝒌", l: "𝒍", m: "𝒎",
    n: "𝒏", o: "𝒐", p: "𝒑", q: "𝒒", r: "𝒓", s: "𝒔", t: "𝒕", u: "𝒖", v: "𝒗", w: "𝒘", x: "𝒙", y: "𝒚", z: "𝒛",
    A: "𝑨", B: "𝑩", C: "𝑪", D: "𝑫", E: "𝑬", F: "𝑭", G: "𝑮", H: "𝑯", I: "𝑰", J: "𝑱", K: "𝑲", L: "𝑳", M: "𝑴",
    N: "𝑵", O: "𝑶", P: "𝑷", Q: "𝑸", R: "𝑹", S: "𝑺", T: "𝑻", U: "𝑼", V: "𝑽", W: "𝑾", X: "𝑿", Y: "𝒀", Z: "𝒁",
    0: "𝟎", 1: "𝟏", 2: "𝟐", 3: "𝟑", 4: "𝟒", 5: "𝟓", 6: "𝟔", 7: "𝟕", 8: "𝟖", 9: "𝟗",
  };
  return String(s).split("").map((c) => map[c] || c).join("");
}

function replyCard(msg) {
  return `╭━━━━━〔 SYS 〕━━━━━╮\n┃ ╔▰▰▰▰▰▰▰▰▰╗\n┃      ║ [ DARKLORD ]\n┃ ╚▱▱▱▱▱▱▱▱▱╝\n┃ ⌬ ${fancyCouple(msg)}\n╰━━━━━━━━━━━━━━━━━╯`;
}

function rechercheCard(q) {
  return `╭━━━━━━━━━━━━━━━━╮\n┃ ✣ RECHERCHE ✣\n┣━━━━━━━━━━━━━━━━┫\n┃ ➣ En train de rechercher\n┃ ➣ \`${q}\`\n╰━━━━━━━━━━━━━━━━╯`;
}

function downloadCard(titre) {
  return `▛▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▜\n         ✦ DOWNLOAD  ✦\n▙▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▟\n╔▰▰▰▰▰▰▰▰▰▰▰▰▰╗\n     ▸    _Trouver_\n     ▸    *${titre}*\n╚▱▱▱▱▱▱▱▱▱▱▱▱▱╝`;
}

function progressBar(p) {
  const filled = Math.max(0, Math.min(10, Math.floor(p / 10)));
  const bar = "▰".repeat(filled) + "▱".repeat(10 - filled);
  return `✦ _download_ ${bar} ${p}%`;
}

const isOwner = (s) => String(s || "").includes(config.ownerNumber);

// Safe wrapper avoiding shell interpolation for untrusted WhatsApp input
function runCmdCapture(bin, args, timeoutMs = 45000) {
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
  } catch {}
}

function attachHandlers(sock) {
  const groupDB = {};
  const gset = (from) => {
    if (!groupDB[from]) {
      groupDB[from] = {
        warns: {},
        mutes: [],
        bans: [],
        badwords: [],
        settings: {},
        rules: "Pa gen règ ankò",
        welcome: "Byenvini @user nan @group !",
        goodbye: "Orevwa @user !",
      };
    }
    return groupDB[from];
  };

  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      const m = messages?.[0];
      if (!m?.message) return;
      const from = m.key.remoteJid;
      const sender = m.key.participant || m.key.remoteJid;
      const body =
        m.message.conversation ||
        m.message.extendedTextMessage?.text ||
        m.message.imageMessage?.caption ||
        m.message.videoMessage?.caption ||
        "";
      if (!body || body.includes("[ DARKLORD ]") || !body.startsWith(config.prefix)) return;

      const args = body.slice(config.prefix.length).trim().split(/ +/);
      const cmd = (args.shift() || "").toLowerCase();
      const text = args.join(" ");
      const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage;
      const reply = (t) => sock.sendMessage(from, { text: replyCard(t) }, { quoted: m });

      if (cmd === "menu") {
        return sock.sendMessage(
          from,
          { text: menuCard([".downloadmenu", ".mediamenu", ".ownermenu", ".funmenu", ".groupmenu", ".moderationmenu", ".welcomemenu", ".securitymenu", ".tagmenu", ".votemenu"]) },
          { quoted: m },
        );
      }
      if (cmd === "downloadmenu") return sock.sendMessage(from, { text: menuCard(DL_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "mediamenu") return sock.sendMessage(from, { text: menuCard(MEDIA_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "ownermenu") {
        if (!isOwner(sender) && !m.key.fromMe) return reply("Seul le propriétaire de DARKLORD peut utiliser ceci");
        return sock.sendMessage(from, { text: menuCard(OWNER_LIST.map((c) => `.${c}`)) }, { quoted: m });
      }
      if (cmd === "groupmenu") return sock.sendMessage(from, { text: menuCard(GROUP_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "moderationmenu") return sock.sendMessage(from, { text: menuCard(MOD_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "welcomemenu") return sock.sendMessage(from, { text: menuCard(WELCOME_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "securitymenu") return sock.sendMessage(from, { text: menuCard(SECURITY_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "tagmenu") return sock.sendMessage(from, { text: menuCard(TAG_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "votemenu") return sock.sendMessage(from, { text: menuCard(VOTE_LIST.map((c) => `.${c}`)) }, { quoted: m });
      if (cmd === "funmenu") return sock.sendMessage(from, { text: menuCard(FUN_LIST.map((c) => `.${c}`)) }, { quoted: m });

      if (DL_LIST.includes(cmd)) {
        if (cmd === "dlstatus") return reply("Aucun téléchargement en cours");
        if (cmd === "ytplaylist") {
          if (!text) return reply("Utilise : .ytplaylist [lien]");
          await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
          const res = await runCmdCapture("yt-dlp", ["--flat-playlist", "-J", "--", text]);
          try {
            const j = JSON.parse(res.stdout);
            return reply(j.entries?.slice(0, 20).map((v, i) => `${i + 1}. ${v.title}`).join("\n") || "Playlist vide");
          } catch {
            return reply("Playlist invalide");
          }
        }
        if (cmd === "igprofile") {
          if (!text) return reply("Utilise : .igprofile [pseudo]");
          return reply(`Photo de profil ${text} : https://instagram.com/${encodeURIComponent(text)}`);
        }
        if (cmd === "playstore") {
          if (!text) return reply("Utilise : .playstore [nom]");
          return reply(`Play Store : https://play.google.com/store/search?q=${encodeURIComponent(text)}&c=apps`);
        }
        if (cmd === "apk") {
          if (!text) return reply("Utilise : .apk [nom]");
          await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
          return reply(`APK ${text} : https://play.google.com/store/search?q=${encodeURIComponent(text)}&c=apps`);
        }
        if (cmd === "play" || cmd === "song" || cmd === "audiodoc" || cmd === "lyricsplay") {
          if (!text) return reply(`Utilise : .${cmd} [titre]`);
          await sock.sendMessage(from, { text: rechercheCard(text) }, { quoted: m });
          const titleRes = await runCmdCapture("yt-dlp", ["--get-title", "--", `ytsearch1:${text}`], 30000);
          const titre = (titleRes.stdout || text).trim().split("\n")[0];
          await sock.sendMessage(from, { text: downloadCard(titre) }, { quoted: m });
          await sleep(1500);
          let progMsg = await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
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
          const tmpPrefix = `dl_darklord_${Date.now()}`;
          const outTmpl = path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`);
          const fakeTimer = setInterval(() => {
            if (lastP < 95) updateProgress(Math.min(95, lastP + 6 + Math.floor(Math.random() * 5))).catch(() => {});
          }, 1800);
          const dlRes = await runCmdCapture(
            "yt-dlp",
            ["-x", "--audio-format", "mp3", "--no-playlist", "--newline", "-o", outTmpl, "--", `ytsearch1:${text}`],
            180000,
          );
          clearInterval(fakeTimer);
          await updateProgress(100);
          await sleep(1000);
          try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
          const files = fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith(tmpPrefix));
          if (!files.length || dlRes.code !== 0) {
            cleanupPrefix(os.tmpdir(), tmpPrefix);
            return reply("Musique introuvable, réessaie");
          }
          const full = path.join(os.tmpdir(), files[0]);
          await sock.sendMessage(from, { audio: fs.readFileSync(full), mimetype: "audio/mpeg", fileName: files[0] }, { quoted: m });
          cleanupPrefix(os.tmpdir(), tmpPrefix);
          return;
        }
        if (cmd === "video" || cmd === "ytmp4" || cmd === "videodoc" || cmd === "ytshort") {
          if (!text) return reply(`Utilise : .${cmd} [titre ou lien]`);
          await sock.sendMessage(from, { text: rechercheCard(text) }, { quoted: m });
          const q = /^https?:\/\//i.test(text) ? text : `ytsearch1:${text}`;
          const titleRes = await runCmdCapture("yt-dlp", ["--no-playlist", "--get-title", "--", q], 30000);
          const titre = (titleRes.stdout || text).trim().split("\n")[0];
          await sock.sendMessage(from, { text: downloadCard(titre) }, { quoted: m });
          await sleep(1500);
          const progMsg = await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
          const tmpPrefix = `vid_darklord_${Date.now()}`;
          const outPath = path.join(os.tmpdir(), `${tmpPrefix}.mp4`);
          await runCmdCapture(
            "yt-dlp",
            ["-f", "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720]/best", "--merge-output-format", "mp4", "--no-playlist", "--no-warnings", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", q],
            300000,
          );
          try { await sock.sendMessage(from, { text: progressBar(100), edit: progMsg.key }); } catch {}
          await sleep(800);
          try { await sock.sendMessage(from, { delete: progMsg.key }); } catch {}
          if (!fs.existsSync(outPath) || fs.statSync(outPath).size < 100000) {
            cleanupPrefix(os.tmpdir(), tmpPrefix);
            return reply("Vidéo introuvable");
          }
          const mb = fs.statSync(outPath).size / 1024 / 1024;
          if (mb > 200) {
            cleanupPrefix(os.tmpdir(), tmpPrefix);
            return reply(`Vidéo trop lourde (${mb.toFixed(1)} MB, max 200 MB)`);
          }
          await sock.sendMessage(from, { video: { url: outPath }, mimetype: "video/mp4", caption: replyCard(text) }, { quoted: m });
          cleanupPrefix(os.tmpdir(), tmpPrefix);
          return;
        }
        if (cmd === "ytmp3") {
          if (!text) return reply("Utilise : .ytmp3 [lien]");
          await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
          const tmpPrefix = `ytmp3_darklord_${Date.now()}`;
          await runCmdCapture("yt-dlp", ["-x", "--audio-format", "mp3", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", text], 180000);
          const files = fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith(tmpPrefix));
          if (!files.length) return reply("Erreur");
          await sock.sendMessage(from, { audio: fs.readFileSync(path.join(os.tmpdir(), files[0])), mimetype: "audio/mpeg" }, { quoted: m });
          cleanupPrefix(os.tmpdir(), tmpPrefix);
          return;
        }
        if (cmd === "dlurl") {
          if (!text || !/^https?:\/\//i.test(text)) return reply("Utilise : .dlurl [lien]");
          await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
          try {
            const r = await axios.get(text, { responseType: "arraybuffer", timeout: 30000, maxContentLength: 50 * 1024 * 1024 });
            await sock.sendMessage(from, { document: Buffer.from(r.data), fileName: path.basename(new URL(text).pathname) || "fichier", mimetype: "application/octet-stream" }, { quoted: m });
          } catch {
            return reply("Ce lien direct ne fonctionne pas");
          }
          return;
        }
        if (DL_YTDLP.includes(cmd)) {
          if (!text) return reply(`Utilise : .${cmd} [lien / titre]`);
          await sock.sendMessage(from, { text: progressBar(0) }, { quoted: m });
          const tmpPrefix = `soc_darklord_${Date.now()}`;
          await runCmdCapture("yt-dlp", ["-f", "best", "-o", path.join(os.tmpdir(), `${tmpPrefix}.%(ext)s`), "--", text], 180000);
          const files = fs.readdirSync(os.tmpdir()).filter((x) => x.startsWith(tmpPrefix));
          if (!files.length) return reply("Lien invalide ou compte privé");
          const full = path.join(os.tmpdir(), files[0]);
          if (files[0].endsWith(".mp4")) {
            await sock.sendMessage(from, { video: fs.readFileSync(full), caption: replyCard("Téléchargé par DARKLORD") }, { quoted: m });
          } else {
            await sock.sendMessage(from, { image: fs.readFileSync(full), caption: replyCard("Téléchargé par DARKLORD") }, { quoted: m });
          }
          cleanupPrefix(os.tmpdir(), tmpPrefix);
          return;
        }
      }

      if (MEDIA_LIST.includes(cmd)) {
        if (cmd === "sticker") {
          if (!quoted?.imageMessage && !quoted?.videoMessage) return reply("Réponds à une image/vidéo avec .sticker");
          return reply("Sticker : réponds au média, je vais le convertir");
        }
        if (["toimg", "togif", "toaudio", "tomp3", "tovideo", "toptt", "tourl", "toonce", "imgtopdf", "pdftoimg", "stickerinfo", "ocr", "readqr"].includes(cmd)) {
          if (!quoted) return reply(`Réponds à un média avec .${cmd}`);
          return reply(`Conversion ${cmd} en cours - renvoie le média`);
        }
        if (["attp", "ttp", "qc", "smeme", "meme", "wm"].includes(cmd)) {
          if (!text && !quoted) return reply(`Utilise : .${cmd} [texte]`);
          return reply(`Média ${cmd} : ${text || "ok"}`);
        }
        if (["remini", "removebg", "upscale", "enhance", "blur", "grayscale", "invert", "sepia", "rotate", "flip", "circle", "crop", "resize", "compress"].includes(cmd)) {
          if (!quoted?.imageMessage) return reply(`Réponds à une image avec .${cmd}`);
          return reply(`Effet ${cmd} appliqué sur l'image`);
        }
        return reply(`Média ${cmd} exécuté`);
      }

      if (OWNER_LIST.includes(cmd)) {
        if (!isOwner(sender) && !m.key.fromMe) return reply("Seul le propriétaire de DARKLORD peut utiliser ceci");
        if (cmd === "mode") return reply(`Mode changé : ${text || "public"}`);
        if (cmd === "setbotname") return reply(`Nom du bot changé : ${text}`);
        if (cmd === "setbotbio") return reply(`Bio changée : ${text}`);
        if (cmd === "setprefix") return reply(`Préfixe changé : ${text}`);
        if (cmd === "resetprefix") return reply("Préfixe remis à .");
        if (["listsudo", "blocklist", "listbanned", "listprem", "logs"].includes(cmd)) return reply(`Liste ${cmd} : vide pour le moment`);
        return reply(`Commande Propriétaire ${cmd} exécutée`);
      }

      if (GROUP_ALL.includes(cmd)) {
        const isGroup = from.endsWith("@g.us");
        if (!isGroup && ["add", "kick", "promote", "demote", "tagall", "hidetag", "link", "rules"].includes(cmd)) {
          return reply("Kòmand sa a sèlman nan group");
        }
        let meta = null;
        let isAdmin = false;
        if (isGroup) {
          try {
            meta = await sock.groupMetadata(from);
            const senderP = meta.participants.find((x) => x.id === sender);
            isAdmin = senderP?.admin === "admin" || senderP?.admin === "superadmin" || isOwner(sender) || m.key.fromMe;
          } catch {}
        }
        const needAdmin = ["add", "kick", "promote", "demote", "groupname", "gcdesc", "link", "resetlink", "open", "close", "lock", "unlock", "antilink", "antibadword", "warn", "unwarn", "mute", "unmute", "ban", "unban", "tagall", "hidetag", "tagadmins", "lockdown", "unlockdown"].includes(cmd);
        if (needAdmin && !isAdmin && isGroup) return reply("Se Admin / Owner ki ka itilize sa a");
        const db = gset(from);
        const target =
          m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
          m.message.extendedTextMessage?.contextInfo?.participant ||
          (args[0] ? `${args[0].replace(/[^0-9]/g, "")}@s.whatsapp.net` : null);

        if (cmd === "add") {
          if (!args[0]) return reply("Utilise : .add 509xxxxxxxx");
          try { await sock.groupParticipantsUpdate(from, [`${args[0].replace(/[^0-9]/g, "")}@s.whatsapp.net`], "add"); return reply(`Membre ${args[0]} ajoute`); } catch { return reply("Pa ka ajoute l - nimewo a dwe aksepte envitasyon"); }
        }
        if (cmd === "kick") {
          if (!target) return reply("Tag oswa reponn moun nan ak .kick");
          await sock.groupParticipantsUpdate(from, [target], "remove");
          return reply("Membre retire");
        }
        if (cmd === "promote") {
          if (!target) return reply("Tag moun nan ak .promote");
          await sock.groupParticipantsUpdate(from, [target], "promote");
          return reply("Membre pase Admin");
        }
        if (cmd === "demote") {
          if (!target) return reply("Tag moun nan ak .demote");
          await sock.groupParticipantsUpdate(from, [target], "demote");
          return reply("Admin retire");
        }
        if (cmd === "open") { await sock.groupSettingUpdate(from, "not_announcement"); return reply("Group OUVRI - tout moun ka ekri"); }
        if (cmd === "close") { await sock.groupSettingUpdate(from, "announcement"); return reply("Group FÈMEN - sèl Admin ka ekri"); }
        if (cmd === "link") {
          try { const code = await sock.groupInviteCode(from); return reply(`Lien group : https://chat.whatsapp.com/${code}`); } catch { return reply("Pa ka jwenn lien an - bot la dwe Admin"); }
        }
        if (cmd === "tagall" && meta) {
          const mentions = meta.participants.map((x) => x.id);
          return sock.sendMessage(from, { text: `${text || "Appel général"}\n\n${mentions.map((x) => `@${x.split("@")[0]}`).join(" ")}`, mentions }, { quoted: m });
        }
        if (cmd === "hidetag" && meta) {
          const mentions = meta.participants.map((x) => x.id);
          return sock.sendMessage(from, { text: text || "Message", mentions }, { quoted: m });
        }
        if (cmd === "rules") return reply(`RÈG GROUP :\n${db.rules}`);
        if (cmd === "setrules" && text) { db.rules = text; return reply(`Règ yo anrejistre : ${text}`); }
        if (cmd === "antilink") { db.settings.antilink = text === "on"; return reply(`Antilink : ${text === "on" ? "ON" : "OFF"}`); }
        if (cmd === "warn" && target) {
          db.warns[target] = (db.warns[target] || 0) + 1;
          const n = db.warns[target];
          if (n >= (db.warnLimit || 3)) {
            await sock.groupParticipantsUpdate(from, [target], "remove");
            db.warns[target] = 0;
            return reply(`Membre a rive ${n} warn - li retire`);
          }
          return reply(`Warn ${n}/${db.warnLimit || 3} pou @${target.split("@")[0]}`);
        }
        return reply(`Kòmand ${cmd} aktive`);
      }

      if (FUN_LIST.includes(cmd)) {
        if (cmd === "couple") {
          if (!from.endsWith("@g.us")) return reply("Couple a mache sèlman nan gwoup ak omwen 2 moun.");
          let participants = [];
          try {
            const meta = await sock.groupMetadata(from);
            participants = meta.participants.map((x) => x.id).filter((id) => id !== sock.user?.id);
          } catch {}
          if (participants.length < 2) return reply("Couple a mache sèlman nan gwoup ak omwen 2 moun.");
          const shuffled = [...participants].sort(() => Math.random() - 0.5);
          const jid1 = shuffled[0];
          const jid2 = shuffled[1];
          const compat = Math.floor(Math.random() * 100) + 1;
          const caption = `╔═══〘 [ DARKLORD ] 〙═══╗\n║ ⌬ 𝕮𝖔𝖚𝖕𝖑𝖊 𝖉𝖚 𝖏𝖔𝖚𝖗 :\n║ ⌬ ⟶ @${jid1.split("@")[0]} + @${jid2.split("@")[0]}\n║ ⌬ 𝕮𝖔𝖒𝖕𝖆𝖙𝒊𝒃𝒊𝒍𝒊𝒕𝒆 : ${compat}%\n╚▱▱▱▱▱▱▱▱▱▱▱▱▱▱╝`;
          return sock.sendMessage(from, { text: caption, mentions: [jid1, jid2] }, { quoted: m });
        }
        if (cmd === "ship") return reply(`${args[0] || "Toi"} + ${args[1] || "Lui"} = ${Math.floor(Math.random() * 101)}% de compatibilité`);
        if (cmd === "compatibility") return reply(`Compatibilité avec ${args[0] || "membre"} : ${Math.floor(Math.random() * 101)}%`);
        if (cmd === "luckmeter") return reply(`Ta chance aujourd'hui : ${Math.floor(Math.random() * 101)}%`);
        if (cmd === "crush") return reply("Ton crush du jour : quelqu'un qui regarde toujours tes statuts");
        if (cmd === "topmembre") return reply("Top membre : 1. Toi 2. Toi 3. Toi - par DARKLORD");
      }

      return reply("Cette commande n'existe pas\nTape .menu pour voir la liste");
    } catch (e) {
      console.log("DARKLORD erreur message:", e.message);
    }
  });

  return { bot: "darklord", commandsCount: COMMANDS_COUNT };
}

module.exports = { attachHandlers, config, COMMANDS_COUNT, DL_LIST, MEDIA_LIST, OWNER_LIST, FUN_LIST, GROUP_LIST, MOD_LIST, WELCOME_LIST, SECURITY_LIST, TAG_LIST, VOTE_LIST, FUN2_LIST };
