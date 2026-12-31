const {
  L,
  jidDigits,
  ensureGroupObj,
  saveGroupObj,
  parseOnOff,
  getTargetJid,
  getGroupMeta,
  isSenderAdmin,
  requireGroupReply,
} = require("./ext_helpers");

// 71 real groupmenu commands (29 existing + 71 = 100)
const GROUP_INFO_CMDS = [
  "gcinfo", "gcid", "gcowner", "gcreated", "gccount", "admincount",
  "membercount", "adminlist", "memberlist", "modlist", "gcstats", "gclang",
  "gcprefix", "gcbanner", "gcstatus", "gcrequestcount",
];

const GROUP_META_MAP = {
  setgctag: ["tag", true], getgctag: ["tag", false],
  setgctopic: ["topic", true], getgctopic: ["topic", false],
  setgclink: ["customLink", true], setgcbanner: ["banner", true],
  setgctimezone: ["timezone", true], getgctimezone: ["timezone", false],
  setgcemail: ["email", true], getgcemail: ["email", false],
  setgcwebsite: ["website", true], getgcwebsite: ["website", false],
  setgcage: ["minAge", true],
  setgclocation: ["location", true], getgclocation: ["location", false],
  setgcnote: ["note", true], getgcnote: ["note", false],
  cleargcnotes: ["clearNotes", false],
};

const GROUP_NOTES_CMDS = [
  "addnote", "delnote", "listnotes", "getnote",
  "addfaq", "delfaq", "listfaq", "getfaq",
  "addgcrule", "delgcrule",
];

const GROUP_TOGGLES = [
  "gcopenlog", "gccloselog", "gclockrules", "gcpubliclink", "gcallowinvite",
  "gcrestrictedit", "gcrestrictsend", "gcautoapprove", "gcautodecline",
  "gchidemembers", "gcshowmods", "gcshowurl", "gcallowpolls", "gcallowvoice",
  "gcallowgames", "gcautopin", "gceventlog",
];

const GROUP_PROFILE_CMDS = [
  "addbio", "getbio", "delbio", "listbios",
  "addnick", "getnick", "delnick", "listnicks",
  "whoami", "myrole",
];

const EXT_GROUP_LIST = [
  ...GROUP_INFO_CMDS,
  ...Object.keys(GROUP_META_MAP),
  ...GROUP_NOTES_CMDS,
  ...GROUP_TOGGLES,
  ...GROUP_PROFILE_CMDS,
];

// 74 real moderationmenu commands (26 existing + 74 = 100)
const MOD_TOGGLES = [
  "anticaps", "antiemoji", "antirepeat", "antinumber", "antiinvite",
  "antipornword", "antiscam", "antiurlshort", "antitelegram", "antidiscord",
  "antiyoutube", "antitiktok", "antiinsta", "antifb", "antitwitter",
  "anticrypto", "antibot", "antiflood", "antizalgo", "antiarabic",
  "antirussian", "antichinese", "antipdf", "antizip", "antiapk",
  "anticontact", "antilocation", "antipoll",
];

const MOD_LIMITS = {
  setmaxcaps: ["maxCaps", 1, 100],
  setmaxemoji: ["maxEmoji", 1, 100],
  setmaxlines: ["maxLines", 1, 200],
  setmaxchars: ["maxChars", 50, 10000],
  setmaxmentions: ["maxMentions", 1, 100],
  setmaxforwards: ["maxForwards", 1, 50],
  setspamlimit: ["spamLimit", 2, 50],
  setspamwindow: ["spamWindowSec", 2, 120],
  setmutetime: ["defaultMuteMin", 1, 1440],
  setbantime: ["defaultBanHours", 1, 720],
  setfloodlimit: ["floodLimit", 2, 40],
  setfloodsec: ["floodSec", 2, 60],
};

