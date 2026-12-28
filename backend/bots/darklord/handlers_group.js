const { findMediaInMessage, downloadMediaBuffer, toProfileJpeg, getQuotedMessage, unwrapMessage } = require("./media");
const { LANG_LABELS, t } = require("./i18n");

const GROUP_LIST = [
  "add", "kick", "promote", "demote", "groupname", "gcdesc", "gcpp", "delgcpp",
  "link", "resetlink", "open", "close", "lock", "unlock", "leave", "join",
  "setrules", "rules", "ephemeral", "approve", "reject", "approveall",
  "listrequests", "invite", "addmod", "delmod", "setlang", "setprefixgc", "groupreset",
];

const MOD_LIST = [
  "antilink", "antibadword", "warn", "unwarn", "mute", "unmute", "ban", "unban",
  "warnlist", "resetwarn", "setwarnlimit", "addbadword", "delbadword", "badwordlist",
  "banlist", "mutelist", "antimention", "antiforward", "antimedia", "antisticker",
  "antiaudio", "antivideo", "antiimage", "antidoc", "slowmode", "del",
];

const WELCOME_LIST = [
  "setwelcome", "setgoodbye", "welcome", "goodbye", "testwelcome", "testgoodbye",
  "resetwelcome", "resetgoodbye", "welcomestatus", "promotenotice", "demotenotice",
];

const SECURITY_LIST = [
  "antispam", "antilinkgc", "antiviewonce", "antidelete", "antitag",
  "antilongtext", "lockdown", "unlockdown", "securitystatus",
];

const TAG_LIST = [
  "tagall", "hidetag", "tagadmins", "everyone", "annonce", "tagnonadmins",
  "tagrandom", "pin", "unpin", "reminder", "tagmods", "addvip", "tagvip", "setannounce",
];

const VOTE_LIST = [
  "vote", "poll", "quiz", "yesno", "wyr", "truth", "dare", "truthordare", "guessnumber", "trivia",
];

const GROUP_ALL = [...GROUP_LIST, ...MOD_LIST, ...WELCOME_LIST, ...SECURITY_LIST, ...TAG_LIST, ...VOTE_LIST];

const NEED_ADMIN = new Set([
  "add", "kick", "promote", "demote", "groupname", "gcdesc", "gcpp", "delgcpp",
  "link", "resetlink", "open", "close", "lock", "unlock", "leave", "setrules",
  "ephemeral", "approve", "approveall", "listrequests", "addmod", "delmod",
  "setprefixgc", "groupreset", "antilink", "antibadword", "warn", "unwarn",
  "mute", "unmute", "ban", "unban", "resetwarn", "setwarnlimit", "addbadword",
  "delbadword", "antimention", "antiforward", "antimedia", "antisticker",
  "antiaudio", "antivideo", "antiimage", "antidoc", "slowmode", "del",
  "setwelcome", "setgoodbye", "welcome", "goodbye", "resetwelcome", "resetgoodbye",
  "promotenotice", "demotenotice", "antispam", "antilinkgc", "antiviewonce",
  "antidelete", "antitag", "antilongtext", "lockdown", "unlockdown",
  "tagall", "hidetag", "tagadmins", "everyone", "annonce", "tagnonadmins",
  "pin", "unpin", "addvip", "setannounce",
]);

const NEED_BOT_ADMIN = new Set([
  "add", "kick", "promote", "demote", "groupname", "gcdesc", "gcpp", "delgcpp",
  "link", "resetlink", "open", "close", "lock", "unlock", "ephemeral",
  "approve", "approveall", "listrequests", "del", "lockdown", "unlockdown",
]);

const GROUP_ONLY = new Set([
  "add", "kick", "promote", "demote", "groupname", "gcdesc", "gcpp", "delgcpp",
  "link", "resetlink", "open", "close", "lock", "unlock", "leave", "setrules",
  "rules", "ephemeral", "approve", "approveall", "listrequests", "invite",
  "addmod", "delmod", "setprefixgc", "groupreset", ...MOD_LIST, ...WELCOME_LIST,
  ...SECURITY_LIST, "tagall", "hidetag", "tagadmins", "everyone", "annonce",
  "tagnonadmins", "tagrandom", "pin", "unpin", "tagmods", "addvip", "tagvip",
  "setannounce",
]);

