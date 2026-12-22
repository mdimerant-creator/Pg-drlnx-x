'use strict';

const os = require('os');
const config = require('../config');
const db = require('../lib/db');
const { runtime } = require('../lib/frame');
const { register, commands } = require('../lib/registry');
const { pick, getLang, setLangFor, cleanNum, getTargetJid, reply, safeMathEval } = require('../lib/i18n_cmd');

function reg(name, desc, opts, run) {
  if (typeof opts === 'function') {
    run = opts;
    opts = {};
  }
  register({
    name,
    category: 'SYSTEM',
    desc,
    ownerOnly: Boolean(opts.ownerOnly),
    alias: opts.alias || [],
    run
  });
}

// Keep built-in core names registered so commands.size reflects exact 449 total
reg('menu', 'Menu principal 449 kòmand', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'MENU', pick(jid, 'Itilize .menu pou wè tout 449 kòmand yo.', 'Utilisez .menu pour voir les 449 commandes.', 'Use .menu to see all 449 commands.'));
});
reg('help', 'Èd / Lis kòmand', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'HELP', pick(jid, 'Ekri .menu pou lis 449 kòmand yo.', 'Écrivez .menu pour les 449 commandes.', 'Type .menu for all 449 commands.'));
});
reg('ping', 'Vitès & estati bot', async (sock, jid, msg) => {
  const ram = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(1);
  await reply(sock, jid, msg, 'PING', `STATUS : ONLINE\nUPTIME : ${runtime(process.uptime() * 1000)}\nRAM : ${ram} MB\nCMDS : ${commands.size}`);
});
reg('alive', 'Verifye si bot la aktif', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'ALIVE', `${config.botName} ${config.version}\nUptime : ${runtime(process.uptime() * 1000)}`);
});
reg('owner', 'Enfòmasyon pwopriyetè', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'OWNER', `${config.ownerName}\n${config.ownerNumber}`);
});
reg('info', 'Enfòmasyon NEXUS', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'INFO', `Bot : ${config.botName}\nVersion : ${config.version}\nCommandes : ${commands.size}`);
});

reg('bot', 'Estati ak enfòmasyon rapid sou bot la', async (sock, jid, msg) => {
  const mode = db.data.settings.mode || 'public';
  const lang = getLang(jid).toUpperCase();
  const body = pick(
    jid,
    `🤖 Bot : ${config.botName}\n📦 Vèsyon : ${config.version}\n⚙️ Mòd : ${mode}\n🌐 Lang : ${lang}\n📜 Kòmand : ${commands.size}\n⏱️ Uptime : ${runtime(process.uptime() * 1000)}`,
    `🤖 Bot : ${config.botName}\n📦 Version : ${config.version}\n⚙️ Mode : ${mode}\n🌐 Langue : ${lang}\n📜 Commandes : ${commands.size}\n⏱️ Uptime : ${runtime(process.uptime() * 1000)}`,
    `🤖 Bot : ${config.botName}\n📦 Version : ${config.version}\n⚙️ Mode : ${mode}\n🌐 Language : ${lang}\n📜 Commands : ${commands.size}\n⏱️ Uptime : ${runtime(process.uptime() * 1000)}`
  );
  await reply(sock, jid, msg, 'BOT', body);
});

reg('calc', 'Kalkilatris rapid (egz: .calc 25*4+10)', async (sock, jid, msg, args) => {
  const expr = args.join(' ').trim();
  if (!expr) {
    return reply(sock, jid, msg, 'CALC', pick(jid, 'Itilize : .calc 12 * 8 + 4', 'Usage : .calc 12 * 8 + 4', 'Usage : .calc 12 * 8 + 4'));
  }
  const result = safeMathEval(expr);
  if (result === null) {
    return reply(sock, jid, msg, 'CALC', pick(jid, 'Ekspresyon matematik la pa valid.', 'Expression mathématique invalide.', 'Invalid math expression.'));
  }
  await reply(sock, jid, msg, 'CALC', `📝 ${expr}\n= *${result}*`);
});