const MOD_ACTION_CMDS = [
  "warnaction", "linkaction", "spamaction", "badwordaction", "capsaction", "floodaction",
  "resetmodcfg", "modstatus", "modreport", "topwarns", "clearwarns", "clearmutes",
  "clearbans", "clearbadwords", "whitelistword", "unwhitelistword",
];

const MOD_CASE_CMDS = [
  "addstrike", "delstrike", "strikelist", "clearstrikes",
  "warninfo", "setwarnreason",
  "addexempt", "delexempt", "exemptlist", "clearexempt",
  "modlog", "clearmodlog",
  "lockmedia", "unlockmedia", "locktext", "unlocktext", "locklinks", "unlocklinks",
];

const EXT_MOD_LIST = [
  ...MOD_TOGGLES,
  ...Object.keys(MOD_LIMITS),
  ...MOD_ACTION_CMDS,
  ...MOD_CASE_CMDS,
];

function checkAdminOrOwner(ctx, meta) {
  return ctx.isOwner(ctx.sender) || isSenderAdmin(meta, ctx.sender);
}

function addModLog(store, from, text) {
  const logs = ensureGroupObj(store, from, "modLogs");
  if (!Array.isArray(logs.entries)) logs.entries = [];
  logs.entries.push(`[${new Date().toISOString().slice(11, 19)}] ${text}`);
  if (logs.entries.length > 50) logs.entries.shift();
  saveGroupObj(store);
}

