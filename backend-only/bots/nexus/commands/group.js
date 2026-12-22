'use strict';

const db = require('../lib/db');
const antilink = require('../lib/antilink');
const { register } = require('../lib/registry');
const {
  pick,
  getLang,
  setLangFor,
  cleanNum,
  getTargetJid,
  getContextInfo,
  getQuotedMsg,
  reply,
  getGroupInfoSafe,
  isParticipantAdmin,
  getBotJid
} = require('../lib/i18n_cmd');

function reg(name, desc, run) {
  register({ name, category: 'GROUP', desc, run });
}

function needGroup(jid, sock, msg) {
  if (!jid.endsWith('@g.us')) {
    reply(sock, jid, msg, 'GROUP', pick(jid, 'Kòmand sa a mache sèlman nan gwoup.', 'Cette commande fonctionne uniquement dans un groupe.', 'This command works only in groups.'));
    return false;
  }
  return true;
}

async function checkPerms(sock, jid, msg, ctx, { requireAdmin = false, requireBotAdmin = false } = {}) {
  if (!needGroup(jid, sock, msg)) return null;
  const meta = await getGroupInfoSafe(sock, jid);
  if (!meta) {
    await reply(sock, jid, msg, 'GROUP', pick(jid, 'Pa ka jwenn enfòmasyon gwoup la.', 'Impossible de lire les infos du groupe.', 'Could not read group info.'));
    return null;
  }
  const sender = ctx?.sender || msg.key.participant || jid;
  const isAdm = Boolean(ctx?.isOwner) || isParticipantAdmin(meta, sender);
  const botAdm = isParticipantAdmin(meta, getBotJid(sock));
  if (requireAdmin && !isAdm) {
    await reply(sock, jid, msg, 'GROUP', pick(jid, '⚠️ Fòk ou admin pou itilize kòmand sa a.', '⚠️ Vous devez être admin.', '⚠️ Admin only.'));
    return null;
  }
  if (requireBotAdmin && !botAdm) {
    await reply(sock, jid, msg, 'GROUP', pick(jid, '⚠️ Fòk bot la admin nan gwoup la anvan.', '⚠️ Le bot doit être admin d\'abord.', '⚠️ Make the bot admin first.'));
    return null;
  }
  return { meta, isAdm, botAdm, sender };
}

function groupWarns(jid) {
  if (!db.data.warns) db.data.warns = {};
  if (!db.data.warns[jid]) db.data.warns[jid] = {};
  return db.data.warns[jid];
}

function parseDurationMs(raw) {
  const s = String(raw || '').trim().toLowerCase();
  const m = s.match(/^(\d+)\s*([smhd])?$/);
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2] || 'm';
  const mult = u === 's' ? 1000 : u === 'h' ? 3600000 : u === 'd' ? 86400000 : 60000;
  return n * mult;
}

const pendingTimers = new Map();

// ─── Core Member Management ───
reg('add', 'Ajoute yon manm pa nimewo', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const num = cleanNum(args[0]);
  if (num.length < 7) return reply(sock, jid, msg, 'ADD', pick(jid, 'Itilize : .add 50958070727', 'Usage : .add 50958070727', 'Usage : .add 50958070727'));
  try {
    await sock.groupParticipantsUpdate(jid, [`${num}@s.whatsapp.net`], 'add');
    await reply(sock, jid, msg, 'ADD', pick(jid, `✅ +${num} ajoute.`, `✅ +${num} ajouté.`, `✅ +${num} added.`));
  } catch (e) {
    await reply(sock, jid, msg, 'ADD', `❌ ${e.message}`);
  }
});

reg('kick', 'Retire yon manm nan gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'KICK', pick(jid, 'Mansyone oswa reponn mesaj manm nan.', 'Mentionnez ou répondez au membre.', 'Mention or reply to the member.'));
  try {
    await sock.groupParticipantsUpdate(jid, [target], 'remove');
    await reply(sock, jid, msg, 'KICK', `🚪 @${cleanNum(target)} retire.`, [target]);
  } catch (e) {
    await reply(sock, jid, msg, 'KICK', `❌ ${e.message}`);
  }
});

reg('kickall', 'Retire tout manm ki pa admin yo', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const targets = p.meta.participants.filter((x) => !x.admin && cleanNum(x.id) !== cleanNum(getBotJid(sock))).map((x) => x.id);
  if (!targets.length) return reply(sock, jid, msg, 'KICKALL', pick(jid, 'Pa gen manm pou retire.', 'Aucun membre à retirer.', 'No non-admin members to remove.'));
  try {
    await sock.groupParticipantsUpdate(jid, targets, 'remove');
    await reply(sock, jid, msg, 'KICKALL', pick(jid, `🚪 ${targets.length} manm retire.`, `🚪 ${targets.length} membres retirés.`, `🚪 ${targets.length} members removed.`));
  } catch (e) {
    await reply(sock, jid, msg, 'KICKALL', `❌ ${e.message}`);
  }
});

