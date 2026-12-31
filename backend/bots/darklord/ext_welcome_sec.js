const {
  L,
  jidDigits,
  ensureGroupObj,
  saveGroupObj,
  parseOnOff,
  getGroupMeta,
  isSenderAdmin,
  requireGroupReply,
} = require("./ext_helpers");

// 89 real welcomemenu commands (11 existing + 89 = 100)
const WELCOME_TOGGLES = [
  "welcomemention", "goodbyemention", "welcomeimage", "goodbyeimage",
  "welcomebutton", "goodbyebutton", "welcomedm", "goodbyedm",
  "welcomegroupname", "goodbyegroupname", "welcomemembercount", "goodbyemembercount",
  "welcomerules", "goodbyedate", "welcometime", "autowelcome", "autogoodbye",
  "joinlog", "leavelog", "welcomepreview",
];

const WELCOME_SETTERS = {
  setwelcometitle: "welcomeTitle",
  setgoodbyetitle: "goodbyeTitle",
  setwelcomefooter: "welcomeFooter",
  setgoodbyefooter: "goodbyeFooter",
  setwelcomeemoji: "welcomeEmoji",
  setgoodbyeemoji: "goodbyeEmoji",
  setwelcomebanner: "welcomeBanner",
  setgoodbyebanner: "goodbyeBanner",
  setwelcomecolor: "welcomeColor",
  setgoodbyecolor: "goodbyeColor",
  setjoinmsg: "joinMsg",
  setleavemsg: "leaveMsg",
  setpromotemsg: "promoteMsg",
  setdemotemsg: "demoteMsg",
  setkickmsg: "kickMsg",
  setbanmsg: "banMsg",
  setreturnmsg: "returnMsg",
  setfirstjoinmsg: "firstJoinMsg",
};

const WELCOME_PRESETS = {
  presetclassic: ["Byenveni @user nan @group!", "Orevwa @user!"],
  presetvip: ["👑 VIP Welcome @user nan @group! Profite espas la.", "👑 Orevwa VIP @user."],
  presetdark: ["🖤 Shadow gate louvri pou @user nan @group.", "🖤 @user kite lonbraj @group la."],
  presetroyal: ["🏰 Salitasyon wayal pou @user nan @group!", "🏰 @user kite wayòm @group la."],
  presetfriendly: ["😊 Salut @user! Nou kontan wè w nan @group!", "👋 N a wè @user!"],
  presetminimal: ["+@user → @group", "-@user ← @group"],
  presetneon: ["⚡ @user konekte nan @group!", "⚡ @user dekonekte."],
  presetgold: ["✨ Byenveni lò @user nan @group!", "✨ Mèsi @user."],
  presethaiti: ["🇭🇹 Onè respè @user! Byenveni nan @group!", "🇭🇹 Kenbe la @user!"],
  presetclean: ["Welcome @user — @group.", "Goodbye @user."],
  presetemoji: ["🎉🥳 @user → @group 🎊🔥", "👋😢 @user ← @group"],
  presetformal: ["Bonjou @user, byenveni ofisyèlman nan @group.", "Mèsi pou patisipasyon w @user."],
  presetgamer: ["🎮 Player @user joined @group!", "🎮 Player @user left @group."],
  presetmusic: ["🎵 Drop the beat! @user rive nan @group!", "🎵 Fade out pou @user."],
  presetchill: ["🌴 Relax epi byenveni @user nan @group.", "🌴 Take care @user."],
  presetstrict: ["⚠️ @user, li .rules anvan w poste nan @group.", "ℹ️ @user sòti nan @group."],
};

const WELCOME_SHOW_MAP = {
  showwelcome: ["welcome", "welcomeRoot"],
  showgoodbye: ["goodbye", "goodbyeRoot"],
  showwelcometitle: ["welcomeTitle", "ext"],
  showgoodbyetitle: ["goodbyeTitle", "ext"],
  showwelcomefooter: ["welcomeFooter", "ext"],
  showgoodbyefooter: ["goodbyeFooter", "ext"],
  showjoinmsg: ["joinMsg", "ext"],
  showleavemsg: ["leaveMsg", "ext"],
  showpromotemsg: ["promoteMsg", "ext"],
  showdemotemsg: ["demoteMsg", "ext"],
  showkickmsg: ["kickMsg", "ext"],
  showbanmsg: ["banMsg", "ext"],
  showreturnmsg: ["returnMsg", "ext"],
  showfirstjoinmsg: ["firstJoinMsg", "ext"],
};

