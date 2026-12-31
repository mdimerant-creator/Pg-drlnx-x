const {
  L,
  pick,
  jidDigits,
  ensureGroupObj,
  saveGroupObj,
  getTargetJid,
  getGroupMeta,
  isSenderAdmin,
  requireGroupReply,
} = require("./ext_helpers");

// 86 real tagmenu commands (14 existing + 86 = 100)
const TAG_SLICE_CMDS = [
  "tagonline", "taghere", "tagfirst", "taglast", "taghalf1", "taghalf2",
  "tagodd", "tageven", "tag3", "tag5", "tag10", "tagpair", "tagtrio",
  "tagquad", "tagsuper", "tagnonvip", "tagstaff", "tagmembers", "tagtop",
  "tagbottom", "tagreverse", "tagshuffle", "tagalpha", "tagquiet", "tagactive",
  "tagpick1", "tagpick2", "tagpick3", "tagpick5", "tagnumber",
];

const TAG_ALERT_MSGS = {
  alertall: "🚨 ALERT", urgentall: "⚠️ URGENT", meeting: "📅 MEETING",
  eventping: "🎉 EVENT", newsall: "📰 NEWS", updateall: "🔄 UPDATE",
  ruleping: "📜 RULES", voteping: "🗳️ VOTE", gameping: "🎮 GAME TIME",
  nightping: "🌙 GOOD NIGHT", morningping: "☀️ GOOD MORNING", lunchping: "🍽️ LUNCH TIME",
  weekendping: "🌴 WEEKEND", remindall: "⏰ REMINDER", rollcall: "📢 ROLL CALL",
  checkin: "✅ CHECK-IN", wakeall: "🔔 WAKE UP", silenceall: "🤫 SILENCE",
  congratsall: "🏆 CONGRATS", welcomeall: "👋 WELCOME", byeall: "👋 GOODBYE",
  shoutout: "📣 SHOUTOUT", taglead: "👑 LEADERS", tagcrew: "🔥 CREW",
};

const TAG_MGMT_CMDS = [
  "delvip", "viplist", "clearvip", "addtaglist", "deltaglist", "taglists",
  "pinglist", "cleartaglist", "settagheader", "settagfooter", "resettagstyle",
  "tagstyle", "tagcount", "membercounttag", "admincounttag", "modcounttag",
  "vipcounttag", "taginfo", "listreminders", "delreminder", "clearreminders",
  "addannounce", "listannounce", "clearannounce", "showannounce", "delannounce",
  "tagnick", "tagme", "tagowner", "tagbot", "taghelp", "tagstats",
];

const EXT_TAG_LIST = [
  ...TAG_SLICE_CMDS,
  ...Object.keys(TAG_ALERT_MSGS),
  ...TAG_MGMT_CMDS,
];

// 90 real votemenu commands (10 existing + 90 = 100)
const VOTE_POLL_CMDS = [
  "votecast", "voteresult", "voteclose", "voteopen", "voteclear", "votelist",
  "voteinfo", "pollcreate", "pollvote", "pollresult", "pollclose", "pollopen",
  "pollclear", "polllist", "quickpoll", "ratepoll", "agree", "disagree",
  "abstain", "voteaddopt", "voteremopt", "votetie", "votewinner", "voterank",
  "votehistory", "votestats",
];

const QUIZ_BANK = {
  quizmath: ["12 × 8 = ?", "96", "90+6"],
  quizgeo: ["Capital of Haiti?", "port-au-prince", "Starts with P"],
  quizsci: ["H2O is?", "water", "You drink it"],
  quizhist: ["Haiti independence year?", "1804", "19th century"],
  quiztech: ["HTML stands for?", "hypertext markup language", "Web markup"],
  quizsport: ["Players per soccer team?", "11", "10 + GK"],
  quizmusic: ["Notes in an octave?", "8", "Do-Re-Mi..."],
  quizmovie: ["Titanic director?", "james cameron", "J.C."],
  quizfood: ["Main grain of riz ak pwa?", "rice", "White/brown grain"],
  quizhaiti: ["Haiti national dish?", "griot", "Fried pork / soup joumou"],
  quizword: ["Opposite of hot?", "cold", "4 letters"],
  quizemoji: ["What is 🇭🇹?", "haiti", "Caribbean nation"],
  quizflag: ["Blue & Red flag?", "haiti", "L'union fait la force"],
  quizcap: ["Capital of France?", "paris", "City of light"],
  quizcode: ["JS array length prop?", "length", "6 letters"],
  quizlang: ["Bonjou means?", "hello", "Greeting"],
};