async function handleExtGroup(ctx) {
  if (!requireGroupReply(ctx)) return;
  const { cmd, text, args, from, sender, reply, store, lang } = ctx;
  const meta = await getGroupMeta(ctx);
  const g = store.getGroup(from);
  const isAdmin = checkAdminOrOwner(ctx, meta);
  const participants = meta?.participants || [];
  const admins = participants.filter((p) => p.admin === "admin" || p.admin === "superadmin");

  if (GROUP_INFO_CMDS.includes(cmd)) {
    const ext = ensureGroupObj(store, from, "gcMeta");
    switch (cmd) {
      case "gcinfo":
        return reply(
          `👥 *${meta?.subject || "Group"}*\n` +
          `🆔 ${from}\n` +
          `👤 ${L(lang, "Manm", "Membres", "Members")}: ${participants.length}\n` +
          `🛡️ Admins: ${admins.length}\n` +
          `🌐 ${L(lang, "Lang", "Langue", "Lang")}: ${lang.toUpperCase()}\n` +
          `🔖 Prefix: ${g.prefix || store.getSettings().prefix || "."}\n` +
          (meta?.desc ? `📝 ${meta.desc.slice(0, 200)}` : "")
        );
      case "gcid": return reply(`🆔 ${from}`);
      case "gcowner": {
        const ownerJid = meta?.owner || admins.find((a) => a.admin === "superadmin")?.id || "";
        return ownerJid
          ? ctx.sock.sendMessage(from, { text: `👑 Owner: @${jidDigits(ownerJid)}`, mentions: [ownerJid] }, { quoted: ctx.m })
          : reply(L(lang, "Owner gwoup pa vizib.", "Propriétaire non visible.", "Group owner not visible."));
      }
      case "gcreated":
        return reply(meta?.creation ? `📅 ${new Date(meta.creation * 1000).toISOString().slice(0, 10)}` : "N/A");
      case "gccount":
      case "membercount":
        return reply(`👥 ${L(lang, "Total manm", "Total membres", "Total members")}: ${participants.length}`);
      case "admincount":
        return reply(`🛡️ Admins: ${admins.length}`);
      case "adminlist": {
        const lines = admins.map((a, i) => `${i + 1}. @${jidDigits(a.id)}`);
        return ctx.sock.sendMessage(
          from,
          { text: `🛡️ *ADMINS (${admins.length})*\n${lines.join("\n") || "-"}`, mentions: admins.map((a) => a.id) },
          { quoted: ctx.m },
        );
      }
      case "memberlist": {
        const shown = participants.slice(0, 60);
        const lines = shown.map((p, i) => `${i + 1}. @${jidDigits(p.id)}`);
        return ctx.sock.sendMessage(
          from,
          { text: `👥 *MEMBERS (${participants.length})*\n${lines.join("\n")}`, mentions: shown.map((p) => p.id) },
          { quoted: ctx.m },
        );
      }
      case "modlist": {
        const mods = g.mods || [];
        return reply(`🔧 *MODS (${mods.length})*\n${mods.map((m, i) => `${i + 1}. ${jidDigits(m)}`).join("\n") || "-"}`);
      }
      case "gcstats":
        return reply(
          `📊 *GROUP STATS*\n` +
          `👥 ${participants.length} | 🛡️ ${admins.length} | 🔧 ${(g.mods || []).length}\n` +
          `⚠️ Warns: ${Object.keys(g.warns || {}).length} | 🔇 Mutes: ${(g.mutes || []).length} | 🚫 Bans: ${(g.bans || []).length}\n` +
          `📝 Notes: ${Object.keys(g.notes || {}).length} | ❓ FAQ: ${Object.keys(g.faq || {}).length}`
        );
      case "gclang": return reply(`🌐 ${L(lang, "Lang gwoup la", "Langue du groupe", "Group language")}: *${lang.toUpperCase()}*`);
      case "gcprefix": return reply(`🔖 Prefix: *${g.prefix || store.getSettings().prefix || "."}*`);
      case "gcbanner": return reply(ext.banner || L(lang, "Pa gen banner defini. Sèvi ak .setgcbanner", "Aucune bannière définie.", "No banner set."));
      case "gcstatus":
        return reply(
          `⚙️ *GROUP STATUS*\n` +
          `📢 Announce: ${meta?.announce ? "ON" : "OFF"}\n` +
          `🔒 Restrict: ${meta?.restrict ? "ON" : "OFF"}\n` +
          `⏱ Slowmode: ${g.slowmode || 0}s\n` +
          `👋 Welcome: ${g.settings?.welcome ? "ON" : "OFF"}`
        );
      case "gcrequestcount": {
        try {
          const reqs = await ctx.sock.groupRequestParticipantsList(from);
          return reply(`📥 ${L(lang, "Demann an atant", "Demandes en attente", "Pending requests")}: ${reqs?.length || 0}`);
        } catch {
          return reply(L(lang, "Pa ka li demann yo (bot bezwen admin).", "Impossible de lire les demandes.", "Could not read join requests."));
        }
      }
      default: break;
    }
  }

  if (GROUP_META_MAP[cmd]) {
    const ext = ensureGroupObj(store, from, "gcMeta");
    const [key, isSetter] = GROUP_META_MAP[cmd];
    if (key === "clearNotes") {
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.notes = {};
      ext.note = "";
      saveGroupObj(store);
      return reply(L(lang, "Tout nòt gwoup la efase ✅", "Toutes les notes effacées ✅", "All group notes cleared ✅"));
    }
    if (isSetter) {
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      if (!text) return reply(L(lang, `Itilize: .${cmd} [tèks]`, `Utilisation : .${cmd} [texte]`, `Usage: .${cmd} [value]`));
      ext[key] = text.slice(0, 500);
      saveGroupObj(store);
      return reply(`✅ *${key}* ${L(lang, "sove", "enregistré", "saved")}: ${ext[key]}`);
    }
    return reply(ext[key] ? `📌 *${key}*: ${ext[key]}` : L(lang, `Pa gen ${key} defini.`, `Aucun ${key} défini.`, `No ${key} set.`));
  }

  if (GROUP_NOTES_CMDS.includes(cmd)) {
    const notes = ensureGroupObj(store, from, "notes");
    const faq = ensureGroupObj(store, from, "faq");
    const key = (args[0] || "").toLowerCase();
    const val = args.slice(1).join(" ");
    switch (cmd) {
      case "addnote":
        if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
        if (!key || !val) return reply(L(lang, "Itilize: .addnote [non] [tèks]", "Utilisation : .addnote [nom] [texte]", "Usage: .addnote [name] [text]"));
        notes[key] = val.slice(0, 600);
        saveGroupObj(store);
        return reply(`✅ Note *${key}* ${L(lang, "ajoute", "ajoutée", "added")}.`);
      case "delnote":
        if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
        delete notes[key];
        saveGroupObj(store);
        return reply(`🗑️ Note *${key}* ${L(lang, "efase", "supprimée", "deleted")}.`);
      case "listnotes":
        return reply(`📝 *NOTES*\n${Object.keys(notes).map((k) => `• ${k}`).join("\n") || L(lang, "Okenn nòt.", "Aucune note.", "No notes.")}`);
      case "getnote":
        return reply(notes[key] ? `📝 *${key}*\n${notes[key]}` : L(lang, "Nòt pa jwenn.", "Note introuvable.", "Note not found."));
      case "addfaq":
        if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
        if (!key || !val) return reply(L(lang, "Itilize: .addfaq [kle] [repons]", "Utilisation : .addfaq [clé] [réponse]", "Usage: .addfaq [key] [answer]"));
        faq[key] = val.slice(0, 600);
        saveGroupObj(store);
        return reply(`✅ FAQ *${key}* ${L(lang, "ajoute", "ajoutée", "added")}.`);
      case "delfaq":
        if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
        delete faq[key];
        saveGroupObj(store);
        return reply(`🗑️ FAQ *${key}* ${L(lang, "efase", "supprimée", "deleted")}.`);
      case "listfaq":
        return reply(`❓ *FAQ*\n${Object.keys(faq).map((k) => `• ${k}`).join("\n") || L(lang, "Okenn FAQ.", "Aucune FAQ.", "No FAQs.")}`);
      case "getfaq":
        return reply(faq[key] ? `❓ *${key}*\n${faq[key]}` : L(lang, "FAQ pa jwenn.", "FAQ introuvable.", "FAQ not found."));
      case "addgcrule": {
        if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
        if (!text) return reply(L(lang, "Itilize: .addgcrule [règ]", "Utilisation : .addgcrule [règle]", "Usage: .addgcrule [rule]"));
        const lines = g.rules ? g.rules.split("\n").filter(Boolean) : [];
        lines.push(`${lines.length + 1}. ${text}`);
        g.rules = lines.join("\n");
        saveGroupObj(store);
        return reply(`📜 ${L(lang, "Règ ajoute", "Règle ajoutée", "Rule added")} ✅\n${g.rules}`);
      }
      case "delgcrule": {
        if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
        const idx = parseInt(text, 10) - 1;
        const lines = g.rules ? g.rules.split("\n").filter(Boolean) : [];
        if (Number.isNaN(idx) || idx < 0 || idx >= lines.length) {
          return reply(L(lang, "Itilize: .delgcrule [nimewo]", "Utilisation : .delgcrule [numéro]", "Usage: .delgcrule [number]"));
        }
        lines.splice(idx, 1);
        g.rules = lines.map((l, i) => `${i + 1}. ${l.replace(/^\d+\.\s*/, "")}`).join("\n");
        saveGroupObj(store);
        return reply(`🗑️ ${L(lang, "Règ efase", "Règle supprimée", "Rule removed")} ✅`);
      }
      default: break;
    }
  }

  if (GROUP_TOGGLES.includes(cmd)) {
    if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const flags = ensureGroupObj(store, from, "gcFlags");
    const next = parseOnOff(text, flags[cmd]);
    flags[cmd] = next;
    saveGroupObj(store);
    return reply(`⚙️ *${cmd}*: ${next ? "ON ✅" : "OFF ❌"}`);
  }

  if (GROUP_PROFILE_CMDS.includes(cmd)) {
    const bios = ensureGroupObj(store, from, "memberBios");
    const nicks = ensureGroupObj(store, from, "memberNicks");
    const me = jidDigits(sender);
    const target = getTargetJid(ctx);
    const tDig = jidDigits(target);
    switch (cmd) {
      case "addbio":
        if (!text) return reply(L(lang, "Itilize: .addbio [bio]", "Utilisation : .addbio [bio]", "Usage: .addbio [bio]"));
        bios[me] = text.slice(0, 200);
        saveGroupObj(store);
        return reply(`✅ Bio ${L(lang, "sove", "enregistrée", "saved")}!`);
      case "getbio":
        return reply(bios[tDig] ? `👤 @${tDig}: ${bios[tDig]}` : L(lang, "Pa gen bio pou manm sa a.", "Pas de bio pour ce membre.", "No bio for this member."));
      case "delbio":
        delete bios[me];
        saveGroupObj(store);
        return reply(`🗑️ Bio ${L(lang, "efase", "supprimée", "deleted")}.`);
      case "listbios":
        return reply(`📋 *BIOS*\n${Object.entries(bios).slice(0, 30).map(([k, v]) => `• ${k}: ${v}`).join("\n") || "-"}`);
      case "addnick":
        if (!text) return reply(L(lang, "Itilize: .addnick [ti non]", "Utilisation : .addnick [surnom]", "Usage: .addnick [nickname]"));
        nicks[me] = text.slice(0, 40);
        saveGroupObj(store);
        return reply(`✅ Nick: *${nicks[me]}*`);
      case "getnick":
        return reply(nicks[tDig] ? `🏷️ ${tDig}: *${nicks[tDig]}*` : L(lang, "Pa gen ti non.", "Pas de surnom.", "No nickname."));
      case "delnick":
        delete nicks[me];
        saveGroupObj(store);
        return reply(`🗑️ Nick ${L(lang, "efase", "supprimé", "deleted")}.`);
      case "listnicks":
        return reply(`🏷️ *NICKS*\n${Object.entries(nicks).slice(0, 30).map(([k, v]) => `• ${k}: ${v}`).join("\n") || "-"}`);
      case "whoami":
        return reply(`👤 @${me}\n🏷️ Nick: ${nicks[me] || "-"}\n📝 Bio: ${bios[me] || "-"}`);
      case "myrole": {
        const isMod = (g.mods || []).some((x) => jidDigits(x) === me);
        const role = ctx.isOwner(sender) ? "OWNER 👑" : isSenderAdmin(meta, sender) ? "ADMIN 🛡️" : isMod ? "MOD 🔧" : "MEMBER 👤";
        return reply(`🎖️ *ROLE*: ${role}`);
      }
      default: break;
    }
  }
  return reply("OK");
}