reg('id', 'Montre ID chat la oswa moun ki mansyone a', async (sock, jid, msg, args) => {
  const target = getTargetJid(msg, args) || jid;
  await reply(sock, jid, msg, 'ID', `🆔 ${target}\n🔢 ${cleanNum(target) || '-'}`);
});

reg('myid', 'Montre pwòp ID WhatsApp ou', async (sock, jid, msg, args, ctx) => {
  const sender = ctx?.sender || msg.key.participant || jid;
  await reply(sock, jid, msg, 'MYID', `🆔 ${sender}\n📱 ${cleanNum(sender) || '-'}`);
});

reg('language', 'Chanje lang bot la (ht / fr / en)', async (sock, jid, msg, args) => {
  const choice = (args[0] || '').toLowerCase();
  if (!['ht', 'fr', 'en'].includes(choice)) {
    const cur = getLang(jid).toUpperCase();
    return reply(
      sock,
      jid,
      msg,
      'LANGUAGE',
      pick(
        jid,
        `Lang aktyèl : *${cur}*\nChwazi : .language ht | .language fr | .language en`,
        `Langue actuelle : *${cur}*\nChoisir : .language ht | .language fr | .language en`,
        `Current language : *${cur}*\nChoose : .language ht | .language fr | .language en`
      )
    );
  }
  const saved = setLangFor(jid, choice);
  const label = saved === 'ht' ? 'Kreyòl Ayisyen 🇭🇹' : saved === 'fr' ? 'Français 🇫🇷' : 'English 🇺🇸';
  await reply(sock, jid, msg, 'LANGUAGE', pick(jid, `Lang chanje sou : *${label}*`, `Langue changée en : *${label}*`, `Language set to : *${label}*`));
});

reg('private', 'Mete bot la an mòd prive (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg) => {
  db.data.settings.mode = 'private';
  db.save();
  await reply(sock, jid, msg, 'MODE', pick(jid, '🔒 Bot la kounye a an mòd *PRIVE*.', '🔒 Le bot est maintenant en mode *PRIVÉ*.', '🔒 Bot is now in *PRIVATE* mode.'));
});

reg('public', 'Mete bot la an mòd piblik (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg) => {
  db.data.settings.mode = 'public';
  db.save();
  await reply(sock, jid, msg, 'MODE', pick(jid, '🌐 Bot la kounye a an mòd *PIBLIK*.', '🌐 Le bot est maintenant en mode *PUBLIC*.', '🌐 Bot is now in *PUBLIC* mode.'));
});

reg('report', 'Voye yon rapò bay pwopriyetè a', async (sock, jid, msg, args, ctx) => {
  const note = args.join(' ').trim();
  if (!note) {
    return reply(sock, jid, msg, 'REPORT', pick(jid, 'Itilize : .report dekri pwoblèm lan', 'Usage : .report décrivez le problème', 'Usage : .report describe the issue'));
  }
  db.addLog(`REPORT: ${note}`, jid, ctx?.sender || 'unknown');
  const ownerJid = `${cleanNum(config.ownerNumber)}@s.whatsapp.net`;
  if (cleanNum(config.ownerNumber) && ownerJid !== jid) {
    try {
      await sock.sendMessage(ownerJid, {
        text: `📩 [RAPPORT NEXUS]\nDe: ${cleanNum(ctx?.sender || jid)}\nChat: ${jid}\nMessage: ${note}`
      });
    } catch {}
  }
  await reply(sock, jid, msg, 'REPORT', pick(jid, '✅ Rapò ou a anrejistre e voye bay owner la.', '✅ Votre rapport a été enregistré et envoyé.', '✅ Your report has been logged and sent to the owner.'));
});

reg('restart', 'Relanse sistèm kòmand NEXUS (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg) => {
  const { loadAll } = require('../lib/registry');
  loadAll();
  await reply(
    sock,
    jid,
    msg,
    'RESTART',
    pick(
      jid,
      `♻️ Kòmand NEXUS yo rechaje avèk siksè (${commands.size} kòmand aktif).`,
      `♻️ Commandes NEXUS rechargées avec succès (${commands.size} actives).`,
      `♻️ NEXUS commands reloaded successfully (${commands.size} active).`
    )
  );
});