const QUIZ_CMDS = [
  "quizanswer", "quizscore", "quizboard", "quizreset", "quizhint", "quizskip",
  ...Object.keys(QUIZ_BANK),
];

const GAME_CMDS = [
  "guess", "guesshint", "guessreset", "guessstats",
  "scramble", "unscramble", "anagram", "hangman", "hangguess",
  "mathduel", "mathans", "fasttype", "typeans", "wordchain", "chainplay",
  "storygame", "storyadd", "storyshow", "storyclear",
  "neverhave", "wouldchoose", "paranoia",
];

const TEAM_CMDS = [
  "teamcreate", "teamjoin", "teamleave", "teamlist", "teamshuffle", "teamscore", "teamclear",
  "tourneynew", "tourneyjoin", "tourneystart", "tourneywin", "tourneyshow", "tourneyclear",
  "betcreate", "betplace", "betshow", "betclose",
  "addpts", "subpts", "pointsboard",
];

const EXT_VOTE_LIST = [
  ...VOTE_POLL_CMDS,
  ...QUIZ_CMDS,
  ...GAME_CMDS,
  ...TEAM_CMDS,
];

function isAdm(ctx, meta) {
  return ctx.isOwner(ctx.sender) || isSenderAdmin(meta, ctx.sender);
}

async function sendMentions(ctx, title, list) {
  const unique = [...new Set(list.filter(Boolean))];
  if (!unique.length) return ctx.reply(L(ctx.lang, "Okenn manm pou tag.", "Aucun membre à taguer.", "No members to tag."));
  const g = ctx.store.getGroup(ctx.from);
  const ts = g.tagStyle || {};
  const header = ts.header ? `${ts.header}\n` : "";
  const footer = ts.footer ? `\n${ts.footer}` : "";
  const body = unique.map((j) => `@${jidDigits(j)}`).join(" ");
  return ctx.sock.sendMessage(ctx.from, { text: `${header}*${title}*\n${body}${footer}`, mentions: unique }, { quoted: ctx.m });
}

