const os = require("node:os");
const fs = require("node:fs");
const crypto = require("node:crypto");
const {
  L,
  hashInt,
  pick,
  formatBytes,
  formatUptime,
  ensureOwnerObj,
  saveOwnerObj,
  parseOnOff,
  getTargetJid,
  jidDigits,
  requireOwnerReply,
} = require("./ext_helpers");

// 61 real ownermenu commands (39 existing + 61 = 100)
const OWNER_TOGGLES = [
  "autodeletecmds", "autoreplydm", "autoreplygc", "blockcalls", "logerrors",
  "logcmds", "strictowner", "publicmenu", "onlygroup", "onlydm",
  "antispamdm", "autorestart", "safeexec", "fastmode", "compactmenu",
  "showprefix", "showuptime", "showlatency", "autosave", "notifyjoin",
  "notifyleave", "notifycall", "notifyerror", "silentmode", "debugmode",
  "readonly", "gcwelcomeall", "dmwelcome", "statussaver", "cacheplay",
  "cachevideo", "autojoin", "autoleaveempty",
];

const OWNER_NUMERIC = {
  setmaxcmds: ["maxCmds", 1, 500],
  setcooldown: ["cooldownSec", 0, 120],
  setloglimit: ["logLimit", 10, 500],
  setmaxwarns: ["defaultWarnLimit", 1, 20],
  setmaxdlmb: ["maxDlMb", 5, 100],
  setcachemb: ["maxCacheMb", 10, 2000],
  setslowsec: ["defaultSlowSec", 0, 300],
  settimeoutsec: ["defaultTimeoutSec", 10, 300],
};

const OWNER_INFO_CMDS = [
  "sysinfo", "cpuinfo", "meminfo", "heapinfo", "uptime", "nodeinfo", "osinfo",
  "archinfo", "diskinfo", "netinfo", "pidinfo", "envcount", "cmdcount", "logcount",
  "lastlog", "clearlogs", "ownerstats", "dbfiles", "dbsize", "exportcfg",
];

const EXT_OWNER_LIST = [...OWNER_TOGGLES, ...Object.keys(OWNER_NUMERIC), ...OWNER_INFO_CMDS];

// 85 real funmenu commands (15 existing + 85 = 100)
const FUN_METERS = {
  lovescore: ["❤️ Love", "❤️ Amour", "❤️ Love"],
  bestie: ["🤝 Bestie", "🤝 Meilleur ami", "🤝 Bestie"],
  gamer: ["🎮 Gamer", "🎮 Gamer", "🎮 Gamer"],
  coolmeter: ["😎 Cool", "😎 Cool", "😎 Cool"],
  richmeter: ["💰 Rich", "💰 Riche", "💰 Rich"],
  powerlevel: ["⚡ Power", "⚡ Puissance", "⚡ Power"],
  aurameter: ["✨ Aura", "✨ Aura", "✨ Aura"],
  brainmeter: ["🧠 Brain", "🧠 Cerveau", "🧠 Brain"],
  charmmeter: ["💫 Charm", "💫 Charme", "💫 Charm"],
  stylemeter: ["👟 Style", "👟 Style", "👟 Style"],
  loyalty: ["🛡️ Loyalty", "🛡️ Loyauté", "🛡️ Loyalty"],
  courage: ["🦁 Courage", "🦁 Courage", "🦁 Courage"],
  energy: ["🔋 Energy", "🔋 Énergie", "🔋 Energy"],
  vibe: ["🎵 Vibe", "🎵 Vibe", "🎵 Vibe"],
  aura: ["🌌 Aura", "🌌 Aura", "🌌 Aura"],
  rhythm: ["🥁 Rhythm", "🥁 Rythme", "🥁 Rhythm"],
  swaggy: ["🔥 Swag", "🔥 Swag", "🔥 Swag"],
  bossmeter: ["👑 Boss", "👑 Boss", "👑 Boss"],
  speedmeter: ["🏎️ Speed", "🏎️ Vitesse", "🏎️ Speed"],
  focusmeter: ["🎯 Focus", "🎯 Focus", "🎯 Focus"],
};