const WYR_LIST = [
  "Toujou pale laverite / Toujou manti ?",
  "Viv san telefòn 1 mwa / Viv san mizik 1 ane ?",
  "Vole nan syèl / Respire anba dlo ?",
  "Konnen lavni / Chanje pase a ?",
  "Gen 1 milyon dola jodi a / Gen 10 milyon nan 10 zan ?",
];

const TRUTHS = {
  ht: [
    "Ki dènye manti ou te di?",
    "Ki moun ou plis admire nan gwoup sa a?",
    "Ki pi gwo sekrè ou pèdi pou di?",
    "Èske w te janm gen yon crush sou yon moun nan gwoup sa a?",
    "Ki bagay ki pi fou ou te janm fè?",
  ],
  fr: [
    "Quel est le dernier mensonge que tu as dit ?",
    "Qui admires-tu le plus dans ce groupe ?",
    "As-tu déjà eu un crush sur quelqu'un ici ?",
    "Quelle est la chose la plus folle que tu aies faite ?",
    "Quel est ton plus grand regret ?",
  ],
  en: [
    "What is the last lie you told?",
    "Who do you admire most in this group?",
    "Have you ever had a crush on someone here?",
    "What is the craziest thing you have ever done?",
    "What is your biggest secret?",
  ],
};

const DARES = {
  ht: [
    "Voye yon nòt vokal kote w ap chante yon chante!",
    "Mete non w pou 10 minit: 'Mwen se fan DARKLORD'.",
    "Di yon bèl konpliman bay 3e moun ki pi anwo nan chat la.",
    "Voye yon foto ki fè w ri nan gwoup la.",
  ],
  fr: [
    "Envoie une note vocale où tu chantes 10 secondes !",
    "Fais un compliment sincère à la personne au-dessus de toi.",
    "Change ta bio pendant 10 minutes pour dire 'Team DARKLORD'.",
    "Envoie un sticker drôle maintenant.",
  ],
  en: [
    "Send a voice note singing for 10 seconds!",
    "Give a genuine compliment to the person above you.",
    "Send your funniest sticker right now.",
    "Say something nice about 3 members in the group.",
  ],
};

const TRIVIA = [
  { q: "Capital of Haiti?", opts: ["Port-au-Prince", "Cap-Haïtien", "Jacmel", "Les Cayes"], a: 0 },
  { q: "How many continents are there?", opts: ["5", "6", "7", "8"], a: 2 },
  { q: "Which planet is known as the Red Planet?", opts: ["Venus", "Mars", "Jupiter", "Saturn"], a: 1 },
  { q: "What is 12 × 12?", opts: ["124", "132", "144", "148"], a: 2 },
  { q: "Largest ocean on Earth?", opts: ["Atlantic", "Indian", "Arctic", "Pacific"], a: 3 },
];

function stripDevice(jid) {
  const s = String(jid || "");
  if (!s) return "";
  const [userPart, domain] = s.split("@");
  if (!domain) return s.replace(/\D/g, "");
  return `${userPart.split(":")[0]}@${domain}`;
}

function jidDigits(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}

function matchesParticipant(p, candidateJid) {
  if (!p || !candidateJid) return false;
  const cClean = stripDevice(candidateJid);
  const cDigits = jidDigits(candidateJid);
  if (p.id && stripDevice(p.id) === cClean) return true;
  if (p.phoneNumber && stripDevice(p.phoneNumber) === cClean) return true;
  if (p.lid && stripDevice(p.lid) === cClean) return true;
  if (cDigits && p.id && jidDigits(p.id) === cDigits) return true;
  if (cDigits && p.phoneNumber && jidDigits(p.phoneNumber) === cDigits) return true;
  return false;
}

function isParticipantAdmin(p) {
  return p?.admin === "admin" || p?.admin === "superadmin";
}

function parseDurationMs(str) {
  const match = String(str || "").trim().match(/^(\d+)(s|m|h)$/i);
  if (!match) return null;
  const num = Number(match[1]);
  const unit = match[2].toLowerCase();
  const mult = unit === "s" ? 1000 : unit === "m" ? 60000 : 3600000;
  const ms = num * mult;
  if (ms <= 0 || ms > 24 * 3600000) return null;
  return ms;
}