async function handleExtTag(ctx) {
  if (!requireGroupReply(ctx)) return;
  const { cmd, text, args, from, sender, reply, store, lang } = ctx;
  const meta = await getGroupMeta(ctx);
  const g = store.getGroup(from);
  const adm = isAdm(ctx, meta);
  const parts = (meta?.participants || []).map((p) => p.id);
  const admins = (meta?.participants || []).filter((p) => p.admin).map((p) => p.id);
  const supers = (meta?.participants || []).filter((p) => p.admin === "superadmin").map((p) => p.id);
  const vips = ensureGroupObj(store, from, "vipExt");
  const customLists = ensureGroupObj(store, from, "tagLists");
  const ts = ensureGroupObj(store, from, "tagStyle");
  const reminders = ensureGroupObj(store, from, "remindersExt");
  const announces = ensureGroupObj(store, from, "announcesExt");
  const tStats = ensureGroupObj(store, from, "tagStats");

  const bump = () => { tStats.count = (tStats.count || 0) + 1; saveGroupObj(store); };

  if (TAG_SLICE_CMDS.includes(cmd)) {
    bump();
    const vipSet = new Set(Object.keys(vips));
    const shuffled = [...parts].sort(() => Math.random() - 0.5);
    const mid = Math.ceil(parts.length / 2);
    switch (cmd) {
      case "tagonline":
      case "taghere":
      case "tagactive": return sendMentions(ctx, text || cmd.toUpperCase(), parts);
      case "tagfirst": return sendMentions(ctx, text || "FIRST", parts.slice(0, 1));
      case "taglast": return sendMentions(ctx, text || "LAST", parts.slice(-1));
      case "taghalf1": return sendMentions(ctx, text || "HALF 1", parts.slice(0, mid));
      case "taghalf2": return sendMentions(ctx, text || "HALF 2", parts.slice(mid));
      case "tagodd": return sendMentions(ctx, text || "ODD", parts.filter((_, i) => i % 2 === 0));
      case "tageven": return sendMentions(ctx, text || "EVEN", parts.filter((_, i) => i % 2 === 1));
      case "tag3": return sendMentions(ctx, text || "TAG 3", shuffled.slice(0, 3));
      case "tag5": return sendMentions(ctx, text || "TAG 5", shuffled.slice(0, 5));
      case "tag10": return sendMentions(ctx, text || "TAG 10", shuffled.slice(0, 10));
      case "tagpair": return sendMentions(ctx, text || "PAIR", shuffled.slice(0, 2));
      case "tagtrio": return sendMentions(ctx, text || "TRIO", shuffled.slice(0, 3));
      case "tagquad": return sendMentions(ctx, text || "QUAD", shuffled.slice(0, 4));
      case "tagsuper": return sendMentions(ctx, text || "SUPERADMINS", supers.length ? supers : admins);
      case "tagnonvip": return sendMentions(ctx, text || "NON-VIP", parts.filter((p) => !vipSet.has(jidDigits(p))));
      case "tagstaff": return sendMentions(ctx, text || "STAFF", [...new Set([...admins, ...(g.mods || [])])]);
      case "tagmembers": return sendMentions(ctx, text || "MEMBERS", parts.filter((p) => !admins.includes(p)));
      case "tagtop": return sendMentions(ctx, text || "TOP 5", parts.slice(0, 5));
      case "tagbottom": return sendMentions(ctx, text || "BOTTOM 5", parts.slice(-5));
      case "tagreverse": return sendMentions(ctx, text || "REVERSE", [...parts].reverse());
      case "tagshuffle": return sendMentions(ctx, text || "SHUFFLE", shuffled);
      case "tagalpha": return sendMentions(ctx, text || "SORTED", [...parts].sort());
      case "tagquiet": return sendMentions(ctx, text || "QUIET CHECK", parts.slice(0, 8));
      case "tagpick1": return sendMentions(ctx, text || "PICK 1", shuffled.slice(0, 1));
      case "tagpick2": return sendMentions(ctx, text || "PICK 2", shuffled.slice(0, 2));
      case "tagpick3": return sendMentions(ctx, text || "PICK 3", shuffled.slice(0, 3));
      case "tagpick5": return sendMentions(ctx, text || "PICK 5", shuffled.slice(0, 5));
      case "tagnumber": {
        const n = Math.max(1, Math.min(parts.length || 1, parseInt(text, 10) || 1));
        return sendMentions(ctx, `TAG #${n}`, shuffled.slice(0, n));
      }
      default: break;
    }
  }

  if (TAG_ALERT_MSGS[cmd]) {
    bump();
    const label = text ? `${TAG_ALERT_MSGS[cmd]}: ${text}` : TAG_ALERT_MSGS[cmd];
    const target = cmd === "taglead" ? admins : parts;
    return sendMentions(ctx, label, target);
  }

  const target = getTargetJid(ctx);
  const tDig = jidDigits(target);
  switch (cmd) {
    case "delvip":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      delete vips[tDig]; saveGroupObj(store);
      return reply(`🗑️ VIP removed: ${tDig}`);
    case "viplist": return reply(`💎 *VIP*\n${Object.keys(vips).map((k) => `• ${k}`).join("\n") || "-"}`);
    case "clearvip":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.vipExt = {}; saveGroupObj(store);
      return reply("🗑️ VIP cleared ✅");
    case "addtaglist": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const name = (args[0] || "").toLowerCase();
      if (!name) return reply("Usage: .addtaglist [listName] @user");
      if (!Array.isArray(customLists[name])) customLists[name] = [];
      if (!customLists[name].includes(target)) customLists[name].push(target);
      saveGroupObj(store);
      return reply(`✅ Added to *${name}*`);
    }
    case "deltaglist": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const name = (args[0] || "").toLowerCase();
      if (!customLists[name]) return reply("List not found.");
      customLists[name] = customLists[name].filter((x) => x !== target);
      saveGroupObj(store);
      return reply(`🗑️ Removed from *${name}*`);
    }
    case "taglists": return reply(`📋 *TAG LISTS*\n${Object.entries(customLists).map(([k, v]) => `• ${k} (${v.length})`).join("\n") || "-"}`);
    case "pinglist": {
      const name = (text || "").toLowerCase().trim();
      return sendMentions(ctx, name.toUpperCase() || "LIST", customLists[name] || []);
    }
    case "cleartaglist": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      delete customLists[(text || "").toLowerCase().trim()]; saveGroupObj(store);
      return reply("🗑️ Tag list cleared ✅");
    }
    case "settagheader":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      ts.header = text.slice(0, 120); saveGroupObj(store);
      return reply(`✅ Header: ${ts.header}`);
    case "settagfooter":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      ts.footer = text.slice(0, 120); saveGroupObj(store);
      return reply(`✅ Footer: ${ts.footer}`);
    case "resettagstyle":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      g.tagStyle = {}; saveGroupObj(store);
      return reply("✅ Tag style reset");
    case "tagstyle": return reply(`Header: ${ts.header || "-"}\nFooter: ${ts.footer || "-"}`);
    case "tagcount": return reply(`📣 Tags sent: ${tStats.count || 0}`);
    case "membercounttag": return reply(`👥 Members: ${parts.length}`);
    case "admincounttag": return reply(`🛡️ Admins: ${admins.length}`);
    case "modcounttag": return reply(`🔧 Mods: ${(g.mods || []).length}`);
    case "vipcounttag": return reply(`💎 VIPs: ${Object.keys(vips).length}`);
    case "taginfo": return reply(`📣 *TAG INFO*\nMembers: ${parts.length} | Admins: ${admins.length} | VIPs: ${Object.keys(vips).length} | Lists: ${Object.keys(customLists).length}`);
    case "listreminders": return reply(`⏰ *REMINDERS*\n${(reminders.items || []).map((r, i) => `${i + 1}. ${r}`).join("\n") || "-"}`);
    case "delreminder": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const i = parseInt(text, 10) - 1;
      if (Array.isArray(reminders.items) && i >= 0 && i < reminders.items.length) reminders.items.splice(i, 1);
      saveGroupObj(store);
      return reply("🗑️ Reminder removed");
    }
    case "clearreminders":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      reminders.items = []; saveGroupObj(store);
      return reply("🗑️ Reminders cleared ✅");
    case "addannounce":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      if (!text) return reply("Usage: .addannounce [text]");
      if (!Array.isArray(announces.items)) announces.items = [];
      announces.items.push(text.slice(0, 300)); saveGroupObj(store);
      return reply("📢 Announcement saved ✅");
    case "listannounce": return reply(`📢 *ANNOUNCES*\n${(announces.items || []).map((r, i) => `${i + 1}. ${r}`).join("\n") || "-"}`);
    case "showannounce": return reply((announces.items || []).slice(-1)[0] || "-");
    case "delannounce": {
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      const i = parseInt(text, 10) - 1;
      if (Array.isArray(announces.items) && i >= 0 && i < announces.items.length) announces.items.splice(i, 1);
      saveGroupObj(store);
      return reply("🗑️ Announcement removed");
    }
    case "clearannounce":
      if (!adm) return reply(L(lang, "Admin sèlman.", "Admin uniquement.", "Admins only."));
      announces.items = []; saveGroupObj(store);
      return reply("🗑️ Announcements cleared ✅");
    case "tagnick": {
      const nicks = g.memberNicks || {};
      return sendMentions(ctx, nicks[tDig] || "TAG", [target]);
    }
    case "tagme": return sendMentions(ctx, text || "ME", [sender]);
    case "tagowner": return sendMentions(ctx, "OWNER", supers.length ? supers : admins.slice(0, 1));
    case "tagbot": return reply(`🤖 *${store.getSettings().botName || "DARKLORD"}* online ✅`);
    case "taghelp": return reply("Sèvi ak .tagall, .taghalf1, .tagpick3, .meeting, .addtaglist, .pinglist");
    case "tagstats": return reply(`📊 Tags: ${tStats.count || 0} | Lists: ${Object.keys(customLists).length} | Announces: ${(announces.items || []).length}`);
    default: return reply("OK");
  }
}