reg('kickbots', 'Retire kont yo idantifye kòm bot', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const botNum = cleanNum(getBotJid(sock));
  const suspects = p.meta.participants.filter((x) => !x.admin && cleanNum(x.id) !== botNum && /bot/i.test(x.notify || x.id));
  if (!suspects.length) return reply(sock, jid, msg, 'KICKBOTS', pick(jid, 'Pa jwenn okenn bot etranje.', 'Aucun bot détecté.', 'No external bots detected.'));
  await sock.groupParticipantsUpdate(jid, suspects.map((x) => x.id), 'remove');
  await reply(sock, jid, msg, 'KICKBOTS', `🤖 ${suspects.length} retire.`);
});

reg('kickinactive', 'Retire manm san mesaj nan estatistik yo', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const analytics = require('../lib/analytics');
  const stats = analytics.getGroup(jid);
  const limit = Number(args[0]) || 5;
  const inactive = p.meta.participants
    .filter((x) => !x.admin && cleanNum(x.id) !== cleanNum(getBotJid(sock)) && !(stats.members?.[x.id]?.count > 0))
    .slice(0, limit)
    .map((x) => x.id);
  if (!inactive.length) return reply(sock, jid, msg, 'KICKINACTIVE', pick(jid, 'Tout manm yo aktif.', 'Tous les membres sont actifs.', 'All members are active.'));
  try {
    await sock.groupParticipantsUpdate(jid, inactive, 'remove');
    await reply(sock, jid, msg, 'KICKINACTIVE', `🚪 ${inactive.length} inaktif retire.`);
  } catch (e) {
    await reply(sock, jid, msg, 'KICKINACTIVE', `❌ ${e.message}`);
  }
});

reg('kickwarn', 'Retire manm ki gen plis ke 3 avètisman', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const warns = groupWarns(jid);
  const bad = Object.entries(warns).filter(([, c]) => c >= 3).map(([id]) => id);
  if (!bad.length) return reply(sock, jid, msg, 'KICKWARN', pick(jid, 'Okenn manm pa rive 3 avètisman.', 'Aucun membre à 3+ avertissements.', 'No member with 3+ warns.'));
  await sock.groupParticipantsUpdate(jid, bad, 'remove');
  bad.forEach((id) => delete warns[id]);
  db.save();
  await reply(sock, jid, msg, 'KICKWARN', `🚪 ${bad.length} manm ki te avèti retire.`);
});

reg('promote', 'Mete yon manm admin', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'PROMOTE', pick(jid, 'Mansyone yon manm.', 'Mentionnez un membre.', 'Mention a member.'));
  await sock.groupParticipantsUpdate(jid, [target], 'promote');
  await reply(sock, jid, msg, 'PROMOTE', `👑 @${cleanNum(target)} admin kounya!`, [target]);
});

reg('promoteall', 'Mete tout manm admin', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const targets = p.meta.participants.filter((x) => !x.admin).map((x) => x.id);
  if (!targets.length) return reply(sock, jid, msg, 'PROMOTEALL', pick(jid, 'Tout moun deja admin.', 'Tout le monde est déjà admin.', 'Everyone is already admin.'));
  await sock.groupParticipantsUpdate(jid, targets, 'promote');
  await reply(sock, jid, msg, 'PROMOTEALL', `👑 ${targets.length} mete admin.`);
});

reg('demote', 'Retire yon admin', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'DEMOTE', pick(jid, 'Mansyone yon admin.', 'Mentionnez un admin.', 'Mention an admin.'));
  await sock.groupParticipantsUpdate(jid, [target], 'demote');
  await reply(sock, jid, msg, 'DEMOTE', `⬇️ @${cleanNum(target)} pa admin ankò.`, [target]);
});

reg('demoteall', 'Retire tout admin eksepte bot & pwopriyetè', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const botNum = cleanNum(getBotJid(sock));
  const targets = p.meta.participants.filter((x) => x.admin && x.admin !== 'superadmin' && cleanNum(x.id) !== botNum).map((x) => x.id);
  if (!targets.length) return reply(sock, jid, msg, 'DEMOTEALL', pick(jid, 'Pa gen admin pou retire.', 'Aucun admin à rétrograder.', 'No admins to demote.'));
  await sock.groupParticipantsUpdate(jid, targets, 'demote');
  await reply(sock, jid, msg, 'DEMOTEALL', `⬇️ ${targets.length} admin retire.`);
});

reg('leave', 'Fè bot la kite gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  await reply(sock, jid, msg, 'LEAVE', pick(jid, '👋 Orevwa! NEXUS ap kite gwoup la.', '👋 Au revoir ! NEXUS quitte le groupe.', '👋 Goodbye! NEXUS is leaving.'));
  await sock.groupLeave(jid);
});

