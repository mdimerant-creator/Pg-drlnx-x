const config = require("./config");
const { createStore } = require("./store");
const { t } = require("./i18n");
const { unwrapMessage, downloadMediaBuffer } = require("./media");
const {
  GROUP_LIST,
  MOD_LIST,
  WELCOME_LIST,
  SECURITY_LIST,
  TAG_LIST,
  VOTE_LIST,
  GROUP_ALL,
  jidDigits,
  matchesParticipant,
  isParticipantAdmin,
  handleGroupCommand,
} = require("./handlers_group");
const {
  DL_LIST,
  MEDIA_LIST,
  OWNER_LIST,
  FUN_LIST,
  handleDownloadCommand,
  handleMediaCommand,
  handleOwnerCommand,
  handleFunCommand,
} = require("./handlers_owner_media");

const {
  EXT_DL_LIST,
  EXT_MEDIA_LIST,
  handleExtDownload,
  handleExtMedia,
} = require("./ext_download_media");
const {
  EXT_OWNER_LIST,
  EXT_FUN_LIST,
  handleExtOwner,
  handleExtFun,
} = require("./ext_owner_fun");
const {
  EXT_GROUP_LIST,
  EXT_MOD_LIST,
  handleExtGroup,
  handleExtMod,
} = require("./ext_group_mod");
const {
  EXT_WELCOME_LIST,
  EXT_SEC_LIST,
  handleExtWelcome,
  handleExtSec,
} = require("./ext_welcome_sec");
const {
  EXT_TAG_LIST,
  EXT_VOTE_LIST,
  handleExtTag,
  handleExtVote,
} = require("./ext_tag_vote");

const FULL_DL_LIST = [...DL_LIST, ...EXT_DL_LIST];
const FULL_MEDIA_LIST = [...MEDIA_LIST, ...EXT_MEDIA_LIST];
const FULL_OWNER_LIST = [...OWNER_LIST, ...EXT_OWNER_LIST];
const FULL_FUN_LIST = [...FUN_LIST, ...EXT_FUN_LIST];
const FULL_GROUP_LIST = [...GROUP_LIST, ...EXT_GROUP_LIST];
const FULL_MOD_LIST = [...MOD_LIST, ...EXT_MOD_LIST];
const FULL_WELCOME_LIST = [...WELCOME_LIST, ...EXT_WELCOME_LIST];
const FULL_SECURITY_LIST = [...SECURITY_LIST, ...EXT_SEC_LIST];
const FULL_TAG_LIST = [...TAG_LIST, ...EXT_TAG_LIST];
const FULL_VOTE_LIST = [...VOTE_LIST, ...EXT_VOTE_LIST];

const ALL_MENUS = [
  "menu", "downloadmenu", "mediamenu", "ownermenu", "funmenu",
  "groupmenu", "moderationmenu", "welcomemenu", "securitymenu", "tagmenu", "votemenu",
];

const COMMANDS_COUNT = new Set([
  ...ALL_MENUS,
  ...FULL_DL_LIST,
  ...FULL_MEDIA_LIST,
  ...FULL_OWNER_LIST,
  ...FULL_FUN_LIST,
  ...FULL_GROUP_LIST,
  ...FULL_MOD_LIST,
  ...FULL_WELCOME_LIST,
  ...FULL_SECURITY_LIST,
  ...FULL_TAG_LIST,
  ...FULL_VOTE_LIST,
]).size;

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

function menuCard(list, botName = config.botName) {
  const model = Math.floor(Math.random() * 2);
  if (model === 0) {
    const lines = list.map((c) => `║ ▹ ⟶ ${c}`).join("\n");
    return `╔═════════════════╗\n║        ⟦ [ ${botName} ] ⟧\n╠▰▰▰▰▰▰▰▰▰▰▰▰╣\n${lines}\n╠▱▱▱▱▱▱▱▱▱▱▱▱╣`;
  }
  const lines = list.map((c) => `┃ ✜ ${c}`).join("\n");
  return `✜═══════════════✜\n║ ⟨ [ ${botName} ] ⟩\n✜═══════════════✜\n╭━━━━━━━━━━━━━━━━╮\n${lines}\n╰━━━━━━〔 ❍ 〕━━━━━╯`;
}