const WELCOME_MISC_CMDS = [
  "testpromote", "testdemote", "testkick", "testban",
  "welcomestats", "joincount", "leavecount", "recentjoins", "recentleaves",
  "clearjoinlog", "clearleavelog", "welcomevars", "welcomehelp",
  "resetwelcometitle", "resetgoodbyetitle", "resetwelcomefooter", "resetgoodbyefooter",
  "resetallwelcome", "setwelcomeheader", "setgoodbyeheader", "welcomecooldown",
];

const EXT_WELCOME_LIST = [
  ...WELCOME_TOGGLES,
  ...Object.keys(WELCOME_SETTERS),
  ...Object.keys(WELCOME_PRESETS),
  ...Object.keys(WELCOME_SHOW_MAP),
  ...WELCOME_MISC_CMDS,
];

// 91 real securitymenu commands (9 existing + 91 = 100)
const SEC_TOGGLES = [
  "antibotadd", "antijoinspam", "antinamechange", "antidescchange", "antippchange",
  "antisettingschange", "antilinkpreview", "antiscamlink", "antiphishing", "antimalware",
  "antivcard", "antilive", "antistatus", "antigift", "antipromo", "antibet", "antiadult",
  "antigore", "antiraid", "antihijack", "antipromote", "antidemote", "antikick",
  "antibypass", "antifake", "antivoip", "antinonlocal", "antiduplicate",
];

const SEC_LIMITS = {
  seclevel: ["level", 1, 5],
  setraidlimit: ["raidLimit", 2, 100],
  setraidsec: ["raidSec", 5, 300],
  setjoinlimit: ["joinLimit", 2, 50],
  setjoinsec: ["joinSec", 5, 300],
  setmaxwarnssec: ["maxWarnsSec", 1, 20],
  setlockdowndur: ["lockdownMin", 1, 1440],
  setminaccdays: ["minAccDays", 0, 365],
  setmaxdupe: ["maxDupe", 1, 20],
  setmaxlinks: ["maxLinks", 0, 50],
  setmaxmsgsec: ["maxMsgSec", 1, 30],
  setmaxedits: ["maxEdits", 1, 30],
  setmaxdeletes: ["maxDeletes", 1, 30],
  setmaxrequests: ["maxRequests", 1, 200],
};

const SEC_LIST_CMDS = [
  "allowdomain", "disallowdomain", "domainlist", "cleardomains",
  "blockcountry", "unblockcountry", "countrylist", "clearcountries",
  "allowuser", "disallowuser", "allowlist", "clearallow",
  "trustuser", "untrustuser", "trustlist", "cleartrust",
  "secwhitelist", "secunwhitelist", "secwhitelistshow", "secwhitelistclear",
];

const SEC_AUDIT_CMDS = [
  "secscore", "secaudit", "secbackup", "secrestore", "secreset", "secalert",
  "secpanic", "secunpanic", "secfreeze", "secunfreeze", "secshieldon", "secshieldoff",
  "seclog", "clearseclog", "seccount", "secwarnings", "secreport", "threatlevel",
  "checkurl", "checkdomain", "checkphone", "checkspam", "checktext", "checkcaps",
  "checkmentions", "secrules", "secconfig", "secmodes", "sechelp",
];

const EXT_SEC_LIST = [
  ...SEC_TOGGLES,
  ...Object.keys(SEC_LIMITS),
  ...SEC_LIST_CMDS,
  ...SEC_AUDIT_CMDS,
];

function isAdm(ctx, meta) {
  return ctx.isOwner(ctx.sender) || isSenderAdmin(meta, ctx.sender);
}

function addSecLog(store, from, msg) {
  const sl = ensureGroupObj(store, from, "secLogs");
  if (!Array.isArray(sl.entries)) sl.entries = [];
  sl.entries.push(`[${new Date().toISOString().slice(11, 19)}] ${msg}`);
  if (sl.entries.length > 50) sl.entries.shift();
  saveGroupObj(store);
}