// ─── Open / Close / Lock / Mute ───
const closeHandler = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  await sock.groupSettingUpdate(jid, 'announcement');
  await reply(sock, jid, msg, 'CLOSE', pick(jid, '🔒 Gwoup la fèmen (admin sèlman ka ekri).', '🔒 Groupe fermé (admins uniquement).', '🔒 Group closed (admins only).'));
};
const openHandler = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  await sock.groupSettingUpdate(jid, 'not_announcement');
  await reply(sock, jid, msg, 'OPEN', pick(jid, '🔓 Gwoup la louvri (tout moun ka ekri).', '🔓 Groupe ouvert (tous peuvent écrire).', '🔓 Group opened (everyone can send).'));
};

reg('close', 'Fèmen gwoup la', closeHandler);
reg('mute', 'Fèmen chat gwoup la', closeHandler);
reg('mute2', 'Fèmen chat gwoup la (v2)', closeHandler);
reg('adminonly', 'Mete gwoup la admin sèlman', closeHandler);
reg('lockdown', 'Bloke gwoup la nèt', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  await sock.groupSettingUpdate(jid, 'announcement');
  await sock.groupSettingUpdate(jid, 'locked');
  await reply(sock, jid, msg, 'LOCKDOWN', pick(jid, '🚨 Lockdown aktive! Admin sèlman.', '🚨 Lockdown activé ! Admins uniquement.', '🚨 Lockdown enabled! Admins only.'));
});

reg('open', 'Louvri gwoup la', openHandler);
reg('unmute2', 'Relouvri chat gwoup la', openHandler);
reg('unlock', 'Debloke paramèt gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  await sock.groupSettingUpdate(jid, 'unlocked');
  await sock.groupSettingUpdate(jid, 'not_announcement');
  await reply(sock, jid, msg, 'UNLOCK', pick(jid, '🔓 Gwoup la debloke.', '🔓 Groupe débloqué.', '🔓 Group unlocked.'));
});

reg('restrict', 'Anpeche manm chanje enfòmasyon gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  await sock.groupSettingUpdate(jid, 'locked');
  await reply(sock, jid, msg, 'RESTRICT', pick(jid, '🔐 Admin sèlman ka modifye gwoup la.', '🔐 Admins uniquement pour modifier les infos.', '🔐 Admins only can edit group info.'));
});

reg('unrestrict', 'Pèmèt tout moun chanje enfòmasyon gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  await sock.groupSettingUpdate(jid, 'unlocked');
  await reply(sock, jid, msg, 'UNRESTRICT', pick(jid, '🔓 Tout moun ka modifye enfòmasyon gwoup la.', '🔓 Tous peuvent modifier les infos.', '🔓 Everyone can edit group info.'));
});

reg('closetime', 'Pwograme fèmti gwoup la (egz: .closetime 10m)', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const ms = parseDurationMs(args[0]);
  if (!ms) return reply(sock, jid, msg, 'CLOSETIME', pick(jid, 'Itilize : .closetime 10m | 1h | 30s', 'Usage : .closetime 10m | 1h | 30s', 'Usage : .closetime 10m | 1h | 30s'));
  if (pendingTimers.get(`${jid}:close`)) clearTimeout(pendingTimers.get(`${jid}:close`));
  const t = setTimeout(async () => {
    try { await sock.groupSettingUpdate(jid, 'announcement'); await sock.sendMessage(jid, { text: '🔒 Gwoup la fèmen otomatikman.' }); } catch {}
  }, ms);
  pendingTimers.set(`${jid}:close`, t);
  await reply(sock, jid, msg, 'CLOSETIME', `⏳ Fèmti pwograme nan *${args[0]}*.`);
});

reg('opentime', 'Pwograme ouvèti gwoup la (egz: .opentime 10m)', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const ms = parseDurationMs(args[0]);
  if (!ms) return reply(sock, jid, msg, 'OPENTIME', pick(jid, 'Itilize : .opentime 10m | 1h | 30s', 'Usage : .opentime 10m | 1h | 30s', 'Usage : .opentime 10m | 1h | 30s'));
  if (pendingTimers.get(`${jid}:open`)) clearTimeout(pendingTimers.get(`${jid}:open`));
  const t = setTimeout(async () => {
    try { await sock.groupSettingUpdate(jid, 'not_announcement'); await sock.sendMessage(jid, { text: '🔓 Gwoup la louvri otomatikman.' }); } catch {}
  }, ms);
  pendingTimers.set(`${jid}:open`, t);
  await reply(sock, jid, msg, 'OPENTIME', `⏳ Ouvèti pwograme nan *${args[0]}*.`);
});

reg('mutelist', 'Lis gwoup ki an mòd fèmen / adminonly', async (sock, jid, msg) => {
  const meta = await getGroupInfoSafe(sock, jid);
  const g = jid.endsWith('@g.us') ? db.getGroup(jid) : {};
  const body = `🔒 Announce : ${meta?.announce ? 'ON' : 'OFF'}\n🔗 Antilink : ${g.antilink ? 'ON' : 'OFF'}\n🛡️ Antispam : ${g.antispam ? 'ON' : 'OFF'}\n🌊 Antiflood : ${g.antiflood ? 'ON' : 'OFF'}`;
  await reply(sock, jid, msg, 'MUTELIST', body);
});