function replyCard(msg, botName = config.botName) {
  return `╭━━━━━〔 SYS 〕━━━━━╮\n┃ ╔▰▰▰▰▰▰▰▰▰╗\n┃      ║ [ ${botName} ]\n┃ ╚▱▱▱▱▱▱▱▱▱╝\n┃ ⌬ ${fancyCouple(msg)}\n╰━━━━━━━━━━━━━━━━━╯`;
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

function extractBody(msg) {
  const u = unwrapMessage(msg);
  if (!u) return "";
  return (
    u.conversation ||
    u.extendedTextMessage?.text ||
    u.imageMessage?.caption ||
    u.videoMessage?.caption ||
    u.documentMessage?.caption ||
    ""
  );
}

function attachHandlers(sock, options = {}) {
  const store = createStore(options.sessionDir, config);
  const cmdLogs = [];
  const msgCache = new Map();
  const spamTracker = new Map();
  const slowTracker = new Map();
  const secretNumbers = new Map();
  const activeTimers = new Set();

  const pushLog = (line) => {
    cmdLogs.push(`[${new Date().toISOString().slice(11, 19)}] ${line}`);
    if (cmdLogs.length > 60) cmdLogs.shift();
  };

  const isOwner = (s) => {
    const digits = jidDigits(s);
    if (!digits) return false;
    if (digits === jidDigits(config.ownerNumber)) return true;
    if (options.number && digits === jidDigits(options.number)) return true;
    const sudo = store.getSettings().sudo || [];
    return sudo.includes(digits);
  };

  const makeReplyCard = (msg) => replyCard(msg, store.getSettings().botName || config.botName);

  // --- REAL ANTI-CALL (.reject / .anticall) ---
  sock.ev.on("call", async (callEvents) => {
    try {
      if (!store.isAnticallEnabled()) return;
      for (const call of callEvents || []) {
        if (call.status === "offer" && call.id && call.from) {
          await sock.rejectCall(call.id, call.from);
          const lang = store.getLang(call.from);
          pushLog(`REJECTED CALL from ${jidDigits(call.from)}`);
          await sock.sendMessage(call.from, { text: makeReplyCard(t(lang, "rejectNotice")) }).catch(() => {});
        }
      }
    } catch (err) {
      console.log("CMD ERROR:", err);
      pushLog(`CALL ERR: ${err?.message || err}`);
    }
  });

  // --- REAL WELCOME / GOODBYE / PROMOTE / DEMOTE ---
  sock.ev.on("group-participants.update", async (ev) => {
    try {
      const { id: groupJid, participants, action } = ev || {};
      if (!groupJid || !participants?.length) return;
      const db = store.getGroup(groupJid);
      const lang = store.getLang(groupJid);
      let groupName = "Group";
      try {
        const meta = await sock.groupMetadata(groupJid);
        groupName = meta?.subject || groupName;
      } catch {}

      if (action === "add" && db.settings.welcome) {
        const tpl = db.welcome || t(lang, "defaultWelcome");
        for (const p of participants) {
          const jid = typeof p === "string" ? p : p.id;
          const text = tpl.replace(/@user/g, `@${jidDigits(jid)}`).replace(/@group/g, groupName);
          await sock.sendMessage(groupJid, { text, mentions: [jid] });
        }
      }
      if (action === "remove" && db.settings.goodbye) {
        const tpl = db.goodbye || t(lang, "defaultGoodbye");
        for (const p of participants) {
          const jid = typeof p === "string" ? p : p.id;
          const text = tpl.replace(/@user/g, `@${jidDigits(jid)}`).replace(/@group/g, groupName);
          await sock.sendMessage(groupJid, { text, mentions: [jid] });
        }
      }
      if (action === "promote" && db.settings.promotenotice) {
        const jids = participants.map((p) => (typeof p === "string" ? p : p.id));
        await sock.sendMessage(groupJid, { text: `👑 Promoted: ${jids.map((j) => `@${jidDigits(j)}`).join(" ")}`, mentions: jids });
      }
      if (action === "demote" && db.settings.demotenotice) {
        const jids = participants.map((p) => (typeof p === "string" ? p : p.id));
        await sock.sendMessage(groupJid, { text: `⬇️ Demoted: ${jids.map((j) => `@${jidDigits(j)}`).join(" ")}`, mentions: jids });
      }
    } catch (err) {
      console.log("CMD ERROR:", err);
      pushLog(`GC EV ERR: ${err?.message || err}`);
    }
  });

  // --- REAL MESSAGES HANDLER + MODERATION FILTERS ---
  sock.ev.on("messages.upsert", async ({ messages }) => {
    try {
      const m = messages?.[0];
      if (!m?.message) return;
      const from = m.key.remoteJid;
      if (!from) return;

      const settings = store.getSettings();

      // Status auto-view / auto-react
      if (from === "status@broadcast") {
        if (settings.autoviewstatus) await sock.readMessages([m.key]).catch(() => {});
        if (settings.autoreactstatus) {
          await sock.sendMessage(from, { react: { text: "🔥", key: m.key } }, { statusJidList: [m.key.participant].filter(Boolean) }).catch(() => {});
        }
        return;
      }

      const sender = m.key.participant || m.key.remoteJid;
      const senderDigits = jidDigits(sender);
      const isGroup = from.endsWith("@g.us");
      const unwrapped = unwrapMessage(m.message);
      const body = extractBody(m.message);
      const lang = store.getLang(from);

      if (settings.autoread && !m.key.fromMe) {
        await sock.readMessages([m.key]).catch(() => {});
      }

      // Antidelete protocol handler
      if (isGroup && unwrapped?.protocolMessage?.type === 0) {
        const db = store.getGroup(from);
        if (db.settings.antidelete) {
          const revokedId = unwrapped.protocolMessage.key?.id;
          const cached = revokedId ? msgCache.get(`${from}:${revokedId}`) : null;
          if (cached?.text) {
            await sock.sendMessage(from, {
              text: `🗑️ *ANTIDELETE*\n@${jidDigits(cached.sender)}: ${cached.text}`,
              mentions: [cached.sender],
            });
          }
        }
        return;
      }

      // Cache recent messages for antidelete (bounded size)
      if (isGroup && m.key.id && body && !body.includes(`[ ${settings.botName} ]`)) {
        msgCache.set(`${from}:${m.key.id}`, { text: body.slice(0, 800), sender });
        if (msgCache.size > 400) {
          const firstKey = msgCache.keys().next().value;
          msgCache.delete(firstKey);
        }
      }

      // Group real-time security & moderation enforcement
      if (isGroup && !m.key.fromMe && !isOwner(sender)) {
        const db = store.getGroup(from);
        const s = db.settings;
        const anyFilter =
          s.antilink || s.antilinkgc || s.antibadword || s.antispam || s.antiviewonce ||
          s.antimention || s.antiforward || s.antitag || s.antilongtext || s.antimedia ||
          s.antisticker || s.antiaudio || s.antivideo || s.antiimage || s.antidoc ||
          db.slowmode > 0 || db.mutes.includes(senderDigits) || db.bans.includes(senderDigits);

        if (anyFilter) {
          let senderIsAdmin = false;
          let botIsAdmin = false;
          try {
            const meta = await sock.groupMetadata(from);
            const sp = meta.participants.find((p) => matchesParticipant(p, sender));
            const isMod = db.mods.some((mid) => jidDigits(mid) === senderDigits);
            senderIsAdmin = isParticipantAdmin(sp) || isMod;
            const bp = meta.participants.find((p) => matchesParticipant(p, sock.user?.id || "") || (sock.user?.lid && matchesParticipant(p, sock.user.lid)));
            botIsAdmin = isParticipantAdmin(bp);
          } catch {}

          // Antiviewonce works for any non-bot view-once message
          const rawVO = m.message?.viewOnceMessage?.message || m.message?.viewOnceMessageV2?.message || m.message?.viewOnceMessageV2Extension?.message;
          if (s.antiviewonce && rawVO) {
            try {
              if (rawVO.imageMessage) {
                const buf = await downloadMediaBuffer({ type: "image", content: rawVO.imageMessage });
                await sock.sendMessage(from, { image: buf, caption: "👁️ ANTIVIEWONCE" }, { quoted: m });
              } else if (rawVO.videoMessage) {
                const buf = await downloadMediaBuffer({ type: "video", content: rawVO.videoMessage });
                await sock.sendMessage(from, { video: buf, caption: "👁️ ANTIVIEWONCE" }, { quoted: m });
              }
            } catch (err) {
              console.log("CMD ERROR:", err);
            }
          }

          if (!senderIsAdmin) {
            const deleteMsg = () => botIsAdmin ? sock.sendMessage(from, { delete: m.key }).catch(() => {}) : Promise.resolve();

            if (db.bans.includes(senderDigits)) {
              await deleteMsg();
              if (botIsAdmin) await sock.groupParticipantsUpdate(from, [sender], "remove").catch(() => {});
              return;
            }
            if (db.mutes.includes(senderDigits)) {
              await deleteMsg();
              return;
            }
            if (db.slowmode > 0) {
              const sk = `${from}:${senderDigits}`;
              const last = slowTracker.get(sk) || 0;
              if (Date.now() - last < db.slowmode * 1000) {
                await deleteMsg();
                return;
              }
              slowTracker.set(sk, Date.now());
            }
            if (s.antilinkgc && /chat\.whatsapp\.com\/[A-Za-z0-9_-]+/i.test(body)) {
              await deleteMsg();
              await sock.sendMessage(from, { text: makeReplyCard(t(lang, "antilinkWarn")) }, { quoted: m });
              return;
            }
            if (s.antilink && /(https?:\/\/|chat\.whatsapp\.com\/|t\.me\/)/i.test(body)) {
              await deleteMsg();
              await sock.sendMessage(from, { text: makeReplyCard(t(lang, "antilinkWarn")) }, { quoted: m });
              return;
            }
            if (s.antibadword && db.badwords.length > 0) {
              const lower = body.toLowerCase();
              if (db.badwords.some((w) => w && lower.includes(w))) {
                await deleteMsg();
                await sock.sendMessage(from, { text: makeReplyCard(t(lang, "badwordWarn")) }, { quoted: m });
                return;
              }
            }
            if (s.antilongtext && body.length > 3000) {
              await deleteMsg();
              return;
            }
            const ctxInfo = unwrapped?.extendedTextMessage?.contextInfo;
            const mentioned = ctxInfo?.mentionedJid || [];
            if ((s.antitag && mentioned.length >= 8) || (s.antimention && mentioned.length >= 5)) {
              await deleteMsg();
              return;
            }
            if (s.antiforward && ctxInfo?.isForwarded) {
              await deleteMsg();
              return;
            }
            if (s.antispam) {
              const spk = `${from}:${senderDigits}`;
              const now = Date.now();
              const arr = (spamTracker.get(spk) || []).filter((ts) => now - ts < 5000);
              arr.push(now);
              spamTracker.set(spk, arr);
              if (arr.length >= 5) {
                spamTracker.set(spk, []);
                await deleteMsg();
                await sock.sendMessage(from, { text: makeReplyCard(t(lang, "spamWarn")) }, { quoted: m });
                return;
              }
            }
            const isSticker = Boolean(unwrapped?.stickerMessage);
            const isAudio = Boolean(unwrapped?.audioMessage);
            const isVideo = Boolean(unwrapped?.videoMessage);
            const isImage = Boolean(unwrapped?.imageMessage);
            const isDoc = Boolean(unwrapped?.documentMessage);
            if (
              (s.antisticker && isSticker) ||
              (s.antiaudio && isAudio) ||
              (s.antivideo && isVideo) ||
              (s.antiimage && isImage) ||
              (s.antidoc && isDoc) ||
              (s.antimedia && (isSticker || isAudio || isVideo || isImage || isDoc))
            ) {
              await deleteMsg();
              return;
            }
          }
        }
      }

      // Check prefix (per-group override or global)
      const groupPrefix = isGroup ? store.getGroup(from).prefix : "";
      const activePrefix = groupPrefix || settings.prefix || config.prefix || ".";
      if (!body || body.includes(`[ ${settings.botName} ]`) || !body.startsWith(activePrefix)) return;

      const args = body.slice(activePrefix.length).trim().split(/ +/);
      const cmd = (args.shift() || "").toLowerCase();
      if (!cmd) return;
      const text = args.join(" ");
      const reply = (msg) => sock.sendMessage(from, { text: makeReplyCard(msg) }, { quoted: m });

      // Enforce global mode / maintenance / bans
      const ownerSender = isOwner(sender) || m.key.fromMe;
      if (!ownerSender) {
        if (settings.bannedUsers.includes(senderDigits)) return;
        if (settings.bannedChats.includes(from)) return;
        if (settings.mode === "self" || settings.mode === "private") return;
        if (settings.maintenance) return reply(t(lang, "maintenanceOn"));
      }

      if (settings.autotyping) await sock.sendPresenceUpdate("composing", from).catch(() => {});
      else if (settings.autorecord) await sock.sendPresenceUpdate("recording", from).catch(() => {});

      console.log("LANG:", from, lang);
      pushLog(`${cmd} by ${senderDigits} in ${isGroup ? "GC" : "DM"} [${lang}]`);

      // --- MENUS (strictly real commands only) ---
      const bName = settings.botName || config.botName;
      if (cmd === "menu") {
        return sock.sendMessage(
          from,
          { text: menuCard([".downloadmenu", ".mediamenu", ".ownermenu", ".funmenu", ".groupmenu", ".moderationmenu", ".welcomemenu", ".securitymenu", ".tagmenu", ".votemenu"], bName) },
          { quoted: m },
        );
      }
      if (cmd === "downloadmenu") return sock.sendMessage(from, { text: menuCard(FULL_DL_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "mediamenu") return sock.sendMessage(from, { text: menuCard(FULL_MEDIA_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "ownermenu") {
        if (!ownerSender) return reply(t(lang, "ownerOnly"));
        return sock.sendMessage(from, { text: menuCard(FULL_OWNER_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      }
      if (cmd === "groupmenu") return sock.sendMessage(from, { text: menuCard(FULL_GROUP_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "moderationmenu") return sock.sendMessage(from, { text: menuCard(FULL_MOD_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "welcomemenu") return sock.sendMessage(from, { text: menuCard(FULL_WELCOME_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "securitymenu") return sock.sendMessage(from, { text: menuCard(FULL_SECURITY_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "tagmenu") return sock.sendMessage(from, { text: menuCard(FULL_TAG_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "votemenu") return sock.sendMessage(from, { text: menuCard(FULL_VOTE_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });
      if (cmd === "funmenu") return sock.sendMessage(from, { text: menuCard(FULL_FUN_LIST.map((c) => `${activePrefix}${c}`), bName) }, { quoted: m });

      const ctx = {
        sock,
        m,
        from,
        sender,
        cmd,
        args,
        text,
        reply,
        replyCard: makeReplyCard,
        rechercheCard,
        downloadCard,
        progressBar,
        store,
        config,
        isOwner,
        isGroup,
        lang,
        cmdLogs,
        msgCache,
        secretNumbers,
        activeTimers,
        commandsCount: COMMANDS_COUNT,
      };

      if (DL_LIST.includes(cmd)) return handleDownloadCommand(ctx);
      if (MEDIA_LIST.includes(cmd)) return handleMediaCommand(ctx);
      if (OWNER_LIST.includes(cmd)) return handleOwnerCommand(ctx);
      if (GROUP_ALL.includes(cmd)) return handleGroupCommand(ctx);
      if (FUN_LIST.includes(cmd)) return handleFunCommand(ctx);

      if (EXT_DL_LIST.includes(cmd)) return handleExtDownload(ctx);
      if (EXT_MEDIA_LIST.includes(cmd)) return handleExtMedia(ctx);
      if (EXT_OWNER_LIST.includes(cmd)) return handleExtOwner(ctx);
      if (EXT_GROUP_LIST.includes(cmd)) return handleExtGroup(ctx);
      if (EXT_MOD_LIST.includes(cmd)) return handleExtMod(ctx);
      if (EXT_WELCOME_LIST.includes(cmd)) return handleExtWelcome(ctx);
      if (EXT_SEC_LIST.includes(cmd)) return handleExtSec(ctx);
      if (EXT_TAG_LIST.includes(cmd)) return handleExtTag(ctx);
      if (EXT_VOTE_LIST.includes(cmd)) return handleExtVote(ctx);
      if (EXT_FUN_LIST.includes(cmd)) return handleExtFun(ctx);

      return reply(t(lang, "unknownCmd"));
    } catch (err) {
      console.log("CMD ERROR:", err);
      pushLog(`ERR: ${err?.message || err}`);
    }
  });

  return { bot: "darklord", commandsCount: COMMANDS_COUNT };
}

module.exports = {
  attachHandlers,
  config,
  COMMANDS_COUNT,
  DL_LIST: FULL_DL_LIST,
  MEDIA_LIST: FULL_MEDIA_LIST,
  OWNER_LIST: FULL_OWNER_LIST,
  FUN_LIST: FULL_FUN_LIST,
  GROUP_LIST: FULL_GROUP_LIST,
  MOD_LIST: FULL_MOD_LIST,
  WELCOME_LIST: FULL_WELCOME_LIST,
  SECURITY_LIST: FULL_SECURITY_LIST,
  TAG_LIST: FULL_TAG_LIST,
  VOTE_LIST: FULL_VOTE_LIST,
};