async function handleExtVote(ctx) {
  const { cmd, text, args, from, sender, reply, store, lang } = ctx;
  const g = ctx.isGroup ? store.getGroup(from) : {};
  const save = () => { if (ctx.isGroup) saveGroupObj(store); };
  const sDig = jidDigits(sender);
  const voteDb = ctx.isGroup ? ensureGroupObj(store, from, "voteExt") : {};
  const quizDb = ctx.isGroup ? ensureGroupObj(store, from, "quizExt") : {};
  const gameDb = ctx.isGroup ? ensureGroupObj(store, from, "gameExt") : {};
  const teamDb = ctx.isGroup ? ensureGroupObj(store, from, "teamExt") : {};

  if (!voteDb.options) voteDb.options = [];
  if (!voteDb.votes) voteDb.votes = {};
  if (!voteDb.history) voteDb.history = [];
  if (!quizDb.scores) quizDb.scores = {};
  if (!teamDb.teams) teamDb.teams = {};
  if (!teamDb.points) teamDb.points = {};

  if (VOTE_POLL_CMDS.includes(cmd)) {
    const ensurePoll = (raw, isQuick = false) => {
      if (isQuick) {
        voteDb.question = raw || "Vote?";
        voteDb.options = ["Yes", "No"];
      } else {
        const segs = raw.split("|").map((s) => s.trim()).filter(Boolean);
        voteDb.question = segs[0] || "Poll?";
        voteDb.options = segs.length > 1 ? segs.slice(1) : ["Yes", "No"];
      }
      voteDb.votes = {};
      voteDb.open = true;
      save();
      return `🗳️ *${voteDb.question}*\n${voteDb.options.map((o, i) => `${i + 1}. ${o}`).join("\n")}\n\n.votecast [num]`;
    };
    const tally = () => {
      const counts = voteDb.options.map(() => 0);
      for (const v of Object.values(voteDb.votes)) if (counts[v] !== undefined) counts[v]++;
      return voteDb.options.map((o, i) => ({ o, c: counts[i] }));
    };
    switch (cmd) {
      case "pollcreate": return reply(ensurePoll(text));
      case "quickpoll": return reply(ensurePoll(text, true));
      case "ratepoll": return reply(ensurePoll(`${text || "Rate 1-5"}|1⭐|2⭐|3⭐|4⭐|5⭐`));
      case "votecast":
      case "pollvote": {
        if (!voteDb.open) return reply(L(lang, "Vòt la fèmen.", "Le vote est fermé.", "Voting is closed."));
        const idx = parseInt(text, 10) - 1;
        if (Number.isNaN(idx) || !voteDb.options[idx]) return reply(`1-${voteDb.options.length}`);
        voteDb.votes[sDig] = idx; save();
        return reply(`✅ @${sDig} → *${voteDb.options[idx]}*`);
      }
      case "agree": if (voteDb.open) { voteDb.votes[sDig] = 0; save(); } return reply("👍 Agree recorded");
      case "disagree": if (voteDb.open) { voteDb.votes[sDig] = 1; save(); } return reply("👎 Disagree recorded");
      case "abstain": delete voteDb.votes[sDig]; save(); return reply("🤷 Abstained");
      case "voteresult":
      case "pollresult":
      case "voterank": {
        const res = tally().sort((a, b) => cmd === "voterank" ? b.c - a.c : 0);
        return reply(`📊 *${voteDb.question || "VOTE"}*\n${res.map((r, i) => `${i + 1}. ${r.o}: *${r.c}*`).join("\n") || "-"}`);
      }
      case "votewinner": {
        const sorted = tally().sort((a, b) => b.c - a.c);
        return reply(sorted.length ? `🏆 *${sorted[0].o}* (${sorted[0].c})` : "-");
      }
      case "votetie": {
        const sorted = tally().sort((a, b) => b.c - a.c);
        const tie = sorted.length >= 2 && sorted[0].c === sorted[1].c;
        return reply(tie ? `🤝 Tie: ${sorted[0].o} & ${sorted[1].o}` : L(lang, "Pa gen egalite.", "Pas d'égalité.", "No tie."));
      }
      case "voteclose":
      case "pollclose":
        voteDb.open = false;
        if (voteDb.question) voteDb.history.push(`${voteDb.question} (${Object.keys(voteDb.votes).length})`);
        save();
        return reply("🔒 Vote closed ✅");
      case "voteopen":
      case "pollopen":
        voteDb.open = true; save();
        return reply("🔓 Vote opened ✅");
      case "voteclear":
      case "pollclear":
        voteDb.question = ""; voteDb.options = []; voteDb.votes = {}; voteDb.open = false; save();
        return reply("🗑️ Vote cleared ✅");
      case "votelist":
      case "polllist":
        return reply(voteDb.question ? `🗳️ ${voteDb.question}\n${voteDb.options.map((o, i) => `${i + 1}. ${o}`).join("\n")}` : "-");
      case "voteinfo":
        return reply(`🗳️ Open: ${voteDb.open ? "YES" : "NO"} | Options: ${voteDb.options.length} | Ballots: ${Object.keys(voteDb.votes).length}`);
      case "voteaddopt":
        if (!text) return reply("Usage: .voteaddopt [option]");
        voteDb.options.push(text.slice(0, 60)); save();
        return reply(`✅ Option added: ${text}`);
      case "voteremopt": {
        const i = parseInt(text, 10) - 1;
        if (i >= 0 && i < voteDb.options.length) voteDb.options.splice(i, 1);
        save();
        return reply("🗑️ Option removed");
      }
      case "votehistory": return reply(`📜 ${(voteDb.history || []).slice(-10).join("\n") || "-"}`);
      case "votestats": return reply(`📊 History: ${(voteDb.history || []).length} | Active votes: ${Object.keys(voteDb.votes).length}`);
      default: break;
    }
  }

  if (QUIZ_BANK[cmd]) {
    const [q, a, hint] = QUIZ_BANK[cmd];
    quizDb.current = { q, a: a.toLowerCase(), hint };
    save();
    return reply(`❓ *${cmd.toUpperCase()}*\n${q}\n\n.quizanswer [repons]`);
  }
  if (QUIZ_CMDS.includes(cmd)) {
    switch (cmd) {
      case "quizanswer": {
        if (!quizDb.current) return reply("No active quiz. Try .quizhaiti");
        if (text.trim().toLowerCase() === quizDb.current.a) {
          quizDb.scores[sDig] = (quizDb.scores[sDig] || 0) + 1;
          const ans = quizDb.current.a;
          quizDb.current = null;
          save();
          return reply(`🎉 Correct! *${ans}* (+1 pt)`);
        }
        return reply("❌ Try again! (.quizhint)");
      }
      case "quizhint": return reply(quizDb.current ? `💡 ${quizDb.current.hint}` : "-");
      case "quizskip": quizDb.current = null; save(); return reply("⏭️ Skipped.");
      case "quizscore": return reply(`🏅 Your score: *${quizDb.scores[sDig] || 0}*`);
      case "quizboard": {
        const rows = Object.entries(quizDb.scores).sort((a, b) => b[1] - a[1]).slice(0, 10);
        return reply(`🏆 *QUIZ BOARD*\n${rows.map(([k, v], i) => `${i + 1}. ${k}: ${v}`).join("\n") || "-"}`);
      }
      case "quizreset": quizDb.scores = {}; quizDb.current = null; save(); return reply("🗑️ Quiz reset ✅");
      default: break;
    }
  }

  if (GAME_CMDS.includes(cmd)) {
    const words = ["darklord", "haiti", "music", "whatsapp", "bot", "kompa", "code", "shadow"];
    switch (cmd) {
      case "guess": {
        if (!gameDb.secret) gameDb.secret = 1 + Math.floor(Math.random() * 100);
        const n = parseInt(text, 10);
        if (!Number.isFinite(n)) return reply("Usage: .guess [1-100]");
        gameDb.tries = (gameDb.tries || 0) + 1;
        if (n === gameDb.secret) {
          const t = gameDb.tries; gameDb.secret = null; gameDb.tries = 0; save();
          return reply(`🎉 Won in ${t} tries! (${n})`);
        }
        save();
        return reply(n < gameDb.secret ? "⬆️ Higher!" : "⬇️ Lower!");
      }
      case "guesshint": return reply(gameDb.secret ? (gameDb.secret % 2 === 0 ? "Even number" : "Odd number") : "Start with .guess [num]");
      case "guessreset": gameDb.secret = null; gameDb.tries = 0; save(); return reply("🔄 Reset!");
      case "guessstats": return reply(`🎮 Active: ${gameDb.secret ? "YES" : "NO"} | Tries: ${gameDb.tries || 0}`);
      case "scramble": {
        const w = pick(words);
        gameDb.scrambleWord = w; save();
        const sc = [...w].sort(() => Math.random() - 0.5).join("");
        return reply(`🔤 Unscramble: *${sc}* (.unscramble [word])`);
      }
      case "unscramble":
        if (!gameDb.scrambleWord) return reply("Start with .scramble");
        return reply(text.trim().toLowerCase() === gameDb.scrambleWord ? "🎉 Correct!" : "❌ Wrong!");
      case "anagram": return reply(`🔀 ${[...(text || "DARKLORD")].sort(() => Math.random() - 0.5).join("")}`);
      case "hangman": {
        const w = pick(words);
        gameDb.hangWord = w; gameDb.hangShown = []; save();
        return reply(`🎯 Word: ${w.split("").map(() => "_").join(" ")} (.hangguess [letter])`);
      }
      case "hangguess": {
        const ch = (text || "").toLowerCase().slice(0, 1);
        if (!gameDb.hangWord) return reply("Start with .hangman");
        if (!ch) return reply("Enter 1 letter.");
        if (!gameDb.hangShown) gameDb.hangShown = [];
        if (!gameDb.hangShown.includes(ch)) gameDb.hangShown.push(ch);
        save();
        const view = gameDb.hangWord.split("").map((c) => gameDb.hangShown.includes(c) ? c : "_").join(" ");
        return reply(`🎯 ${view}`);
      }
      case "mathduel": {
        const a = 1 + Math.floor(Math.random() * 20);
        const b = 1 + Math.floor(Math.random() * 20);
        gameDb.mathAns = a + b; save();
        return reply(`➕ ${a} + ${b} = ? (.mathans [num])`);
      }
      case "mathans":
        if (gameDb.mathAns == null) return reply("Start with .mathduel");
        if (parseInt(text, 10) === gameDb.mathAns) { gameDb.mathAns = null; save(); return reply("🎉 Correct!"); }
        return reply("❌ Wrong!");
      case "fasttype": {
        const w = pick(["DARKLORD", "KOMPA", "HAITI", "CHAMPION", "VICTORY"]);
        gameDb.typeWord = w; save();
        return reply(`⌨️ Type fast: *${w}* (.typeans [word])`);
      }
      case "typeans":
        return reply(text.trim().toUpperCase() === gameDb.typeWord ? "⚡ Fast & exact!" : "❌ Try again!");
      case "wordchain": gameDb.chain = [text || "haiti"]; save(); return reply(`🔗 Start: *${gameDb.chain[0]}* (.chainplay [word])`);
      case "chainplay": {
        if (!Array.isArray(gameDb.chain) || !gameDb.chain.length) gameDb.chain = ["haiti"];
        const prev = gameDb.chain[gameDb.chain.length - 1];
        const w = text.trim().toLowerCase();
        if (!w || w[0] !== prev[prev.length - 1]) return reply(`Start with *${prev[prev.length - 1]}*`);
        gameDb.chain.push(w); save();
        return reply(`✅ ${gameDb.chain.join(" → ")}`);
      }
      case "storygame": gameDb.story = [text || "Yon jou..."]; save(); return reply(`📖 ${gameDb.story[0]}`);
      case "storyadd":
        if (!Array.isArray(gameDb.story)) gameDb.story = [];
        if (text) gameDb.story.push(text); save();
        return reply(`📖 Added! (${gameDb.story.length} lines)`);
      case "storyshow": return reply((gameDb.story || []).join(" ") || "-");
      case "storyclear": gameDb.story = []; save(); return reply("🗑️ Story cleared");
      case "neverhave": return reply(`🙋 ${pick([
        L(lang, "Mwen pa janm bliye yon anivèsè!", "Je n'ai jamais oublié un anniversaire !", "Never have I ever forgotten a birthday!"),
        L(lang, "Mwen pa janm voye mesaj pou move moun!", "Je n'ai jamais envoyé un message au mauvais contact !", "Never have I ever texted the wrong person!"),
      ])}`);
      case "wouldchoose": return reply(`🤔 ${pick([
        L(lang, "Vol oswa envizibilite?", "Voler ou invisibilité ?", "Fly or be invisible?"),
        L(lang, "Lajan san tan oswa tan san lajan?", "Argent ou temps libre ?", "Infinite money or time?"),
      ])}`);
      case "paranoia": return reply(L(lang, "Ki moun nan gwoup la ki pi misterye?", "Qui dans le groupe est le plus mystérieux ?", "Who in the group is the most mysterious?"));
      default: break;
    }
  }

  // Team / Tourney / Bet / Points
  const name = (args[0] || text || "A").toLowerCase();
  switch (cmd) {
    case "teamcreate":
      teamDb.teams[name] = { members: [], score: 0 }; save();
      return reply(`✅ Team *${name}* created`);
    case "teamjoin":
      if (!teamDb.teams[name]) teamDb.teams[name] = { members: [], score: 0 };
      if (!teamDb.teams[name].members.includes(sDig)) teamDb.teams[name].members.push(sDig);
      save();
      return reply(`✅ Joined *${name}*`);
    case "teamleave":
      if (teamDb.teams[name]) teamDb.teams[name].members = teamDb.teams[name].members.filter((x) => x !== sDig);
      save();
      return reply(`👋 Left *${name}*`);
    case "teamlist":
      return reply(`🏁 *TEAMS*\n${Object.entries(teamDb.teams).map(([k, v]) => `• ${k}: ${v.members.length} (${v.score} pts)`).join("\n") || "-"}`);
    case "teamshuffle": return reply(`🔀 Teams: ${Object.keys(teamDb.teams).sort(() => Math.random() - 0.5).join(", ") || "-"}`);
    case "teamscore": {
      const pts = parseInt(args[1], 10) || 1;
      if (!teamDb.teams[name]) teamDb.teams[name] = { members: [], score: 0 };
      teamDb.teams[name].score += pts; save();
      return reply(`🏅 Team *${name}*: ${teamDb.teams[name].score} pts`);
    }
    case "teamclear": teamDb.teams = {}; save(); return reply("🗑️ Teams cleared");
    case "tourneynew": teamDb.tourney = { title: text || "Cup", players: [], winner: "" }; save(); return reply(`🏆 Tournament: *${teamDb.tourney.title}*`);
    case "tourneyjoin":
      if (!teamDb.tourney) teamDb.tourney = { title: "Cup", players: [], winner: "" };
      if (!teamDb.tourney.players.includes(sDig)) teamDb.tourney.players.push(sDig);
      save();
      return reply(`✅ Joined tourney (${teamDb.tourney.players.length})`);
    case "tourneystart": return reply(`🚀 Tourney started with ${(teamDb.tourney?.players || []).length} players!`);
    case "tourneywin":
      if (!teamDb.tourney) return reply("No tourney.");
      teamDb.tourney.winner = text || sDig; save();
      return reply(`👑 Winner: *${teamDb.tourney.winner}*`);
    case "tourneyshow": return reply(teamDb.tourney ? `🏆 ${teamDb.tourney.title} | Players: ${teamDb.tourney.players.length} | Winner: ${teamDb.tourney.winner || "-"}` : "-");
    case "tourneyclear": teamDb.tourney = null; save(); return reply("🗑️ Tourney cleared");
    case "betcreate": teamDb.bet = { topic: text || "Match", bets: {} }; save(); return reply(`🎲 Bet: *${teamDb.bet.topic}*`);
    case "betplace":
      if (!teamDb.bet) return reply("No active bet.");
      teamDb.bet.bets[sDig] = text || "A"; save();
      return reply(`✅ Bet placed: *${teamDb.bet.bets[sDig]}*`);
    case "betshow": return reply(teamDb.bet ? `🎲 ${teamDb.bet.topic}\n${Object.entries(teamDb.bet.bets).map(([k, v]) => `• ${k}: ${v}`).join("\n") || "-"}` : "-");
    case "betclose": teamDb.bet = null; save(); return reply("🔒 Bet closed");
    case "addpts": {
      const targetDig = jidDigits(getTargetJid(ctx));
      const pts = parseInt(args.find((a) => /^\d+$/.test(a)), 10) || 1;
      teamDb.points[targetDig] = (teamDb.points[targetDig] || 0) + pts; save();
      return reply(`✅ ${targetDig}: *${teamDb.points[targetDig]}* pts`);
    }
    case "subpts": {
      const targetDig = jidDigits(getTargetJid(ctx));
      const pts = parseInt(args.find((a) => /^\d+$/.test(a)), 10) || 1;
      teamDb.points[targetDig] = (teamDb.points[targetDig] || 0) - pts; save();
      return reply(`✅ ${targetDig}: *${teamDb.points[targetDig]}* pts`);
    }
    case "pointsboard": {
      const rows = Object.entries(teamDb.points).sort((a, b) => b[1] - a[1]).slice(0, 10);
      return reply(`🏆 *POINTS*\n${rows.map(([k, v], i) => `${i + 1}. ${k}: ${v}`).join("\n") || "-"}`);
    }
    default: return reply("OK");
  }
}

module.exports = {
  EXT_TAG_LIST,
  EXT_VOTE_LIST,
  handleExtTag,
  handleExtVote,
};