reg('ephemeral', 'Chanje mesaj ki disparèt yo (0 / 24h / 7d / 90d)', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const map = { '0': 0, off: 0, '24h': 86400, '7d': 604800, '90d': 7776000 };
  const val = map[(args[0] || '').toLowerCase()];
  if (val === undefined) return reply(sock, jid, msg, 'EPHEMERAL', 'Usage: .ephemeral off | 24h | 7d | 90d');
  try {
    await sock.groupToggleEphemeral(jid, val);
    await reply(sock, jid, msg, 'EPHEMERAL', `⏱️ Ephemeral = *${args[0]}*`);
  } catch (e) {
    await reply(sock, jid, msg, 'EPHEMERAL', `❌ ${e.message}`);
  }
});

// ─── Tagging & Mentions ───
async function doTagAll(sock, jid, msg, args, ctx, hide = false) {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const ids = p.meta.participants.map((x) => x.id);
  const note = args.join(' ').trim() || (hide ? '📢' : '📢 TAG ALL');
  if (hide) {
    return sock.sendMessage(jid, { text: note, mentions: ids }, { quoted: msg });
  }
  const list = ids.map((id) => `➤ @${cleanNum(id)}`).join('\n');
  await sock.sendMessage(jid, { text: `${note}\n\n${list}`, mentions: ids }, { quoted: msg });
}

reg('tagall', 'Mansyone tout manm gwoup la', (s, j, m, a, c) => doTagAll(s, j, m, a, c, false));
reg('tagall2', 'Mansyone tout manm gwoup la (v2)', (s, j, m, a, c) => doTagAll(s, j, m, a, c, false));
reg('hidetag', 'Voye mesaj kache ak tout mansyon yo', (s, j, m, a, c) => doTagAll(s, j, m, a, c, true));
reg('hidetag2', 'Voye mesaj kache ak tout mansyon yo (v2)', (s, j, m, a, c) => doTagAll(s, j, m, a, c, true));
reg('announce', 'Fè yon anons pou tout gwoup la', (s, j, m, a, c) => doTagAll(s, j, m, ['📣', ...a], c, true));

const tagAdminsFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const admins = p.meta.participants.filter((x) => x.admin).map((x) => x.id);
  const note = args.join(' ').trim() || pick(jid, '👑 Admins gwoup la:', '👑 Admins du groupe :', '👑 Group admins:');
  await sock.sendMessage(jid, { text: `${note}\n${admins.map((id) => `• @${cleanNum(id)}`).join('\n')}`, mentions: admins }, { quoted: msg });
};
reg('tagadmin', 'Mansyone tout admin yo', tagAdminsFn);
reg('tagadmins2', 'Mansyone tout admin yo (v2)', tagAdminsFn);
reg('admins', 'Afiche lis admin yo', tagAdminsFn);
reg('admingroup', 'Montre tout admin gwoup la', tagAdminsFn);

reg('tagrandom', 'Mansyone yon manm o aza', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const chosen = p.meta.participants[Math.floor(Math.random() * p.meta.participants.length)];
  await sock.sendMessage(jid, { text: `🎲 ${args.join(' ') || ''} @${cleanNum(chosen.id)}`.trim(), mentions: [chosen.id] }, { quoted: msg });
});

reg('randomadmin', 'Chwazi yon admin o aza', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const admins = p.meta.participants.filter((x) => x.admin);
  if (!admins.length) return reply(sock, jid, msg, 'ADMIN', 'Pa gen admin.');
  const chosen = admins[Math.floor(Math.random() * admins.length)];
  await sock.sendMessage(jid, { text: `👑 @${cleanNum(chosen.id)}`, mentions: [chosen.id] }, { quoted: msg });
});

reg('shuffle', 'Melanje lis manm yo o aza', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const list = [...p.meta.participants].sort(() => Math.random() - 0.5).slice(0, 20);
  await reply(sock, jid, msg, 'SHUFFLE', list.map((x, i) => `${i + 1}. @${cleanNum(x.id)}`).join('\n'), list.map((x) => x.id));
});

// ─── Group Info / Links / Metadata ───
const infoFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const m = p.meta;
  const admins = m.participants.filter((x) => x.admin).length;
  const created = m.creation ? new Date(m.creation * 1000).toLocaleDateString() : '-';
  const body = [
    `📛 Non : ${m.subject}`,
    `🆔 ID : ${m.id}`,
    `👥 Manm : ${m.participants.length} (${admins} admin)`,
    `📅 Kreye : ${created}`,
    `🔒 Announce : ${m.announce ? 'ON' : 'OFF'}`,
    m.desc ? `📝 Desc : ${String(m.desc).slice(0, 120)}` : ''
  ].filter(Boolean).join('\n');
  await reply(sock, jid, msg, 'GROUP INFO', body);
};
reg('ginfo', 'Enfòmasyon detaye sou gwoup la', infoFn);
reg('groupinfo2', 'Enfòmasyon gwoup la (v2)', infoFn);

const linkFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireBotAdmin: true });
  if (!p) return;
  try {
    const code = await sock.groupInviteCode(jid);
    await reply(sock, jid, msg, 'LINK', `🔗 https://chat.whatsapp.com/${code}`);
  } catch (e) {
    await reply(sock, jid, msg, 'LINK', `❌ ${e.message}`);
  }
};
reg('link', 'Jwenn lyen envitasyon gwoup la', linkFn);
reg('grouplink2', 'Jwenn lyen gwoup la (v2)', linkFn);
reg('invite', 'Lyen envitasyon gwoup la', linkFn);
reg('ginvite', 'Lyen envitasyon gwoup la', linkFn);

const revokeFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const code = await sock.groupRevokeInvite(jid);
  await reply(sock, jid, msg, 'REVOKE', `♻️ Nouvo lyen : https://chat.whatsapp.com/${code}`);
};
reg('revoke', 'Reyinisyalize lyen gwoup la', revokeFn);
reg('linkreset', 'Reyinisyalize lyen gwoup la', revokeFn);

reg('gname', 'Afiche non gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (p) await reply(sock, jid, msg, 'GNAME', `📛 ${p.meta.subject}`);
});
reg('groupid', 'Afiche ID gwoup la', async (sock, jid, msg) => {
  if (needGroup(jid, sock, msg)) await reply(sock, jid, msg, 'GROUPID', `🆔 ${jid}`);
});
reg('groupcreated', 'Dat kreyasyon gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const dt = p.meta.creation ? new Date(p.meta.creation * 1000).toISOString().slice(0, 10) : '-';
  await reply(sock, jid, msg, 'GROUPCREATED', `📅 ${dt}`);
});
reg('groupowner', 'Montre kreyatè gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const owner = p.meta.owner || p.meta.participants.find((x) => x.admin === 'superadmin')?.id;
  if (!owner) return reply(sock, jid, msg, 'OWNER', 'Pa disponib.');
  await reply(sock, jid, msg, 'OWNER', `👑 @${cleanNum(owner)}`, [owner]);
});
reg('gcount', 'Kantite manm nan gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (p) await reply(sock, jid, msg, 'GCOUNT', `👥 ${p.meta.participants.length} manm`);
});
reg('members', 'Afiche lis manm gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const list = p.meta.participants.slice(0, 50).map((x, i) => `${i + 1}. @${cleanNum(x.id)}${x.admin ? ' 👑' : ''}`);
  await reply(sock, jid, msg, 'MEMBERS', list.join('\n'), p.meta.participants.slice(0, 50).map((x) => x.id));
});
reg('newmembers', 'Dènye manm ki antre yo', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const list = p.meta.participants.slice(-10).reverse();
  await reply(sock, jid, msg, 'NEWMEMBERS', list.map((x, i) => `${i + 1}. @${cleanNum(x.id)}`).join('\n'), list.map((x) => x.id));
});
reg('oldmembers', 'Premye manm gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const list = p.meta.participants.slice(0, 10);
  await reply(sock, jid, msg, 'OLDMEMBERS', list.map((x, i) => `${i + 1}. @${cleanNum(x.id)}`).join('\n'), list.map((x) => x.id));
});
reg('checkadmin', 'Tcheke si ou admin', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  await reply(sock, jid, msg, 'CHECKADMIN', p.isAdm ? '✅ Wi, ou admin.' : '❌ Non, ou pa admin.');
});
reg('checkbotadmin', 'Tcheke si bot la admin', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  await reply(sock, jid, msg, 'CHECKBOTADMIN', p.botAdm ? '✅ Wi, bot la admin.' : '❌ Non, bot la pa admin.');
});

// ─── Subject / Description / Avatar ───
const setNameFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const name = args.join(' ').trim();
  if (!name) return reply(sock, jid, msg, 'SETNAME', 'Usage: .setname Nouvo Non');
  await sock.groupUpdateSubject(jid, name);
  await reply(sock, jid, msg, 'SETNAME', `✅ Non gwoup la chanje : *${name}*`);
};
reg('setname', 'Chanje non gwoup la', setNameFn);
reg('setsubject2', 'Chanje non gwoup la (v2)', setNameFn);

const setDescFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  const desc = args.join(' ').trim();
  if (!desc) return reply(sock, jid, msg, 'SETDESC', 'Usage: .setdesc deskripsyon');
  await sock.groupUpdateDescription(jid, desc);
  await reply(sock, jid, msg, 'SETDESC', '✅ Deskripsyon mete ajou.');
};
reg('setdesc', 'Chanje deskripsyon gwoup la', setDescFn);
reg('setdesc2', 'Chanje deskripsyon gwoup la (v2)', setDescFn);
reg('setdesc3', 'Chanje deskripsyon gwoup la (v3)', setDescFn);

const gavatarFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  try {
    const url = await sock.profilePictureUrl(jid, 'image');
    await sock.sendMessage(jid, { image: { url }, caption: `🖼️ ${p.meta.subject}` }, { quoted: msg });
  } catch {
    await reply(sock, jid, msg, 'GAVATAR', 'Gwoup la pa gen foto profil.');
  }
};
reg('gavatar', 'Afiche foto gwoup la', gavatarFn);
reg('avatar', 'Afiche foto profil yon itilizatè oswa gwoup', async (sock, jid, msg, args) => {
  const target = getTargetJid(msg, args) || jid;
  try {
    const url = await sock.profilePictureUrl(target, 'image');
    await sock.sendMessage(jid, { image: { url }, caption: `🖼️ ${cleanNum(target)}` }, { quoted: msg });
  } catch {
    await reply(sock, jid, msg, 'AVATAR', 'Pa ka jwenn foto profil sa a.');
  }
});

// ─── Requests / Approval ───
reg('requestlist', 'Lis demann pou antre nan gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  try {
    const list = await sock.groupRequestParticipantsList(jid);
    if (!list?.length) return reply(sock, jid, msg, 'REQUESTLIST', 'Pa gen demann an atant.');
    await reply(sock, jid, msg, 'REQUESTLIST', list.map((x, i) => `${i + 1}. ${cleanNum(x.jid)}`).join('\n'));
  } catch (e) {
    await reply(sock, jid, msg, 'REQUESTLIST', `❌ ${e.message}`);
  }
});

reg('approveall', 'Aksepte tout demann pou antre yo', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  try {
    const list = await sock.groupRequestParticipantsList(jid);
    if (!list?.length) return reply(sock, jid, msg, 'APPROVEALL', 'Pa gen demann.');
    await sock.groupRequestParticipantsUpdate(jid, list.map((x) => x.jid), 'approve');
    await reply(sock, jid, msg, 'APPROVEALL', `✅ ${list.length} demann aksepte.`);
  } catch (e) {
    await reply(sock, jid, msg, 'APPROVEALL', `❌ ${e.message}`);
  }
});

reg('rejectall', 'Refize tout demann pou antre yo', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true, requireBotAdmin: true });
  if (!p) return;
  try {
    const list = await sock.groupRequestParticipantsList(jid);
    if (!list?.length) return reply(sock, jid, msg, 'REJECTALL', 'Pa gen demann.');
    await sock.groupRequestParticipantsUpdate(jid, list.map((x) => x.jid), 'reject');
    await reply(sock, jid, msg, 'REJECTALL', `🚫 ${list.length} demann refize.`);
  } catch (e) {
    await reply(sock, jid, msg, 'REJECTALL', `❌ ${e.message}`);
  }
});

// ─── Delete Message ───
reg('del', 'Efase mesaj ou reponn lan', async (sock, jid, msg, args, ctx) => {
  const q = getQuotedMsg(msg);
  const cinfo = getContextInfo(msg);
  if (!q || !cinfo?.stanzaId) return reply(sock, jid, msg, 'DEL', pick(jid, 'Reponn mesaj ou vle efase a ak *.del*.', 'Répondez au message à supprimer avec *.del*.', 'Reply to the message to delete with *.del*.'));
  const key = {
    remoteJid: jid,
    fromMe: cleanNum(cinfo.participant) === cleanNum(getBotJid(sock)),
    id: cinfo.stanzaId,
    participant: cinfo.participant
  };
  try {
    await sock.sendMessage(jid, { delete: key });
  } catch (e) {
    await reply(sock, jid, msg, 'DEL', `❌ ${e.message}`);
  }
});

// ─── Warnings ───
reg('warn', 'Bay yon manm avètisman (3 = kick)', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'WARN', 'Mansyone yon manm.');
  const warns = groupWarns(jid);
  warns[target] = (warns[target] || 0) + 1;
  db.save();
  const count = warns[target];
  if (count >= 3 && p.botAdm) {
    try {
      await sock.groupParticipantsUpdate(jid, [target], 'remove');
      delete warns[target];
      db.save();
      return reply(sock, jid, msg, 'WARN', `🚨 @${cleanNum(target)} rive 3/3 avètisman epi retire!`, [target]);
    } catch {}
  }
  await reply(sock, jid, msg, 'WARN', `⚠️ @${cleanNum(target)} gen *${count}/3* avètisman.`, [target]);
});