function parseToggle(arg, current) {
  const a = String(arg || "").trim().toLowerCase();
  if (["on", "1", "true", "yes", "oui", "wi", "active", "enable"].includes(a)) return true;
  if (["off", "0", "false", "no", "non", "disable", "desactive"].includes(a)) return false;
  return !current;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function handleGroupCommand(ctx) {
  const { sock, m, from, sender, cmd, args, text, reply, store, isOwner, isGroup, lang, secretNumbers, activeTimers } = ctx;

  // .setlang works in BOTH DM and group — saves to lang.json and switches ALL next replies
  if (cmd === "setlang") {
    const requested = args[0];
    if (!requested) {
      return reply(`${t(lang, "langUsage")}\nCurrent: ${LANG_LABELS[lang] || lang}`);
    }
    const isAdminOrOwner = !isGroup || isOwner(sender) || m.key.fromMe;
    let canSet = isAdminOrOwner;
    if (isGroup && !canSet) {
      try {
        const meta = await sock.groupMetadata(from);
        const sp = meta.participants.find((p) => matchesParticipant(p, sender));
        canSet = isParticipantAdmin(sp);
      } catch (err) {
        console.log("CMD ERROR:", err);
      }
    }
    if (!canSet) return reply(t(lang, "adminOnly"));

    const setGlobal = !isGroup || isOwner(sender) || m.key.fromMe;
    const saved = store.setLang(requested, from, setGlobal);
    if (!saved) return reply(t(lang, "langUsage"));
    return reply(t(saved, "langChanged", LANG_LABELS[saved]));
  }

  // .reject works BOTH as anti-call toggle (DM or group with on/off/status/no args)
  // AND as group join-request rejector when given a target inside a group
  if (cmd === "reject") {
    const firstArg = (args[0] || "").toLowerCase();
    const hasQuoted = Boolean(m.message?.extendedTextMessage?.contextInfo?.participant);
    const hasMention = Boolean(m.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length);
    const looksLikeJoinReject = isGroup && (hasQuoted || hasMention || /^\d{7,}$/.test(firstArg));

    if (!looksLikeJoinReject) {
      if (!isOwner(sender) && !m.key.fromMe) return reply(t(lang, "ownerOnly"));
      if (firstArg === "status") {
        return reply(t(lang, "rejectStatus", store.isAnticallEnabled()));
      }
      const nextState = firstArg === "off" || firstArg === "0" || firstArg === "false"
        ? false
        : firstArg === "on" || firstArg === "1" || firstArg === "true"
          ? true
          : !store.isAnticallEnabled();
      const enabled = store.setAnticall(nextState);
      return reply(enabled ? t(lang, "rejectOn") : t(lang, "rejectOff"));
    }
  }

  if (cmd === "join") {
    if (!isOwner(sender) && !m.key.fromMe) return reply(t(lang, "ownerOnly"));
    const codeMatch = String(text || "").match(/(?:chat\.whatsapp\.com\/)?([A-Za-z0-9_-]{18,})/);
    if (!codeMatch) return reply("Usage: .join https://chat.whatsapp.com/...");
    try {
      await sock.groupAcceptInvite(codeMatch[1]);
      return reply("Joined group ✅");
    } catch (err) {
      console.log("CMD ERROR:", err);
      return reply(t(lang, "cmdFailed", err?.message || "Invalid invite link"));
    }
  }

  if (GROUP_ONLY.has(cmd) && !isGroup) {
    return reply(t(lang, "groupOnly"));
  }

  let meta = null;
  let isAdmin = false;
  let isBotAdmin = false;
  const db = isGroup ? store.getGroup(from) : null;

  if (isGroup) {
    try {
      meta = await sock.groupMetadata(from);
      const sp = meta.participants.find((p) => matchesParticipant(p, sender));
      const isMod = db?.mods?.some((mid) => jidDigits(mid) === jidDigits(sender));
      isAdmin = isParticipantAdmin(sp) || isMod || isOwner(sender) || m.key.fromMe;

      const botJid = sock.user?.id || "";
      const botLid = sock.user?.lid || "";
      const bp = meta.participants.find(
        (p) => matchesParticipant(p, botJid) || (botLid && matchesParticipant(p, botLid)),
      );
      isBotAdmin = isParticipantAdmin(bp);
    } catch (err) {
      console.log("CMD ERROR:", err);
    }
  }

  if (NEED_ADMIN.has(cmd) && isGroup && !isAdmin) {
    return reply(t(lang, "adminOnly"));
  }
  if (NEED_BOT_ADMIN.has(cmd) && isGroup && !isBotAdmin) {
    return reply(t(lang, "botNotAdmin"));
  }

  const ctxInfo = unwrapMessage(m.message)?.extendedTextMessage?.contextInfo;
  const target =
    ctxInfo?.mentionedJid?.[0] ||
    ctxInfo?.participant ||
    (args[0] && /\d{7,}/.test(args[0]) ? `${args[0].replace(/\D/g, "")}@s.whatsapp.net` : null);

  try {
    // --- GROUP MANAGEMENT ---
    if (cmd === "gcpp") {
      const media = findMediaInMessage(m, ["image"]);
      if (!media) return reply(t(lang, "gcppNoImg"));
      const rawBuf = await downloadMediaBuffer(media);
      const jpegBuf = await toProfileJpeg(rawBuf);
      await sock.updateProfilePicture(from, jpegBuf);
      return reply(t(lang, "gcppSuccess"));
    }
    if (cmd === "delgcpp") {
      await sock.removeProfilePicture(from);
      return reply(t(lang, "delGcppSuccess"));
    }
    if (cmd === "add") {
      const num = String(args[0] || "").replace(/\D/g, "");
      if (num.length < 7) return reply("Usage: .add 509xxxxxxxx");
      const res = await sock.groupParticipantsUpdate(from, [`${num}@s.whatsapp.net`], "add");
      const status = res?.[0]?.status;
      if (status && String(status) !== "200") return reply(t(lang, "addFail"));
      return reply(t(lang, "added", num));
    }
    if (cmd === "kick") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.groupParticipantsUpdate(from, [target], "remove");
      return reply(t(lang, "kicked"));
    }
    if (cmd === "promote") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.groupParticipantsUpdate(from, [target], "promote");
      return reply(t(lang, "promoted"));
    }
    if (cmd === "demote") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.groupParticipantsUpdate(from, [target], "demote");
      return reply(t(lang, "demoted"));
    }
    if (cmd === "groupname") {
      if (!text) return reply("Usage: .groupname [new name]");
      await sock.groupUpdateSubject(from, text);
      return reply(t(lang, "gcNameOk", text));
    }
    if (cmd === "gcdesc") {
      if (!text) return reply("Usage: .gcdesc [description]");
      await sock.groupUpdateDescription(from, text);
      return reply(t(lang, "gcDescOk"));
    }
    if (cmd === "open") {
      await sock.groupSettingUpdate(from, "not_announcement");
      return reply(t(lang, "opened"));
    }
    if (cmd === "close") {
      await sock.groupSettingUpdate(from, "announcement");
      return reply(t(lang, "closed"));
    }
    if (cmd === "lock") {
      await sock.groupSettingUpdate(from, "locked");
      return reply(t(lang, "locked"));
    }
    if (cmd === "unlock") {
      await sock.groupSettingUpdate(from, "unlocked");
      return reply(t(lang, "unlocked"));
    }
    if (cmd === "link") {
      const code = await sock.groupInviteCode(from);
      return reply(t(lang, "linkOk", code));
    }
    if (cmd === "resetlink") {
      const code = await sock.groupRevokeInvite(from);
      return reply(t(lang, "linkReset", code));
    }
    if (cmd === "leave") {
      await reply("Bye 👋");
      return sock.groupLeave(from);
    }
    if (cmd === "ephemeral") {
      const mode = (args[0] || "").toLowerCase();
      const map = { off: 0, "0": 0, "24h": 86400, "1d": 86400, "7d": 604800, "90d": 7776000 };
      if (!(mode in map)) return reply("Usage: .ephemeral off | 24h | 7d | 90d");
      await sock.groupToggleEphemeral(from, map[mode]);
      return reply(t(lang, "ephemeralOk", mode));
    }
    if (cmd === "listrequests") {
      const reqs = await sock.groupRequestParticipantsList(from);
      if (!reqs?.length) return reply(t(lang, "noRequests"));
      return reply(reqs.map((r, i) => `${i + 1}. @${jidDigits(r.jid)}`).join("\n"));
    }
    if (cmd === "approve") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.groupRequestParticipantsUpdate(from, [target], "approve");
      return reply(`Approved @${jidDigits(target)} ✅`);
    }
    if (cmd === "reject") {
      if (!target) return reply(t(lang, "needTarget"));
      await sock.groupRequestParticipantsUpdate(from, [target], "reject");
      return reply(t(lang, "rejectReqOk"));
    }
    if (cmd === "approveall") {
      const reqs = await sock.groupRequestParticipantsList(from);
      if (!reqs?.length) return reply(t(lang, "noRequests"));
      await sock.groupRequestParticipantsUpdate(from, reqs.map((r) => r.jid), "approve");
      return reply(t(lang, "approvedAll", reqs.length));
    }
    if (cmd === "invite") {
      const num = String(args[0] || "").replace(/\D/g, "");
      if (num.length < 7) return reply("Usage: .invite 509xxxxxxxx");
      const code = await sock.groupInviteCode(from);
      await sock.sendMessage(`${num}@s.whatsapp.net`, {
        text: `Invitation to *${meta?.subject || "group"}*:\nhttps://chat.whatsapp.com/${code}`,
      });
      return reply(`Invite sent to ${num} ✅`);
    }
    if (cmd === "rules") {
      return reply(db.rules ? t(lang, "rulesTitle", db.rules) : t(lang, "rulesEmpty"));
    }
    if (cmd === "setrules") {
      if (!text) return reply("Usage: .setrules [text]");
      db.rules = text;
      store.saveGroups();
      return reply(t(lang, "rulesSaved"));
    }
    if (cmd === "addmod") {
      if (!target) return reply(t(lang, "needTarget"));
      if (!db.mods.includes(target)) db.mods.push(target);
      store.saveGroups();
      return reply(`Mod added: @${jidDigits(target)} ✅`);
    }
    if (cmd === "delmod") {
      if (!target) return reply(t(lang, "needTarget"));
      db.mods = db.mods.filter((x) => jidDigits(x) !== jidDigits(target));
      store.saveGroups();
      return reply(`Mod removed: @${jidDigits(target)} ✅`);
    }
    if (cmd === "setprefixgc") {
      if (!text || text.length > 3) return reply("Usage: .setprefixgc [symbol]");
      db.prefix = text;
      store.saveGroups();
      return reply(t(lang, "prefixChanged", text));
    }
    if (cmd === "groupreset") {
      store.resetGroup(from);
      return reply(t(lang, "groupReset"));
    }

    // --- MODERATION ---
    const modToggleMap = {
      antilink: "antilink",
      antibadword: "antibadword",
      antimention: "antimention",
      antiforward: "antiforward",
      antimedia: "antimedia",
      antisticker: "antisticker",
      antiaudio: "antiaudio",
      antivideo: "antivideo",
      antiimage: "antiimage",
      antidoc: "antidoc",
      antispam: "antispam",
      antilinkgc: "antilinkgc",
      antiviewonce: "antiviewonce",
      antidelete: "antidelete",
      antitag: "antitag",
      antilongtext: "antilongtext",
      welcome: "welcome",
      goodbye: "goodbye",
      promotenotice: "promotenotice",
      demotenotice: "demotenotice",
    };
    if (cmd in modToggleMap) {
      const key = modToggleMap[cmd];
      const next = parseToggle(args[0], Boolean(db.settings[key]));
      db.settings[key] = next;
      store.saveGroups();
      return reply(t(lang, "toggleOk", cmd.toUpperCase(), next));
    }
    if (cmd === "slowmode") {
      if ((args[0] || "").toLowerCase() === "off" || args[0] === "0") {
        db.slowmode = 0;
        store.saveGroups();
        return reply(t(lang, "toggleOk", "SLOWMODE", false));
      }
      const sec = Number.parseInt(args[0], 10);
      if (!sec || sec < 1 || sec > 300) return reply("Usage: .slowmode [1-300] | .slowmode off");
      db.slowmode = sec;
      store.saveGroups();
      return reply(`SLOWMODE: ${sec}s ✅`);
    }
    if (cmd === "del") {
      const stanzaId = ctxInfo?.stanzaId;
      if (!stanzaId) return reply(t(lang, "needQuote"));
      const delKey = {
        remoteJid: from,
        id: stanzaId,
        fromMe: false,
        participant: ctxInfo.participant,
      };
      await sock.sendMessage(from, { delete: delKey });
      return;
    }
    if (cmd === "warn") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      db.warns[num] = (db.warns[num] || 0) + 1;
      const count = db.warns[num];
      const limit = db.warnLimit || 3;
      if (count >= limit) {
        await sock.groupParticipantsUpdate(from, [target], "remove");
        db.warns[num] = 0;
        store.saveGroups();
        return sock.sendMessage(from, { text: ctx.replyCard(t(lang, "warnKick", num, count)), mentions: [target] }, { quoted: m });
      }
      store.saveGroups();
      return sock.sendMessage(from, { text: ctx.replyCard(t(lang, "warnAdded", num, count, limit)), mentions: [target] }, { quoted: m });
    }
    if (cmd === "unwarn") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      db.warns[num] = Math.max(0, (db.warns[num] || 0) - 1);
      store.saveGroups();
      return reply(t(lang, "warnRemoved", num, db.warns[num]));
    }
    if (cmd === "resetwarn") {
      db.warns = {};
      store.saveGroups();
      return reply(t(lang, "warnReset"));
    }
    if (cmd === "setwarnlimit") {
      const lim = Number.parseInt(args[0], 10);
      if (!lim || lim < 1 || lim > 10) return reply("Usage: .setwarnlimit [1-10]");
      db.warnLimit = lim;
      store.saveGroups();
      return reply(t(lang, "warnLimitOk", lim));
    }
    if (cmd === "warnlist") {
      const entries = Object.entries(db.warns).filter(([, c]) => c > 0);
      if (!entries.length) return reply(t(lang, "warnEmpty"));
      return reply(entries.map(([u, c]) => `• @${u}: ${c}/${db.warnLimit || 3}`).join("\n"));
    }
    if (cmd === "mute") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      if (!db.mutes.includes(num)) db.mutes.push(num);
      store.saveGroups();
      return reply(t(lang, "muted", num));
    }
    if (cmd === "unmute") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      db.mutes = db.mutes.filter((x) => x !== num);
      store.saveGroups();
      return reply(t(lang, "unmuted", num));
    }
    if (cmd === "mutelist") {
      return reply(db.mutes.length ? db.mutes.map((u) => `• @${u}`).join("\n") : "Empty");
    }
    if (cmd === "ban") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      if (!db.bans.includes(num)) db.bans.push(num);
      store.saveGroups();
      try { await sock.groupParticipantsUpdate(from, [target], "remove"); } catch {}
      return reply(t(lang, "banned", num));
    }
    if (cmd === "unban") {
      if (!target) return reply(t(lang, "needTarget"));
      const num = jidDigits(target);
      db.bans = db.bans.filter((x) => x !== num);
      store.saveGroups();
      return reply(t(lang, "unbanned", num));
    }
    if (cmd === "banlist") {
      return reply(db.bans.length ? db.bans.map((u) => `• @${u}`).join("\n") : "Empty");
    }
    if (cmd === "addbadword") {
      if (!text) return reply("Usage: .addbadword [word]");
      const w = text.toLowerCase().trim();
      if (!db.badwords.includes(w)) db.badwords.push(w);
      store.saveGroups();
      return reply(t(lang, "badwordAdded", w));
    }
    if (cmd === "delbadword") {
      if (!text) return reply("Usage: .delbadword [word]");
      const w = text.toLowerCase().trim();
      db.badwords = db.badwords.filter((x) => x !== w);
      store.saveGroups();
      return reply(t(lang, "badwordRemoved", w));
    }
    if (cmd === "badwordlist") {
      return reply(db.badwords.length ? db.badwords.join(", ") : t(lang, "badwordEmpty"));
    }

    // --- WELCOME / GOODBYE ---
    if (cmd === "setwelcome") {
      if (!text) return reply("Usage: .setwelcome Byenvini @user nan @group !");
      db.welcome = text;
      db.settings.welcome = true;
      store.saveGroups();
      return reply(t(lang, "welcomeSaved"));
    }
    if (cmd === "resetwelcome") {
      db.welcome = "";
      store.saveGroups();
      return reply(t(lang, "welcomeSaved"));
    }
    if (cmd === "setgoodbye") {
      if (!text) return reply("Usage: .setgoodbye Orevwa @user !");
      db.goodbye = text;
      db.settings.goodbye = true;
      store.saveGroups();
      return reply(t(lang, "goodbyeSaved"));
    }
    if (cmd === "resetgoodbye") {
      db.goodbye = "";
      store.saveGroups();
      return reply(t(lang, "goodbyeSaved"));
    }
    if (cmd === "testwelcome") {
      const msg = (db.welcome || t(lang, "defaultWelcome"))
        .replace(/@user/g, `@${jidDigits(sender)}`)
        .replace(/@group/g, meta?.subject || "Group");
      return sock.sendMessage(from, { text: msg, mentions: [sender] }, { quoted: m });
    }
    if (cmd === "testgoodbye") {
      const msg = (db.goodbye || t(lang, "defaultGoodbye"))
        .replace(/@user/g, `@${jidDigits(sender)}`)
        .replace(/@group/g, meta?.subject || "Group");
      return sock.sendMessage(from, { text: msg, mentions: [sender] }, { quoted: m });
    }
    if (cmd === "welcomestatus") {
      const lines = [
        `welcome: ${db.settings.welcome ? "ON ✅" : "OFF ❌"}`,
        `goodbye: ${db.settings.goodbye ? "ON ✅" : "OFF ❌"}`,
        `promotenotice: ${db.settings.promotenotice ? "ON ✅" : "OFF ❌"}`,
        `demotenotice: ${db.settings.demotenotice ? "ON ✅" : "OFF ❌"}`,
      ];
      return reply(lines.join("\n"));
    }

    // --- SECURITY ---
    if (cmd === "lockdown") {
      await sock.groupSettingUpdate(from, "announcement");
      db.settings.antilink = true;
      db.settings.antispam = true;
      store.saveGroups();
      return reply("LOCKDOWN ON ✅ (group closed + antilink + antispam)");
    }
    if (cmd === "unlockdown") {
      await sock.groupSettingUpdate(from, "not_announcement");
      db.settings.antilink = false;
      db.settings.antispam = false;
      store.saveGroups();
      return reply("LOCKDOWN OFF ✅");
    }
    if (cmd === "securitystatus") {
      const keys = ["antilink", "antilinkgc", "antibadword", "antispam", "antiviewonce", "antidelete", "antitag", "antilongtext", "antimention", "antiforward", "antimedia", "antisticker", "antiaudio", "antivideo", "antiimage", "antidoc"];
      return reply(keys.map((k) => `${k}: ${db.settings[k] ? "ON ✅" : "OFF ❌"}`).join("\n"));
    }

    // --- TAG & ANNOUNCE ---
    if (cmd === "tagall" || cmd === "everyone") {
      const mentions = meta.participants.map((p) => p.id);
      const header = text || "📢";
      return sock.sendMessage(from, { text: `${header}\n\n${mentions.map((x) => `@${jidDigits(x)}`).join(" ")}`, mentions }, { quoted: m });
    }
    if (cmd === "hidetag") {
      const mentions = meta.participants.map((p) => p.id);
      return sock.sendMessage(from, { text: text || "📢", mentions }, { quoted: m });
    }
    if (cmd === "tagadmins") {
      const mentions = meta.participants.filter(isParticipantAdmin).map((p) => p.id);
      return sock.sendMessage(from, { text: `${text || "Admins"}\n\n${mentions.map((x) => `@${jidDigits(x)}`).join(" ")}`, mentions }, { quoted: m });
    }
    if (cmd === "tagnonadmins") {
      const mentions = meta.participants.filter((p) => !isParticipantAdmin(p)).map((p) => p.id);
      if (!mentions.length) return reply("No non-admins found");
      return sock.sendMessage(from, { text: `${text || "Members"}\n\n${mentions.map((x) => `@${jidDigits(x)}`).join(" ")}`, mentions }, { quoted: m });
    }
    if (cmd === "tagrandom") {
      const picked = pickRandom(meta.participants).id;
      return sock.sendMessage(from, { text: `${text || "🎲"} @${jidDigits(picked)}`, mentions: [picked] }, { quoted: m });
    }
    if (cmd === "tagmods") {
      if (!db.mods.length) return reply("No mods added (.addmod @user)");
      return sock.sendMessage(from, { text: `${text || "Mods"}\n\n${db.mods.map((x) => `@${jidDigits(x)}`).join(" ")}`, mentions: db.mods }, { quoted: m });
    }
    if (cmd === "addvip") {
      if (!target) return reply(t(lang, "needTarget"));
      if (!db.vips.includes(target)) db.vips.push(target);
      store.saveGroups();
      return reply(`VIP added: @${jidDigits(target)} ✅`);
    }
    if (cmd === "tagvip") {
      if (!db.vips.length) return reply("No VIPs added (.addvip @user)");
      return sock.sendMessage(from, { text: `${text || "VIP"}\n\n${db.vips.map((x) => `@${jidDigits(x)}`).join(" ")}`, mentions: db.vips }, { quoted: m });
    }
    if (cmd === "setannounce") {
      if (!text) return reply("Usage: .setannounce [message]");
      db.announceText = text;
      store.saveGroups();
      return reply("Announcement saved ✅");
    }
    if (cmd === "annonce") {
      const body = text || db.announceText;
      if (!body) return reply("Usage: .annonce [message]");
      const mentions = meta.participants.map((p) => p.id);
      return sock.sendMessage(from, { text: `📢 *ANNONCE*\n\n${body}`, mentions }, { quoted: m });
    }
    if (cmd === "pin" || cmd === "unpin") {
      const stanzaId = ctxInfo?.stanzaId;
      if (!stanzaId) return reply(t(lang, "needQuote"));
      await sock.sendMessage(from, {
        pin: { remoteJid: from, id: stanzaId, fromMe: false, participant: ctxInfo.participant },
        type: cmd === "pin" ? 1 : 2,
        time: 604800,
      });
      return reply(cmd === "pin" ? "Message pinned ✅" : "Message unpinned ✅");
    }
    if (cmd === "reminder") {
      const durMs = parseDurationMs(args[0]);
      const msgText = args.slice(1).join(" ");
      if (!durMs || !msgText) return reply("Usage: .reminder 5m [message]");
      const timer = setTimeout(() => {
        sock.sendMessage(from, { text: t(lang, "reminderFire", msgText), mentions: [sender] }).catch(() => {});
        activeTimers.delete(timer);
      }, durMs);
      activeTimers.add(timer);
      return reply(t(lang, "reminderSet", args[0], msgText));
    }

    // --- VOTE & GAMES ---
    if (cmd === "poll" || cmd === "vote") {
      const parts = text.split("|").map((s) => s.trim()).filter(Boolean);
      if (parts.length < 3) return reply("Usage: .poll Question | Option 1 | Option 2");
      return sock.sendMessage(from, {
        poll: { name: parts[0], values: parts.slice(1, 13), selectableCount: 1 },
      }, { quoted: m });
    }
    if (cmd === "yesno") {
      if (!text) return reply("Usage: .yesno [question]");
      return sock.sendMessage(from, {
        poll: { name: text, values: ["Yes ✅", "No ❌"], selectableCount: 1 },
      }, { quoted: m });
    }
    if (cmd === "wyr") return reply(pickRandom(WYR_LIST));
    if (cmd === "truth") return reply(pickRandom(TRUTHS[lang] || TRUTHS.ht));
    if (cmd === "dare") return reply(pickRandom(DARES[lang] || DARES.ht));
    if (cmd === "truthordare") {
      const pool = Math.random() < 0.5 ? (TRUTHS[lang] || TRUTHS.ht) : (DARES[lang] || DARES.ht);
      return reply(pickRandom(pool));
    }
    if (cmd === "quiz" || cmd === "trivia") {
      const item = pickRandom(TRIVIA);
      return sock.sendMessage(from, {
        poll: { name: `❓ ${item.q}`, values: item.opts, selectableCount: 1 },
      }, { quoted: m });
    }
    if (cmd === "guessnumber") {
      const guess = Number.parseInt(args[0], 10);
      if (!secretNumbers.has(from)) {
        secretNumbers.set(from, Math.floor(Math.random() * 10) + 1);
      }
      if (!guess || guess < 1 || guess > 10) return reply("Usage: .guessnumber [1-10]");
      const secret = secretNumbers.get(from);
      if (guess === secret) {
        secretNumbers.delete(from);
        return reply(`🎉 Correct! (${secret}) ✅`);
      }
      return reply(guess < secret ? "⬆️ Higher!" : "⬇️ Lower!");
    }
  } catch (err) {
    console.log("CMD ERROR:", err);
    return reply(t(lang, "cmdFailed", err?.message || "Unknown error"));
  }

  return false;
}

module.exports = {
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
};