async function handleExtWelcome(ctx) {
  if (!requireGroupReply(ctx)) return;
  const { cmd, text, from, sender, reply, store, lang } = ctx;
  const meta = await getGroupMeta(ctx);
  const g = store.getGroup(from);
  const adm = isAdm(ctx, meta);
  const wFlags = ensureGroupObj(store, from, "welcomeFlags");
  const wExt = ensureGroupObj(store, from, "welcomeExt");
  const wStats = ensureGroupObj(store, from, "welcomeStats");
  const groupName = meta?.subject || "Group";
  const meTag = `@${jidDigits(sender)}`;

  if (WELCOME_TOGGLES.includes(cmd)) {
    if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const next = parseOnOff(text, wFlags[cmd]);
    wFlags[cmd] = next;
    saveGroupObj(store);
    return reply(`👋 *${cmd}*: ${next ? "ON ✅" : "OFF ❌"}`);
  }

  if (WELCOME_SETTERS[cmd]) {
    if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    if (!text) return reply(L(lang, `Itilize: .${cmd} [tèks]`, `Utilisation : .${cmd} [texte]`, `Usage: .${cmd} [text]`));
    wExt[WELCOME_SETTERS[cmd]] = text.slice(0, 600);
    saveGroupObj(store);
    return reply(`✅ *${cmd}* ${L(lang, "sove", "enregistré", "saved")}.`);
  }

  if (WELCOME_PRESETS[cmd]) {
    if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const [w, gb] = WELCOME_PRESETS[cmd];
    g.welcome = w;
    g.goodbye = gb;
    saveGroupObj(store);
    return reply(`🎨 *${cmd.toUpperCase()}*\nWelcome: ${w}\nGoodbye: ${gb}`);
  }

  if (WELCOME_SHOW_MAP[cmd]) {
    const [field, src] = WELCOME_SHOW_MAP[cmd];
    const val = src === "welcomeRoot" ? g.welcome : src === "goodbyeRoot" ? g.goodbye : wExt[field];
    return reply(val ? `📌 *${cmd}*\n${val}` : L(lang, "Pa gen mesaj defini.", "Aucun message défini.", "No message set."));
  }

  const fmt = (tpl, fallback) => (tpl || fallback).replace(/@user/g, meTag).replace(/@group/g, groupName);
  switch (cmd) {
    case "testpromote":
      return ctx.sock.sendMessage(from, { text: fmt(wExt.promoteMsg, "👑 @user promoted in @group!"), mentions: [sender] }, { quoted: ctx.m });
    case "testdemote":
      return ctx.sock.sendMessage(from, { text: fmt(wExt.demoteMsg, "⬇️ @user demoted in @group."), mentions: [sender] }, { quoted: ctx.m });
    case "testkick":
      return ctx.sock.sendMessage(from, { text: fmt(wExt.kickMsg, "👢 @user kicked from @group."), mentions: [sender] }, { quoted: ctx.m });
    case "testban":
      return ctx.sock.sendMessage(from, { text: fmt(wExt.banMsg, "🚫 @user banned from @group."), mentions: [sender] }, { quoted: ctx.m });
    case "welcomestats":
      return reply(`📊 *WELCOME STATS*\nJoins: ${wStats.joins || 0}\nLeaves: ${wStats.leaves || 0}\nActive flags: ${Object.values(wFlags).filter(Boolean).length}/${WELCOME_TOGGLES.length}`);
    case "joincount": return reply(`📥 Joins: ${wStats.joins || 0}`);
    case "leavecount": return reply(`📤 Leaves: ${wStats.leaves || 0}`);
    case "recentjoins": return reply(`📥 ${(wStats.recentJoins || []).slice(-10).join("\n") || "-"}`);
    case "recentleaves": return reply(`📤 ${(wStats.recentLeaves || []).slice(-10).join("\n") || "-"}`);
    case "clearjoinlog":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      wStats.recentJoins = []; saveGroupObj(store);
      return reply(L(lang, "Join log efase ✅", "Log joins effacé ✅", "Join log cleared ✅"));
    case "clearleavelog":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      wStats.recentLeaves = []; saveGroupObj(store);
      return reply(L(lang, "Leave log efase ✅", "Log leaves effacé ✅", "Leave log cleared ✅"));
    case "welcomevars":
      return reply(`📌 Variables: @user, @group\n${L(lang, "Itilize yo nan .setwelcome / .setgoodbye", "Utilisez-les dans .setwelcome / .setgoodbye", "Use them in .setwelcome / .setgoodbye")}`);
    case "welcomehelp":
      return reply(L(lang, "Sèvi ak .presetclassic, .setwelcome, .testwelcome, .welcomestats", "Utilisez .presetclassic, .setwelcome, .testwelcome, .welcomestats", "Use .presetclassic, .setwelcome, .testwelcome, .welcomestats"));
    case "resetwelcometitle": if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only.")); delete wExt.welcomeTitle; saveGroupObj(store); return reply("✅ Reset");
    case "resetgoodbyetitle": if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only.")); delete wExt.goodbyeTitle; saveGroupObj(store); return reply("✅ Reset");
    case "resetwelcomefooter": if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only.")); delete wExt.welcomeFooter; saveGroupObj(store); return reply("✅ Reset");
    case "resetgoodbyefooter": if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only.")); delete wExt.goodbyeFooter; saveGroupObj(store); return reply("✅ Reset");
    case "resetallwelcome":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.welcomeExt = {}; g.welcomeFlags = {}; saveGroupObj(store);
      return reply(L(lang, "Tout paramèt welcome reset ✅", "Tous les paramètres welcome réinitialisés ✅", "All welcome settings reset ✅"));
    case "setwelcomeheader":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      wExt.welcomeHeader = text.slice(0, 200); saveGroupObj(store);
      return reply(`✅ Header: ${wExt.welcomeHeader}`);
    case "setgoodbyeheader":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      wExt.goodbyeHeader = text.slice(0, 200); saveGroupObj(store);
      return reply(`✅ Header: ${wExt.goodbyeHeader}`);
    case "welcomecooldown": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const n = Math.max(0, Math.min(300, Math.floor(Number(text) || 0)));
      wExt.cooldownSec = n; saveGroupObj(store);
      return reply(`⏱ Cooldown: ${n}s`);
    }
    default: return reply("OK");
  }
}