reg('warnall', 'Bay tout manm ki pa admin 1 avètisman', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const warns = groupWarns(jid);
  const targets = p.meta.participants.filter((x) => !x.admin);
  for (const t of targets) warns[t.id] = (warns[t.id] || 0) + 1;
  db.save();
  await reply(sock, jid, msg, 'WARNALL', `⚠️ ${targets.length} manm resevwa 1 avètisman.`);
});

const warningsFn = async (sock, jid, msg, args) => {
  const warns = groupWarns(jid);
  const target = getTargetJid(msg, args);
  if (target) {
    return reply(sock, jid, msg, 'WARNINGS', `⚠️ @${cleanNum(target)} : *${warns[target] || 0}/3*`, [target]);
  }
  const entries = Object.entries(warns).filter(([, c]) => c > 0);
  if (!entries.length) return reply(sock, jid, msg, 'WARNINGS', '✅ Pa gen okenn avètisman aktif.');
  await reply(sock, jid, msg, 'WARNINGS', entries.map(([id, c]) => `• @${cleanNum(id)} : ${c}/3`).join('\n'), entries.map(([id]) => id));
};
reg('warnings', 'Afiche avètisman manm yo', warningsFn);
reg('listwarns', 'Lis avètisman gwoup la', warningsFn);

reg('unwarn', 'Retire 1 avètisman sou yon manm', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const target = getTargetJid(msg, args);
  if (!target) return reply(sock, jid, msg, 'UNWARN', 'Mansyone yon manm.');
  const warns = groupWarns(jid);
  warns[target] = Math.max(0, (warns[target] || 0) - 1);
  if (warns[target] === 0) delete warns[target];
  db.save();
  await reply(sock, jid, msg, 'UNWARN', `✅ @${cleanNum(target)} gen *${warns[target] || 0}/3* avètisman.`, [target]);
});

const clearWarnsFn = async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  db.data.warns[jid] = {};
  db.save();
  await reply(sock, jid, msg, 'CLEARWARNS', '✅ Tout avètisman gwoup la efase.');
};
reg('clearwarns', 'Efase tout avètisman gwoup la', clearWarnsFn);
reg('unwarnall', 'Retire tout avètisman gwoup la', clearWarnsFn);

// ─── Protection Toggles ───
function makeToggle(name, field, label, onSync) {
  reg(name, `Limen/Etenn ${label}`, async (sock, jid, msg, args, ctx) => {
    const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
    if (!p) return;
    const g = db.getGroup(jid);
    const arg = (args[0] || '').toLowerCase();
    const next = arg === 'on' ? true : arg === 'off' ? false : !g[field];
    g[field] = next;
    db.save();
    if (onSync) onSync(jid, next);
    await reply(sock, jid, msg, name.toUpperCase(), `${label} : *${next ? 'ON ✅' : 'OFF ❌'}*`);
  });
}

makeToggle('antilink', 'antilink', 'Antilink', (jid, v) => antilink.set(jid, v));
makeToggle('antilink2', 'antilink', 'Antilink v2', (jid, v) => antilink.set(jid, v));
makeToggle('antispam', 'antispam', 'Antispam');
makeToggle('antiflood', 'antiflood', 'Antiflood');
makeToggle('welcome', 'welcome', 'Welcome');
makeToggle('welcome2', 'welcome', 'Welcome v2');
makeToggle('goodbye', 'goodbye', 'Goodbye');
makeToggle('goodbye2', 'goodbye', 'Goodbye v2');

// ─── Welcome / Goodbye / Rules / Lang Messages ───
reg('setwelcome', 'Defini mesaj byenvini gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const text = args.join(' ').trim();
  if (!text) return reply(sock, jid, msg, 'SETWELCOME', 'Usage: .setwelcome Byenvini @user!');
  db.getGroup(jid).welcomeText = text;
  db.save();
  await reply(sock, jid, msg, 'SETWELCOME', `✅ Mesaj welcome sove :\n${text}`);
});
reg('getwelcome', 'Afiche mesaj byenvini gwoup la', async (sock, jid, msg) => {
  if (!needGroup(jid, sock, msg)) return;
  const t = db.getGroup(jid).welcomeText || pick(jid, 'Byenvini @user nan gwoup la! 🎉', 'Bienvenue @user ! 🎉', 'Welcome @user! 🎉');
  await reply(sock, jid, msg, 'GETWELCOME', t);
});
reg('setgoodbye', 'Defini mesaj orevwa gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const text = args.join(' ').trim();
  if (!text) return reply(sock, jid, msg, 'SETGOODBYE', 'Usage: .setgoodbye Orevwa @user!');
  db.getGroup(jid).goodbyeText = text;
  db.save();
  await reply(sock, jid, msg, 'SETGOODBYE', `✅ Mesaj goodbye sove :\n${text}`);
});
reg('getgoodbye', 'Afiche mesaj orevwa gwoup la', async (sock, jid, msg) => {
  if (!needGroup(jid, sock, msg)) return;
  const t = db.getGroup(jid).goodbyeText || pick(jid, 'Orevwa @user! 👋', 'Au revoir @user ! 👋', 'Goodbye @user! 👋');
  await reply(sock, jid, msg, 'GETGOODBYE', t);
});
reg('setrules', 'Defini règ gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const text = args.join(' ').trim();
  if (!text) return reply(sock, jid, msg, 'SETRULES', 'Usage: .setrules 1. Respè...');
  db.getGroup(jid).rules = text;
  db.save();
  await reply(sock, jid, msg, 'SETRULES', '✅ Règ gwoup la sove.');
});
const rulesFn = async (sock, jid, msg) => {
  if (!needGroup(jid, sock, msg)) return;
  const r = db.getGroup(jid).rules || pick(jid, 'Poko gen règ defini. Admin ka itilize .setrules.', 'Aucune règle définie. Utilisez .setrules.', 'No rules set. Admins can use .setrules.');
  await reply(sock, jid, msg, 'RULES', r);
};
reg('rules', 'Afiche règ gwoup la', rulesFn);
reg('getrules2', 'Afiche règ gwoup la (v2)', rulesFn);