const FUN_LIST_CMDS = {
  joke: [
    ["Poukisa òdinatè a al kay doktè? Paske li gen yon viris! 😄", "Pourquoi l'ordinateur va chez le médecin ? Il a un virus ! 😄", "Why did the computer visit the doctor? It caught a virus! 😄"],
    ["Ki pwason ki pi ri? Pwason kloun nan! 🤡", "Quel poisson rit le plus ? Le poisson-clown ! 🤡", "Which fish laughs the most? The clownfish! 🤡"],
    ["Telefòn mwen fèk tonbe — kounya li nan mòd avyon vre. ✈️", "Mon téléphone est tombé — maintenant il est vraiment en mode avion. ✈️", "My phone fell — now it's truly in airplane mode. ✈️"],
  ],
  proverb: [
    ["Piti piti zwazo fè nich li. 🪺", "Petit à petit, l'oiseau fait son nid. 🪺", "Little by little, the bird builds its nest. 🪺"],
    ["Men anpil, chay pa lou. 🤝", "L'union fait la force. 🤝", "Many hands make light work. 🤝"],
    ["Dèyè mòn gen mòn. ⛰️", "Derrière les montagnes, il y a encore des montagnes. ⛰️", "Beyond mountains there are mountains. ⛰️"],
  ],
  quote: [
    ["Siksè pa vini pa chans, li vini pa travay.", "Le succès vient du travail, pas du hasard.", "Success comes from effort, not luck."],
    ["Rete konsantre, objektif la pi pre pase w panse.", "Reste concentré, le but est plus proche que tu crois.", "Stay focused, the goal is closer than you think."],
    ["Chak jou se yon nouvo chans pou w vin pi fò.", "Chaque jour est une nouvelle chance de grandir.", "Every day is a new chance to grow stronger."],
  ],
  pickup: [
    ["Èske w gen yon kat? Paske m pèdi nan je w. ✨", "Tu as une carte ? Je me suis perdu dans tes yeux. ✨", "Do you have a map? I got lost in your eyes. ✨"],
    ["Si bote te kòmand, ou t ap gen 1000. 😌", "Si la beauté était des commandes, tu en aurais 1000. 😌", "If beauty were commands, you'd have 1000. 😌"],
  ],
  riddle: [
    ["Sa k gen dan men ki pa ka manje? Yon peny! 🪮", "Qu'est-ce qui a des dents sans pouvoir manger ? Un peigne ! 🪮", "What has teeth but cannot eat? A comb! 🪮"],
    ["Plis ou retire ladan l, plis li vin gwo. Ki sa l ye? Yon twou! 🕳️", "Plus on en enlève, plus ça grandit. C'est quoi ? Un trou ! 🕳️", "The more you take away, the bigger it gets. What is it? A hole! 🕳️"],
  ],
  fact: [
    ["Kè yon balèn ble kapab peze plis pase 180 kg. 🐋", "Le cœur d'une baleine bleue pèse plus de 180 kg. 🐋", "A blue whale's heart can weigh over 180 kg. 🐋"],
    ["Miel pa janm gate menm apre plizyè milye ane. 🍯", "Le miel ne se périme jamais, même après des millénaires. 🍯", "Honey never spoils, even after thousands of years. 🍯"],
  ],
  advice: [
    ["Bwè dlo, repoze tèt ou, epi fini sa w te kòmanse a. 💧", "Bois de l'eau, repose-toi et termine ce que tu as commencé. 💧", "Drink water, rest your mind, and finish what you started. 💧"],
    ["Pa konpare chapit 1 pa w la ak chapit 20 lòt moun. 📖", "Ne compare pas ton chapitre 1 au chapitre 20 d'un autre. 📖", "Don't compare your chapter 1 to someone else's chapter 20. 📖"],
  ],
  affirmation: [
    ["Mwen kapab, mwen konsantre, epi mwen pral reyisi. 🌟", "Je suis capable, concentré et je vais réussir. 🌟", "I am capable, focused, and ready to succeed. 🌟"],
  ],
  daretext: [
    ["Voye yon vwa kote w di: DARKLORD se pi bon bot la! 🎤", "Envoie un vocal disant : DARKLORD est le meilleur bot ! 🎤", "Send a voice note saying: DARKLORD is the best bot! 🎤"],
    ["Chanje stati w pandan 1 èdtan ak yon emoji 🔥.", "Change ton statut pendant 1h avec un emoji 🔥.", "Change your status for 1 hour to a 🔥 emoji."],
  ],
  truthtext: [
    ["Ki dènye moun ki fè w souri? 😊", "Qui est la dernière personne qui t'a fait sourire ? 😊", "Who was the last person who made you smile? 😊"],
    ["Ki pi gwo rèv ou ane sa a? ✨", "Quel est ton plus grand rêve cette année ? ✨", "What is your biggest dream this year? ✨"],
  ],
  toast: [
    ["Pou lajan, sante, ak kè kontan! 🥂", "À la santé, la réussite et la joie ! 🥂", "To health, success, and happiness! 🥂"],
  ],
  horoscope: [
    ["Jodi a favorab pou nouvo pwojè ak bèl koneksyon. ♈", "Journée favorable aux nouveaux projets et belles rencontres. ♈", "Today favors new projects and great connections. ♈"],
    ["Koute ensten w, yon bon nouvèl ap rive. ♌", "Écoute ton instinct, une bonne nouvelle arrive. ♌", "Trust your instincts, good news is on the way. ♌"],
  ],
  motto: [
    ["Travay an silans, kite rezilta yo pale. ⚡", "Travaille en silence, laisse les résultats parler. ⚡", "Work in silence, let results speak. ⚡"],
  ],
  dream: [
    ["Si w reve dlo klè, sa anonse lapè ak klète. 🌊", "Rêver d'eau claire annonce la paix et la clarté. 🌊", "Dreaming of clear water signals peace and clarity. 🌊"],
  ],
  tarot: [
    ["Kat: Zetwal la ⭐ — Espwa, siksè, ak enspirasyon.", "Carte : L'Étoile ⭐ — Espoir, réussite et inspiration.", "Card: The Star ⭐ — Hope, success, and inspiration."],
    ["Kat: Solèy la ☀️ — Enèji pozitif ak viktwa.", "Carte : Le Soleil ☀️ — Énergie positive et victoire.", "Card: The Sun ☀️ — Positive energy and victory."],
  ],
  bioidea: [
    ["👑 Fokus sou objektif mwen | DARKLORD", "👑 Concentré sur mes objectifs | DARKLORD", "👑 Focused on my goals | DARKLORD"],
    ["⚡ Mwens bri, plis rezilta.", "⚡ Moins de bruit, plus de résultats.", "⚡ Less noise, more results."],
  ],
  captionidea: [
    ["Pa gen limit pou sa ki travay di. 🔥", "Aucune limite pour celui qui travaille dur. 🔥", "No limits for those who grind hard. 🔥"],
  ],
  nickname: [
    ["⚡ ShadowKing", "🔥 DarkAce", "👑 NeoLegend", "🌙 NightPulse", "💎 CyberWave"],
  ],
  superpower: [
    ["⚡ Telepòtasyon", "🛡️ Envizibilite", "🧠 Lekti panse", "🔥 Kontwòl dife"],
  ],
  spiritanimal: [
    ["🦁 Lyon", "🐺 Lou", "🦅 Èg", "🐆 Panthère"],
  ],
  zodiacmood: [
    ["🔥 Enerjik", "😌 Kalm", "🚀 Anbisyon", "💡 Kreyatif"],
  ],
  luckycolor: [
    ["🔵 Ble", "🟡 Lò", "🟢 Vèt", "🔴 Wouj", "🟣 Vyolèt"],
  ],
  luckyday: [
    ["Lendi", "Mèkredi", "Vandredi", "Dimanch"],
  ],
  emojicombo: [
    ["🔥⚡👑", "💎✨🚀", "🎵🎧🌙", "🛡️⚔️🏆"],
  ],
  storyseed: [
    ["Nan yon vil ki te kache anba nwaj yo, yon jèn devlopè jwenn yon kòd sekrè...", "Dans une ville cachée sous les nuages, un jeune dev trouve un code secret...", "In a city hidden under the clouds, a young dev finds a secret code..."],
  ],
};