reg('runtime', 'Montre konbyen tan bot la ap mache', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'RUNTIME', `⏱️ ${runtime(process.uptime() * 1000)}`);
});

reg('uptime', 'Montre uptime egzak bot la', async (sock, jid, msg) => {
  const since = new Date(Date.now() - process.uptime() * 1000).toISOString().replace('T', ' ').slice(0, 19);
  await reply(sock, jid, msg, 'UPTIME', `⏱️ ${runtime(process.uptime() * 1000)}\n📅 Depi : ${since} UTC`);
});

reg('shutdown', 'Mete bot la an mòd antretyen (owner sèlman)', { ownerOnly: true }, async (sock, jid, msg) => {
  db.data.settings.maintenance = true;
  db.data.settings.mode = 'private';
  db.save();
  await reply(
    sock,
    jid,
    msg,
    'SHUTDOWN',
    pick(
      jid,
      '🛑 Bot la mete an mòd arè / antretyen san koupe sèvè a. Sèvi ak .public pou ouvri l ankò.',
      '🛑 Bot mis en pause/maintenance sans couper le serveur. Utilisez .public pour le réactiver.',
      '🛑 Bot paused in maintenance mode without killing the host. Use .public to resume.'
    )
  );
});

reg('speed', 'Teste vitès repons bot la', async (sock, jid, msg) => {
  const t0 = Date.now();
  const sent = await sock.sendMessage(jid, { text: '⚡ ...' }, { quoted: msg });
  const ms = Date.now() - t0;
  await reply(
    sock,
    jid,
    sent || msg,
    'SPEED',
    pick(jid, `🚀 Latans : *${ms} ms*\n🧠 RAM : ${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)} MB`, `🚀 Latence : *${ms} ms*\n🧠 RAM : ${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)} MB`, `🚀 Latency : *${ms} ms*\n🧠 RAM : ${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)} MB`)
  );
});

reg('stats', 'Estatistik konplè sistèm NEXUS la', async (sock, jid, msg) => {
  const mem = process.memoryUsage();
  const usersCount = Object.keys(db.data.users || {}).length;
  const groupsCount = Object.keys(db.data.groups || {}).length;
  const body = [
    `🤖 ${config.botName} ${config.version}`,
    `📜 Kòmand : ${commands.size}`,
    `👥 Itilizatè DB : ${usersCount}`,
    `🏘️ Gwoup DB : ${groupsCount}`,
    `⚙️ Mòd : ${db.data.settings.mode || 'public'}`,
    `💾 Heap : ${(mem.heapUsed / 1024 / 1024).toFixed(1)} / ${(mem.heapTotal / 1024 / 1024).toFixed(1)} MB`,
    `🖥️ Node : ${process.version} (${os.platform()})`,
    `⏱️ Uptime : ${runtime(process.uptime() * 1000)}`
  ].join('\n');
  await reply(sock, jid, msg, 'STATS', body);
});

reg('support', 'Kòntak sipò NEXUS X ULTIMATE', async (sock, jid, msg) => {
  await reply(
    sock,
    jid,
    msg,
    'SUPPORT',
    pick(
      jid,
      `👑 Owner : ${config.ownerName}\n📱 WhatsApp : wa.me/${cleanNum(config.ownerNumber)}\n💡 Voye yon mesaj ak .report <pwoblèm>`,
      `👑 Owner : ${config.ownerName}\n📱 WhatsApp : wa.me/${cleanNum(config.ownerNumber)}\n💡 Envoyez un message avec .report <problème>`,
      `👑 Owner : ${config.ownerName}\n📱 WhatsApp : wa.me/${cleanNum(config.ownerNumber)}\n💡 Send a message with .report <issue>`
    )
  );
});

reg('version', 'Vèsyon aktyèl NEXUS X ULTIMATE', async (sock, jid, msg) => {
  await reply(
    sock,
    jid,
    msg,
    'VERSION',
    `🚀 ${config.botName}\n🏷️ Vèsyon : ${config.version}\n📦 Total Kòmand : ${commands.size}\n👑 ${config.ownerName}`
  );
});