reg('setlanggroup', 'Chanje lang gwoup la (ht / fr / en)', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx, { requireAdmin: true });
  if (!p) return;
  const lang = (args[0] || '').toLowerCase();
  if (!['ht', 'fr', 'en'].includes(lang)) return reply(sock, jid, msg, 'SETLANGGROUP', 'Usage: .setlanggroup ht | fr | en');
  const saved = setLangFor(jid, lang);
  await reply(sock, jid, msg, 'SETLANGGROUP', `✅ Lang gwoup la : *${saved.toUpperCase()}*`);
});
reg('getlanggroup', 'Montre lang gwoup la', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'GETLANGGROUP', `🌐 Lang : *${getLang(jid).toUpperCase()}*`);
});

reg('groupsettings', 'Montre tout paramèt gwoup la', async (sock, jid, msg, args, ctx) => {
  const p = await checkPerms(sock, jid, msg, ctx);
  if (!p) return;
  const g = db.getGroup(jid);
  const body = [
    `📛 ${p.meta.subject}`,
    `🌐 Lang : ${getLang(jid).toUpperCase()}`,
    `🔗 Antilink : ${g.antilink ? 'ON' : 'OFF'}`,
    `🛡️ Antispam : ${g.antispam ? 'ON' : 'OFF'}`,
    `🌊 Antiflood : ${g.antiflood ? 'ON' : 'OFF'}`,
    `👋 Welcome : ${g.welcome ? 'ON' : 'OFF'}`,
    `👋 Goodbye : ${g.goodbye ? 'ON' : 'OFF'}`,
    `🔒 Announce : ${p.meta.announce ? 'ON' : 'OFF'}`
  ].join('\n');
  await reply(sock, jid, msg, 'GROUPSETTINGS', body);
});

const groupMenuFn = async (sock, jid, msg) => {
  const body = [
    '🛡️ .antilink .antispam .antiflood .lockdown .unlock',
    '👥 .add .kick .promote .demote .tagall .hidetag',
    '⚠️ .warn .warnings .unwarn .clearwarns .kickwarn',
    '⚙️ .open .close .setname .setdesc .setrules .rules',
    '👋 .welcome .goodbye .setwelcome .setgoodbye',
    '📊 .poll .vote .ginfo .link .revoke .admins'
  ].join('\n');
  await reply(sock, jid, msg, 'GROUP MENU', body);
};
reg('groupmenu', 'Meni rapid kòmand gwoup yo', groupMenuFn);
reg('grouphelp', 'Èd sou kòmand gwoup yo', groupMenuFn);

// ─── Polls & Votes ───
async function sendPoll(sock, jid, msg, args) {
  const raw = args.join(' ').trim();
  const parts = raw.split('|').map((s) => s.trim()).filter(Boolean);
  if (parts.length < 3) {
    return reply(sock, jid, msg, 'POLL', 'Usage: .poll Kesyon | Opsyon 1 | Opsyon 2');
  }
  const [name, ...values] = parts;
  await sock.sendMessage(jid, { poll: { name, values: values.slice(0, 12), selectableCount: 1 } }, { quoted: msg });
}
reg('poll', 'Kreye yon sondaj WhatsApp', sendPoll);
reg('poll2', 'Kreye yon sondaj WhatsApp (v2)', sendPoll);
reg('vote', 'Kreye yon vòt rapid (wi / non oswa opsyon ak |)', async (sock, jid, msg, args) => {
  const raw = args.join(' ').trim();
  if (!raw) return reply(sock, jid, msg, 'VOTE', 'Usage: .vote Kesyon (oswa .vote Kesyon | A | B)');
  if (raw.includes('|')) return sendPoll(sock, jid, msg, args);
  await sock.sendMessage(jid, { poll: { name: raw, values: ['✅ Wi / Oui / Yes', '❌ Non / No'], selectableCount: 1 } }, { quoted: msg });
});