const FUN_TOOLS = [
  "dice", "dice20", "coin", "8ball", "rps", "slots", "roulette", "lotto", "carddraw",
  "luckynum", "percent", "revtext", "upper", "lower", "titlecase", "swapcase", "spacer",
  "mockcase", "wordcount", "charcount", "vowels", "palindrome", "b64enc", "b64dec",
  "hexenc", "hexdec", "binenc", "morseenc", "rot13", "sha256", "md5", "uuid", "passgen",
  "calc", "c2f", "f2c", "km2mi", "mi2km", "kg2lb", "lb2kg",
];

const EXT_FUN_LIST = [
  ...Object.keys(FUN_METERS),
  ...Object.keys(FUN_LIST_CMDS),
  ...FUN_TOOLS,
];

const MORSE = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....",
  I: "..", J: ".---", K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.",
  Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-",
  Y: "-.--", Z: "--..", 0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-",
  5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
};

function safeCalc(expr) {
  const cleaned = String(expr || "").replace(/\s+/g, "");
  if (!/^[0-9+\-*/().%^]+$/.test(cleaned)) return null;
  try {
    const js = cleaned.replace(/\^/g, "**");
    const val = Function(`"use strict"; return (${js});`)();
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

async function handleExtOwner(ctx) {
  if (!requireOwnerReply(ctx)) return;
  const { cmd, text, reply, store, cmdLogs, lang } = ctx;

  if (OWNER_TOGGLES.includes(cmd)) {
    const obj = ensureOwnerObj(store, "ownerFlags");
    const next = parseOnOff(text, obj[cmd]);
    obj[cmd] = next;
    saveOwnerObj(store);
    return reply(`⚙️ *${cmd}*: ${next ? "ON ✅" : "OFF ❌"}`);
  }

  if (OWNER_NUMERIC[cmd]) {
    const [key, min, max] = OWNER_NUMERIC[cmd];
    const obj = ensureOwnerObj(store, "ownerLimits");
    if (!text) return reply(`⚙️ *${cmd}*: ${obj[key] ?? "default"} (${min}-${max})`);
    const num = Math.floor(Number(text));
    if (!Number.isFinite(num) || num < min || num > max) {
      return reply(L(lang, `Mete yon nonb ant ${min} ak ${max}.`, `Entrez un nombre entre ${min} et ${max}.`, `Enter a number between ${min} and ${max}.`));
    }
    obj[key] = num;
    saveOwnerObj(store);
    return reply(`✅ *${cmd}* = ${num}`);
  }

  const mem = process.memoryUsage();
  switch (cmd) {
    case "sysinfo":
      return reply(`🖥️ *SYSINFO*\nOS: ${os.type()} ${os.release()}\nArch: ${os.arch()}\nCPUs: ${os.cpus().length}\nRAM: ${formatBytes(os.totalmem() - os.freemem())} / ${formatBytes(os.totalmem())}\nUptime: ${formatUptime(process.uptime())}`);
    case "cpuinfo": {
      const cpus = os.cpus();
      return reply(`⚙️ *CPU*\nModel: ${cpus[0]?.model || "?"}\nCores: ${cpus.length}\nLoad: ${os.loadavg().map((x) => x.toFixed(2)).join(", ")}`);
    }
    case "meminfo":
      return reply(`🧠 *RAM*\nTotal: ${formatBytes(os.totalmem())}\nFree: ${formatBytes(os.freemem())}\nRSS: ${formatBytes(mem.rss)}`);
    case "heapinfo":
      return reply(`📊 *HEAP*\nUsed: ${formatBytes(mem.heapUsed)}\nTotal: ${formatBytes(mem.heapTotal)}\nExternal: ${formatBytes(mem.external)}`);
    case "uptime":
      return reply(`⏱ *UPTIME*\nBot: ${formatUptime(process.uptime())}\nSystem: ${formatUptime(os.uptime())}`);
    case "nodeinfo":
      return reply(`🟢 Node.js ${process.version}\nV8: ${process.versions.v8}`);
    case "osinfo":
      return reply(`💻 ${os.platform()} • ${os.type()} ${os.release()}`);
    case "archinfo":
      return reply(`🏗️ Arch: ${os.arch()} • Endian: ${os.endianness()}`);
    case "diskinfo": {
      let total = 0;
      for (const f of Object.values(store.files || {})) {
        try { if (fs.existsSync(f)) total += fs.statSync(f).size; } catch {}
      }
      return reply(`💾 DB Dir: ${store.baseDir}\nDB Size: ${formatBytes(total)}`);
    }
    case "netinfo": {
      const ifaces = Object.keys(os.networkInterfaces() || {});
      return reply(`🌐 Interfaces: ${ifaces.join(", ") || "none"}`);
    }
    case "pidinfo":
      return reply(`🆔 PID: ${process.pid} • PPID: ${process.ppid}`);
    case "envcount":
      return reply(`🔐 ENV keys: ${Object.keys(process.env).length}`);
    case "cmdcount":
      return reply(`📦 ${L(lang, "Kòmand chaje", "Commandes chargées", "Loaded commands")}: ${ctx.commandsCount || 1011} (10 menus × 100 + 11 menus)`);
    case "logcount":
      return reply(`📝 Logs: ${(cmdLogs || []).length}`);
    case "lastlog":
      return reply((cmdLogs || []).slice(-5).join("\n") || "Empty");
    case "clearlogs":
      if (Array.isArray(cmdLogs)) cmdLogs.length = 0;
      return reply(L(lang, "Logs efase ✅", "Logs effacés ✅", "Logs cleared ✅"));
    case "ownerstats": {
      const s = store.getSettings();
      return reply(`👑 *OWNER STATS*\nMode: ${s.mode}\nPrefix: ${s.prefix}\nSudo: ${(s.sudo || []).length}\nBanned: ${(s.bannedUsers || []).length}\nPrem: ${(s.premium || []).length}`);
    }
    case "dbfiles":
      return reply(`📁 *DB FILES*\n${Object.values(store.files || {}).join("\n")}`);
    case "dbsize": {
      let sz = 0;
      for (const f of Object.values(store.files || {})) {
        try { if (fs.existsSync(f)) sz += fs.statSync(f).size; } catch {}
      }
      return reply(`💾 ${formatBytes(sz)}`);
    }
    case "exportcfg":
      return reply(`\`\`\`json\n${JSON.stringify(store.getSettings(), null, 2).slice(0, 1800)}\n\`\`\``);
    default:
      return reply("OK");
  }
}

async function handleExtFun(ctx) {
  const { cmd, text, reply, lang } = ctx;
  const target = getTargetJid(ctx);

  if (FUN_METERS[cmd]) {
    const label = L(lang, ...FUN_METERS[cmd]);
    const score = hashInt(`${cmd}:${text || jidDigits(target)}`, 1, 100);
    const bar = "▰".repeat(Math.round(score / 10)) + "▱".repeat(10 - Math.round(score / 10));
    return reply(`${label}\n${bar} ${score}%`);
  }

  if (FUN_LIST_CMDS[cmd]) {
    const item = pick(FUN_LIST_CMDS[cmd]);
    if (Array.isArray(item)) return reply(L(lang, item[0], item[1], item[2]));
    return reply(String(item));
  }

  const input = text || "DARKLORD";
  switch (cmd) {
    case "dice": return reply(`🎲 ${1 + Math.floor(Math.random() * 6)}`);
    case "dice20": return reply(`🎲 D20: ${1 + Math.floor(Math.random() * 20)}`);
    case "coin": return reply(Math.random() < 0.5 ? "🪙 Pile" : "🪙 Face");
    case "8ball": return reply(`🎱 ${pick([
      L(lang, "Wi, sètènman!", "Oui, certain !", "Yes, definitely!"),
      L(lang, "Petèt, eseye ankò.", "Peut-être, réessaie.", "Maybe, try again."),
      L(lang, "Non, pa kounya.", "Non, pas maintenant.", "No, not right now."),
    ])}`);
    case "rps": {
      const choices = ["rock", "paper", "scissors"];
      const botPick = pick(choices);
      return reply(`✊✋✌️ Bot: *${botPick.toUpperCase()}*`);
    }
    case "slots": {
      const syms = ["🍒", "🍋", "🔔", "💎", "7️⃣"];
      const a = pick(syms); const b = pick(syms); const c = pick(syms);
      const win = a === b && b === c;
      return reply(`🎰 [ ${a} | ${b} | ${c} ] ${win ? "🎉 JACKPOT!" : ""}`);
    }
    case "roulette": return reply(`🎡 ${Math.floor(Math.random() * 37)}`);
    case "lotto": {
      const nums = Array.from({ length: 5 }, () => 1 + Math.floor(Math.random() * 50)).join(" - ");
      return reply(`🎫 ${nums}`);
    }
    case "carddraw": return reply(`🃏 ${pick(["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"])}${pick(["♠", "♥", "♦", "♣"])}`);
    case "luckynum": return reply(`🍀 ${hashInt(text || jidDigits(target), 1, 99)}`);
    case "percent": return reply(`📊 ${hashInt(input, 0, 100)}%`);
    case "revtext": return reply([...input].reverse().join(""));
    case "upper": return reply(input.toUpperCase());
    case "lower": return reply(input.toLowerCase());
    case "titlecase": return reply(input.replace(/\b\w/g, (c) => c.toUpperCase()));
    case "swapcase": return reply([...input].map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join(""));
    case "spacer": return reply([...input].join(" "));
    case "mockcase": return reply([...input].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join(""));
    case "wordcount": return reply(`🔢 ${input.trim().split(/\s+/).filter(Boolean).length}`);
    case "charcount": return reply(`🔢 ${input.length}`);
    case "vowels": return reply(`🔤 ${(input.match(/[aeiouyàâéèêëîïôùûü]/gi) || []).length}`);
    case "palindrome": {
      const clean = input.toLowerCase().replace(/[^a-z0-9]/g, "");
      const ok = clean && clean === [...clean].reverse().join("");
      return reply(ok ? "✅ Palindrome" : "❌ Not palindrome");
    }
    case "b64enc": return reply(Buffer.from(input, "utf8").toString("base64"));
    case "b64dec": {
      try { return reply(Buffer.from(input, "base64").toString("utf8")); }
      catch { return reply("Base64 invalid"); }
    }
    case "hexenc": return reply(Buffer.from(input, "utf8").toString("hex"));
    case "hexdec": {
      try { return reply(Buffer.from(input.replace(/\s+/g, ""), "hex").toString("utf8")); }
      catch { return reply("Hex invalid"); }
    }
    case "binenc": return reply([...Buffer.from(input, "utf8")].map((b) => b.toString(2).padStart(8, "0")).join(" "));
    case "morseenc": return reply(input.toUpperCase().split("").map((c) => c === " " ? "/" : (MORSE[c] || c)).join(" "));
    case "rot13": return reply(input.replace(/[a-z]/gi, (c) => String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)));
    case "sha256": return reply(crypto.createHash("sha256").update(input).digest("hex"));
    case "md5": return reply(crypto.createHash("md5").update(input).digest("hex"));
    case "uuid": return reply(crypto.randomUUID());
    case "passgen": {
      const len = Math.max(8, Math.min(32, parseInt(text, 10) || 16));
      return reply(crypto.randomBytes(len).toString("base64url").slice(0, len));
    }
    case "calc": {
      const val = safeCalc(text);
      return reply(val === null ? L(lang, "Ekspresyon envalid. Egz: .calc 12*5+3", "Expression invalide. Ex: .calc 12*5+3", "Invalid expression. Ex: .calc 12*5+3") : `🧮 ${text} = *${val}*`);
    }
    case "c2f": { const n = Number(text); return reply(Number.isFinite(n) ? `${n}°C = ${(n * 9 / 5 + 32).toFixed(1)}°F` : "Usage: .c2f 30"); }
    case "f2c": { const n = Number(text); return reply(Number.isFinite(n) ? `${n}°F = ${((n - 32) * 5 / 9).toFixed(1)}°C` : "Usage: .f2c 86"); }
    case "km2mi": { const n = Number(text); return reply(Number.isFinite(n) ? `${n} km = ${(n * 0.621371).toFixed(2)} mi` : "Usage: .km2mi 10"); }
    case "mi2km": { const n = Number(text); return reply(Number.isFinite(n) ? `${n} mi = ${(n / 0.621371).toFixed(2)} km` : "Usage: .mi2km 10"); }
    case "kg2lb": { const n = Number(text); return reply(Number.isFinite(n) ? `${n} kg = ${(n * 2.20462).toFixed(2)} lb` : "Usage: .kg2lb 70"); }
    case "lb2kg": { const n = Number(text); return reply(Number.isFinite(n) ? `${n} lb = ${(n / 2.20462).toFixed(2)} kg` : "Usage: .lb2kg 150"); }
    default: return reply("OK");
  }
}

module.exports = {
  EXT_OWNER_LIST,
  EXT_FUN_LIST,
  handleExtOwner,
  handleExtFun,
};