async function handleExtSec(ctx) {
  if (!requireGroupReply(ctx)) return;
  const { cmd, text, from, reply, store, lang } = ctx;
  const meta = await getGroupMeta(ctx);
  const g = store.getGroup(from);
  const adm = isAdm(ctx, meta);
  const sFlags = ensureGroupObj(store, from, "secFlags");
  const sLimits = ensureGroupObj(store, from, "secLimits");
  const sLists = ensureGroupObj(store, from, "secLists");
  const sLogs = ensureGroupObj(store, from, "secLogs");

  if (SEC_TOGGLES.includes(cmd)) {
    if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const next = parseOnOff(text, sFlags[cmd]);
    sFlags[cmd] = next;
    saveGroupObj(store);
    addSecLog(store, from, `${cmd}=${next ? "ON" : "OFF"}`);
    return reply(`🔐 *${cmd}*: ${next ? "ON ✅" : "OFF ❌"}`);
  }

  if (SEC_LIMITS[cmd]) {
    const [key, min, max] = SEC_LIMITS[cmd];
    if (!text) return reply(`🔐 *${cmd}*: ${sLimits[key] ?? "default"} (${min}-${max})`);
    if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const n = Math.floor(Number(text));
    if (!Number.isFinite(n) || n < min || n > max) {
      return reply(L(lang, `Ant ${min} ak ${max}.`, `Entre ${min} et ${max}.`, `Between ${min} and ${max}.`));
    }
    sLimits[key] = n;
    saveGroupObj(store);
    addSecLog(store, from, `${cmd}=${n}`);
    return reply(`✅ *${cmd}* = ${n}`);
  }

  const listOp = (bucket, op, label) => {
    if (!Array.isArray(sLists[bucket])) sLists[bucket] = [];
    if (op === "list") return reply(`📋 *${label}*\n${sLists[bucket].map((x) => `• ${x}`).join("\n") || "-"}`);
    if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    if (op === "clear") { sLists[bucket] = []; saveGroupObj(store); return reply(`🗑️ ${label} cleared ✅`); }
    const val = text.trim().toLowerCase();
    if (!val) return reply(L(lang, `Itilize: .${cmd} [valè]`, `Utilisation : .${cmd} [valeur]`, `Usage: .${cmd} [value]`));
    if (op === "add") {
      if (!sLists[bucket].includes(val)) sLists[bucket].push(val);
      saveGroupObj(store); addSecLog(store, from, `${cmd}:${val}`);
      return reply(`✅ ${val} → ${label}`);
    }
    sLists[bucket] = sLists[bucket].filter((x) => x !== val);
    saveGroupObj(store);
    return reply(`🗑️ ${val} ← ${label}`);
  };

  if (cmd === "allowdomain") return listOp("domains", "add", "DOMAINS");
  if (cmd === "disallowdomain") return listOp("domains", "del", "DOMAINS");
  if (cmd === "domainlist") return listOp("domains", "list", "DOMAINS");
  if (cmd === "cleardomains") return listOp("domains", "clear", "DOMAINS");
  if (cmd === "blockcountry") return listOp("countries", "add", "BLOCKED COUNTRIES");
  if (cmd === "unblockcountry") return listOp("countries", "del", "BLOCKED COUNTRIES");
  if (cmd === "countrylist") return listOp("countries", "list", "BLOCKED COUNTRIES");
  if (cmd === "clearcountries") return listOp("countries", "clear", "BLOCKED COUNTRIES");
  if (cmd === "allowuser") return listOp("allowUsers", "add", "ALLOW USERS");
  if (cmd === "disallowuser") return listOp("allowUsers", "del", "ALLOW USERS");
  if (cmd === "allowlist") return listOp("allowUsers", "list", "ALLOW USERS");
  if (cmd === "clearallow") return listOp("allowUsers", "clear", "ALLOW USERS");
  if (cmd === "trustuser") return listOp("trustUsers", "add", "TRUSTED");
  if (cmd === "untrustuser") return listOp("trustUsers", "del", "TRUSTED");
  if (cmd === "trustlist") return listOp("trustUsers", "list", "TRUSTED");
  if (cmd === "cleartrust") return listOp("trustUsers", "clear", "TRUSTED");
  if (cmd === "secwhitelist") return listOp("secWhitelist", "add", "SEC WHITELIST");
  if (cmd === "secunwhitelist") return listOp("secWhitelist", "del", "SEC WHITELIST");
  if (cmd === "secwhitelistshow") return listOp("secWhitelist", "list", "SEC WHITELIST");
  if (cmd === "secwhitelistclear") return listOp("secWhitelist", "clear", "SEC WHITELIST");

  const onCount = Object.values(sFlags).filter(Boolean).length;
  const baseOn = Object.values(g.settings || {}).filter(Boolean).length;
  switch (cmd) {
    case "secscore": {
      const score = Math.min(100, Math.round(((onCount + baseOn) / (SEC_TOGGLES.length + 8)) * 100));
      return reply(`🛡️ *SECURITY SCORE*: *${score}/100*`);
    }
    case "secaudit":
      return reply(`🔍 *AUDIT*\nShields ON: ${onCount}/${SEC_TOGGLES.length}\nLevel: ${sLimits.level || 1}/5\nPanic: ${sFlags.panic ? "ON" : "OFF"}\nFreeze: ${sFlags.freeze ? "ON" : "OFF"}`);
    case "secbackup":
      g.secBackup = JSON.stringify({ secFlags: sFlags, secLimits: sLimits, secLists: sLists });
      saveGroupObj(store);
      return reply(L(lang, "Backup sekirite sove ✅", "Sauvegarde sécurité créée ✅", "Security backup saved ✅"));
    case "secrestore": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      if (!g.secBackup) return reply(L(lang, "Pa gen backup sekirite.", "Aucune sauvegarde.", "No security backup."));
      const parsed = JSON.parse(g.secBackup);
      g.secFlags = parsed.secFlags || {}; g.secLimits = parsed.secLimits || {}; g.secLists = parsed.secLists || {};
      saveGroupObj(store);
      return reply(L(lang, "Backup sekirite restore ✅", "Sécurité restaurée ✅", "Security backup restored ✅"));
    }
    case "secreset":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.secFlags = {}; g.secLimits = {}; g.secLists = {}; saveGroupObj(store);
      return reply(L(lang, "Sekirite reset ✅", "Sécurité réinitialisée ✅", "Security reset ✅"));
    case "secalert":
      addSecLog(store, from, `ALERT: ${text || "Manual"}`);
      return reply(`🚨 *SECURITY ALERT*\n${text || L(lang, "Veye gwoup la!", "Surveillez le groupe !", "Watch the group!")}`);
    case "secpanic":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      sFlags.panic = true; g.settings.antilink = true; g.settings.antispam = true; saveGroupObj(store);
      return reply("🚨 *PANIC MODE ON* — Shield active!");
    case "secunpanic":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      sFlags.panic = false; saveGroupObj(store);
      return reply("✅ *PANIC MODE OFF*");
    case "secfreeze":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      sFlags.freeze = true; saveGroupObj(store);
      return reply("🧊 *GROUP FREEZE ON*");
    case "secunfreeze":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      sFlags.freeze = false; saveGroupObj(store);
      return reply("🔥 *GROUP FREEZE OFF*");
    case "secshieldon":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      for (const k of SEC_TOGGLES) sFlags[k] = true;
      saveGroupObj(store);
      return reply(`🛡️ ${SEC_TOGGLES.length} shields ON ✅`);
    case "secshieldoff":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      for (const k of SEC_TOGGLES) sFlags[k] = false;
      saveGroupObj(store);
      return reply(`🛡️ ${SEC_TOGGLES.length} shields OFF ❌`);
    case "seclog": return reply(`📝 *SEC LOG*\n${(sLogs.entries || []).slice(-12).join("\n") || "-"}`);
    case "clearseclog":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      sLogs.entries = []; saveGroupObj(store);
      return reply(L(lang, "Sec log efase ✅", "Log sécurité effacé ✅", "Security log cleared ✅"));
    case "seccount": return reply(`🔐 Active shields: ${onCount}/${SEC_TOGGLES.length}`);
    case "secwarnings": return reply(`⚠️ Warned users: ${Object.keys(g.warns || {}).length}`);
    case "secreport": return reply(`📋 Shields: ${onCount} | Bans: ${(g.bans || []).length} | Logs: ${(sLogs.entries || []).length}`);
    case "threatlevel": {
      const lvl = sFlags.panic ? "CRITICAL 🔴" : onCount >= 15 ? "LOW 🟢" : onCount >= 5 ? "MEDIUM 🟡" : "ELEVATED 🟠";
      return reply(`⚠️ Threat Level: *${lvl}*`);
    }
    case "checkurl": {
      const suspicious = /(bit\.ly|tinyurl|free-|nitro|gift|crypto|claim|login|verify)/i.test(text);
      return reply(text ? `🔗 ${suspicious ? "⚠️ Suspicious" : "✅ Looks clean"}: ${text}` : "Usage: .checkurl [url]");
    }
    case "checkdomain": {
      const d = text.replace(/^https?:\/\//i, "").split("/")[0];
      return reply(d ? `🌐 Domain: *${d}*` : "Usage: .checkdomain [url]");
    }
    case "checkphone": {
      const dig = text.replace(/\D/g, "");
      return reply(dig ? `📞 Digits: ${dig.length} | Valid: ${dig.length >= 8 && dig.length <= 15 ? "✅" : "❌"}` : "Usage: .checkphone [num]");
    }
    case "checkspam": {
      const hits = (text.match(/(https?:\/\/|chat\.whatsapp\.com|t\.me|free|win|bonus)/gi) || []).length;
      return reply(`🧪 Spam score: *${Math.min(100, hits * 25)}%*`);
    }
    case "checktext":
      return reply(`📊 Len: ${text.length} | Words: ${text.trim() ? text.trim().split(/\s+/).length : 0} | Links: ${(text.match(/https?:\/\//gi) || []).length}`);
    case "checkcaps": {
      const letters = (text.match(/[A-Za-z]/g) || []).length || 1;
      const upper = (text.match(/[A-Z]/g) || []).length;
      return reply(`🔠 Caps: ${Math.round((upper / letters) * 100)}%`);
    }
    case "checkmentions":
      return reply(`@ Mentions: ${(text.match(/@\w+/g) || []).length}`);
    case "secrules":
      return reply(g.rules || L(lang, "Pa gen règ defini.", "Aucune règle définie.", "No rules set."));
    case "secconfig":
      return reply(`⚙️ Level: ${sLimits.level || 1} | RaidLimit: ${sLimits.raidLimit || "default"} | JoinLimit: ${sLimits.joinLimit || "default"}`);
    case "secmodes":
      return reply("🛡️ Modes: 1=Basic, 2=Standard, 3=Strict, 4=Lockdown, 5=Paranoid (.seclevel 1-5)");
    case "sechelp":
      return reply(L(lang, "Sèvi ak .secaudit, .secscore, .secshieldon, .secpanic, .checkurl", "Utilisez .secaudit, .secscore, .secshieldon, .secpanic, .checkurl", "Use .secaudit, .secscore, .secshieldon, .secpanic, .checkurl"));
    default: return reply("OK");
  }
}

module.exports = {
  EXT_WELCOME_LIST,
  EXT_SEC_LIST,
  handleExtWelcome,
  handleExtSec,
};