async function handleExtMod(ctx) {
  if (!requireGroupReply(ctx)) return;
  const { cmd, text, args, from, reply, store, lang } = ctx;
  const meta = await getGroupMeta(ctx);
  const g = store.getGroup(from);
  const isAdmin = checkAdminOrOwner(ctx, meta);
  const cfg = ensureGroupObj(store, from, "modExt");
  const limits = ensureGroupObj(store, from, "modLimits");
  const actions = ensureGroupObj(store, from, "modActions");

  if (MOD_TOGGLES.includes(cmd)) {
    if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const next = parseOnOff(text, cfg[cmd]);
    cfg[cmd] = next;
    saveGroupObj(store);
    addModLog(store, from, `${cmd}=${next ? "ON" : "OFF"}`);
    return reply(`🛡️ *${cmd}*: ${next ? "ON ✅" : "OFF ❌"}`);
  }

  if (MOD_LIMITS[cmd]) {
    const [key, min, max] = MOD_LIMITS[cmd];
    if (!text) return reply(`⚙️ *${cmd}*: ${limits[key] ?? "default"} (${min}-${max})`);
    if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const n = Math.floor(Number(text));
    if (!Number.isFinite(n) || n < min || n > max) {
      return reply(L(lang, `Ant ${min} ak ${max}.`, `Entre ${min} et ${max}.`, `Between ${min} and ${max}.`));
    }
    limits[key] = n;
    saveGroupObj(store);
    addModLog(store, from, `${cmd}=${n}`);
    return reply(`✅ *${cmd}* = ${n}`);
  }

  if (["warnaction", "linkaction", "spamaction", "badwordaction", "capsaction", "floodaction"].includes(cmd)) {
    const valid = ["warn", "delete", "mute", "kick", "ban"];
    if (!text) return reply(`⚙️ *${cmd}*: ${actions[cmd] || "delete"} (${valid.join("/")})`);
    if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
    const val = text.toLowerCase().trim();
    if (!valid.includes(val)) return reply(`${L(lang, "Chwa", "Choix", "Options")}: ${valid.join(", ")}`);
    actions[cmd] = val;
    saveGroupObj(store);
    addModLog(store, from, `${cmd}=${val}`);
    return reply(`✅ *${cmd}* → *${val.toUpperCase()}*`);
  }

  const strikes = ensureGroupObj(store, from, "strikes");
  const exempt = ensureGroupObj(store, from, "modExempt");
  const wlist = ensureGroupObj(store, from, "wordWhitelist");
  const reasons = ensureGroupObj(store, from, "warnReasons");
  const modLogs = ensureGroupObj(store, from, "modLogs");
  const target = getTargetJid(ctx);
  const tDig = jidDigits(target);

  switch (cmd) {
    case "resetmodcfg":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.modExt = {}; g.modLimits = {}; g.modActions = {};
      saveGroupObj(store);
      return reply(L(lang, "Konfigirasyon mod reset ✅", "Configuration mod réinitialisée ✅", "Moderation config reset ✅"));
    case "modstatus": {
      const onCount = Object.values(cfg).filter(Boolean).length;
      return reply(
        `🛡️ *MOD STATUS*\n` +
        `Filters ON: ${onCount}/${MOD_TOGGLES.length}\n` +
        `Warns: ${Object.keys(g.warns || {}).length} | Mutes: ${(g.mutes || []).length} | Bans: ${(g.bans || []).length}\n` +
        `Badwords: ${(g.badwords || []).length} | Exempt: ${Object.keys(exempt).length}`
      );
    }
    case "modreport": {
      const active = Object.entries(cfg).filter(([, v]) => v).map(([k]) => k);
      return reply(`📋 *MOD REPORT*\nActive: ${active.join(", ") || "none"}\nStrikes: ${Object.keys(strikes).length}\nLogs: ${(modLogs.entries || []).length}`);
    }
    case "topwarns": {
      const sorted = Object.entries(g.warns || {}).sort((a, b) => b[1] - a[1]).slice(0, 10);
      return reply(`⚠️ *TOP WARNS*\n${sorted.map(([k, v], i) => `${i + 1}. ${k} — ${v}`).join("\n") || "-"}`);
    }
    case "clearwarns":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.warns = {}; saveGroupObj(store); addModLog(store, from, "clearwarns");
      return reply(L(lang, "Tout warns efase ✅", "Tous les warns effacés ✅", "All warns cleared ✅"));
    case "clearmutes":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.mutes = []; saveGroupObj(store); addModLog(store, from, "clearmutes");
      return reply(L(lang, "Tout mutes efase ✅", "Tous les mutes effacés ✅", "All mutes cleared ✅"));
    case "clearbans":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.bans = []; saveGroupObj(store); addModLog(store, from, "clearbans");
      return reply(L(lang, "Tout bans efase ✅", "Tous les bans effacés ✅", "All bans cleared ✅"));
    case "clearbadwords":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.badwords = []; saveGroupObj(store); addModLog(store, from, "clearbadwords");
      return reply(L(lang, "Lis mo entèdi efase ✅", "Liste mots interdits effacée ✅", "Badword list cleared ✅"));
    case "whitelistword":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      if (!text) return reply(L(lang, "Itilize: .whitelistword [mo]", "Utilisation : .whitelistword [mot]", "Usage: .whitelistword [word]"));
      wlist[text.toLowerCase().trim()] = true; saveGroupObj(store);
      return reply(`✅ Whitelisted: *${text.trim()}*`);
    case "unwhitelistword":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      delete wlist[text.toLowerCase().trim()]; saveGroupObj(store);
      return reply(`🗑️ Removed: *${text.trim()}*`);
    case "addstrike":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      strikes[tDig] = (strikes[tDig] || 0) + 1;
      saveGroupObj(store);
      addModLog(store, from, `strike ${tDig}=${strikes[tDig]}`);
      return reply(`⚡ Strike @${tDig}: *${strikes[tDig]}*`);
    case "delstrike":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      if (strikes[tDig] > 1) strikes[tDig] -= 1; else delete strikes[tDig];
      saveGroupObj(store);
      return reply(`✅ Strike @${tDig}: *${strikes[tDig] || 0}*`);
    case "strikelist":
      return reply(`⚡ *STRIKES*\n${Object.entries(strikes).map(([k, v]) => `• ${k}: ${v}`).join("\n") || "-"}`);
    case "clearstrikes":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.strikes = {}; saveGroupObj(store);
      return reply(L(lang, "Strikes efase ✅", "Strikes effacés ✅", "Strikes cleared ✅"));
    case "warninfo":
      return reply(`⚠️ @${tDig}\nWarns: ${(g.warns || {})[tDig] || 0}\nStrikes: ${strikes[tDig] || 0}\nReason: ${reasons[tDig] || "-"}`);
    case "setwarnreason":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      reasons[tDig] = args.slice(1).join(" ") || text || "Rule violation";
      saveGroupObj(store);
      return reply(`✅ Reason saved for ${tDig}`);
    case "addexempt":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      exempt[tDig] = true; saveGroupObj(store);
      return reply(`✅ Exempt: ${tDig}`);
    case "delexempt":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      delete exempt[tDig]; saveGroupObj(store);
      return reply(`🗑️ Unexempt: ${tDig}`);
    case "exemptlist":
      return reply(`📋 *EXEMPT*\n${Object.keys(exempt).map((k) => `• ${k}`).join("\n") || "-"}`);
    case "clearexempt":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.modExempt = {}; saveGroupObj(store);
      return reply(L(lang, "Exempt efase ✅", "Liste exempt effacée ✅", "Exempt list cleared ✅"));
    case "modlog":
      return reply(`📝 *MOD LOG*\n${(modLogs.entries || []).slice(-12).join("\n") || "-"}`);
    case "clearmodlog":
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      modLogs.entries = []; saveGroupObj(store);
      return reply(L(lang, "Mod log efase ✅", "Journal mod effacé ✅", "Mod log cleared ✅"));
    case "lockmedia":
    case "unlockmedia": {
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const v = cmd === "lockmedia";
      g.settings.antimedia = v; g.settings.antisticker = v; g.settings.antiimage = v; g.settings.antivideo = v; g.settings.antiaudio = v; g.settings.antidoc = v;
      saveGroupObj(store);
      return reply(v ? "🔒 Media locked ✅" : "🔓 Media unlocked ✅");
    }
    case "locktext":
    case "unlocktext": {
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      cfg.locktext = cmd === "locktext"; saveGroupObj(store);
      return reply(cfg.locktext ? "🔒 Text locked ✅" : "🔓 Text unlocked ✅");
    }
    case "locklinks":
    case "unlocklinks": {
      if (!isAdmin) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const v = cmd === "locklinks";
      g.settings.antilink = v; g.settings.antilinkgc = v; saveGroupObj(store);
      return reply(v ? "🔒 Links locked ✅" : "🔓 Links unlocked ✅");
    }
    default: return reply("OK");
  }
}

module.exports = {
  EXT_GROUP_LIST,
  EXT_MOD_LIST,
  handleExtGroup,
  handleExtMod,
};
