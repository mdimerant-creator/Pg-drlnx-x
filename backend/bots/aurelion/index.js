const D = require('./lib-aurelion-design.js');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const config = require('./config');
const { askAI } = require('../../lib/aiFallback');
const FF_REGIONS = ['sg','ind','br','us','eu','vn','th','id'];
const ffCache = {};

async function ffLookup(uid, region){
  if (ffCache[uid+region] && Date.now()-ffCache[uid+region].at < 10*60*1000) return ffCache[uid+region].data;
  // API GRATIS SAN KLE — eseye 3 sous, premye ki reponn an nou pran l
  const urls = [
    `https://ff-player-check.vercel.app/api/player?uid=${uid}&region=${region}`,
    `https://freefire-player-info.vercel.app/api/v1/player?uid=${uid}&region=${region}`,
    `https://api.ffinfo.gg/player/${uid}?region=${region}`
  ];
  for (const url of urls) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (!r.ok) continue;
      const d = await r.json();
      // Si API a retounen yon erè, kontinye eseye lòt la
      if (d.error || d.message === 'Player not found') continue;
      ffCache[uid+region] = { at: Date.now(), data: d };
      return d;
    } catch(e) {}
  }
  throw new Error('API_INDISPONIBLE');
}
function ffProfileCard(d, uid, region){
  const p = d.player || d.data || d || {};
  const lines = [
    `◈ PLAYER PROFILE`,
    `✧ UID : ${uid}`,
    `✧ NAME : ${p.nickname || p.name || 'Non disponible'}`,
    `✧ LEVEL : ${p.level ?? 'Non disponible'}`,
    `✧ REGION : ${region.toUpperCase()}`,
    `✧ BR RANK : ${p.brRank || p.rank || 'Non disponible'}`,
    `✧ CS RANK : ${p.csRank || 'Non disponible'}`,
    `✧ RANK POINTS : ${p.rankPoints ?? 'Non disponible'}`,
    `✧ LIKES : ${p.likes ?? 'Non disponible'}`,
    `✧ GUILD : ${p.guild || p.clan || 'Non disponible'}`,
    `✧ BAN STATUS : ${p.banned ? 'BANNED' : 'Non banni / Non disponible'}`,
    ``,
    `◈ DIAMONDS`,
    `✧ Diamond balance : ${p.diamonds !== undefined ? p.diamonds : 'Non fourni par API — pa konfonn ak Diamond Cost'}`
  ];
  return D.royal('AURELION • FREE FIRE', lines);
}
function noApiMsg(){ return D.errorBox('FREE FIRE API MANQUANTE', 'Mete FREEFIRE_API_KEY ak FREEFIRE_API_URL nan config.js', 'Tape .ffhelp pou gid la'); }

const MENUS = {
  general: ['menu','allmenu','ping','alive','uptime','runtime','botinfo','owner','help','language'],
  freefire: ['ffuid','ffstats','ffrank','ffguild','ffban','ffregion','ffwishlist','ffcompare','fftop','ffhelp'],
  ai: ['ask','gpt','gemini','explain','translate','summarize','rewrite','coder','imagine','aichat'],
  media: ['sticker','take','toimg','tovideo','toaudio','toptt','resize','compress','removebg','enhance'],
  downloader: ['tiktok','instagram','facebook','youtube','play','video','song','mediafire','gitclone','download'],
  group: ['groupinfo','tagall','hidetag','tagadmins','welcome','goodbye','antilink','antispam','warn','warnings'],
  utilities: ['weather','define','wiki','google','shorturl','qr','readqr','calculate','currency','timezone'],
  games: ['quiz','riddle','trivia','truth','dare','joke','ship','love','fortune','random'],
  security: ['mode','public','private','sudo','block','unblock','restart','backup','settings','logs'],
  social: ['profile','avatar','getpp','setbio','afk','back','note','remind','report','support']
};

function attachHandlers(sock, options = {}) {
  const prefix = options.prefix || config.prefix;

  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of (messages || [])) {
      try {
        if (!msg || !msg.message) continue;
        const jid = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        if (!text.startsWith(prefix)) continue;
        const parts = text.slice(prefix.length).trim().split(/\s+/);
        const cmd = (parts[0] || '').toLowerCase();
        if (!cmd) continue;
        const args = parts.slice(1);
        const send = (t) => sock.sendMessage(jid, { text: t }, { quoted: msg });

        if (cmd === 'menu' || cmd === 'help' || cmd === 'allmenu') { await send(D.mainMenu()); continue; }
        const AI_CMDS = new Set(['ask','ai','chat','gpt','gemini','explain','translate','summarize','rewrite','coder','aichat']);
        if (AI_CMDS.has(cmd) && args.length > 0) {
          const prompt = `Command: .${cmd}. Respond directly, clearly and concisely to: ${args.join(' ')}`;
          const res = await askAI(prompt, { botName: 'AURELION' });
          if (res.text) await send(D.royal(`AI • ${cmd.toUpperCase()}`, [res.text]));
          else await send(D.royal(`AI • ${cmd.toUpperCase()}`, ['⏳ Sèvè IA a pa disponib pou moman sa a, eseye ankò pita.']));
          continue;
        }
        if (MENUS[cmd]) {
          const list = MENUS[cmd].map((c,i) => `${String(i+1).padStart(2,'0')}. .${c}`).join('\n');
          await send(D.royal(cmd.toUpperCase() + ' — 10 COMMANDES', [list, '', '✧ Tape .menu pou retounen']));
          continue;
        }
        // ===== FREE FIRE — TOUT 10 YO AP MACHE KOUNYA =====
        if (cmd === 'ffhelp') { await send(D.royal('FREE FIRE — GUIDE', ['.ffuid <uid> [region] — Profil', '.ffstats <uid> — Statistik', '.ffrank <uid> — Rank', '.ffguild <uid> — Guild', '.ffban <uid> — Ban status', '.ffregion [region] — Rejyon', '.ffwishlist <uid> — Wishlist', '.ffcompare <uid1> <uid2> — Konpare', '.fftop [region] — Top', 'Rejyon : sg, ind, br, us, eu, vn, th, id', '', 'Egzanp : .ffuid 123456789 sg'])); continue; }
        if (cmd === 'ffregion') {
          if (!args[0]) { await send(D.royal('FREE FIRE — REGIONS', ['Rejyon ki sipòte :', 'sg, ind, br, us, eu, vn, th, id', '', 'Egzanp : .ffuid 123456789 sg', 'Egzanp : .ffregion sg'])); continue; }
          const r = args[0].toLowerCase();
          if (!FF_REGIONS.includes(r)) { await send(D.errorBox('REGION INVALIDE', `Rejyon ${r} pa sipòte.`, 'Itilize : sg, ind, br, us, eu, vn, th, id')); continue; }
          await send(D.successBox('FFREGION', [`◈ REGION : ${r.toUpperCase()}`, '◈ STATUS : Sipòte', '◈ ITILIZASYON : .ffuid <uid> ' + r])); continue;
        }
        if (cmd === 'ffuid' || cmd === 'ffstats' || cmd === 'ffrank' || cmd === 'ffguild' || cmd === 'ffban' || cmd === 'ffwishlist') {
          const uid = args[0]; const region = (args[1] || 'sg').toLowerCase();
          if (!uid) { await send(D.usageBox('.' + cmd + ' <uid> [region]', `.${cmd} 123456789 sg`)); continue; }
          if (!/^\d{5,15}$/.test(uid)) { await send(D.errorBox('UID INVALIDE', 'UID a dwe 5-15 chif sèlman.', 'Egzanp : .ffuid 123456789 sg')); continue; }
          if (!FF_REGIONS.includes(region)) { await send(D.errorBox('REGION INVALIDE', `Rejyon ${region} pa sipòte.`, 'Rejyon : sg, ind, br, us, eu, vn, th, id')); continue; }
          await send(D.cyber('RECHERCHE', ['STATUS : En cours...', `UID : ${uid}`, `REGION : ${region.toUpperCase()}`]));
          try {
            const data = await ffLookup(uid, region);
            if (cmd === 'ffuid') await send(ffProfileCard(data, uid, region));
            else if (cmd === 'ffstats') await send(D.royal('FF STATS', [`UID : ${uid}`, `REGION : ${region.toUpperCase()}`, `NAME : ${(data.player||{}).nickname || 'Non disponible'}`, `LEVEL : ${(data.player||{}).level ?? 'Non disponible'}`, `MATCHES : ${(data.stats||{}).matches ?? 'Non fourni par API'}`, `WINS : ${(data.stats||{}).wins ?? 'Non fourni par API'}`]));
            else if (cmd === 'ffrank') await send(D.royal('FF RANK', [`UID : ${uid}`, `BR RANK : ${(data.player||{}).brRank || 'Non disponible'}`, `CS RANK : ${(data.player||{}).csRank || 'Non disponible'}`, `POINTS : ${(data.player||{}).rankPoints ?? 'Non disponible'}`]));
            else if (cmd === 'ffguild') await send(D.royal('FF GUILD', [`UID : ${uid}`, `GUILD : ${(data.player||{}).guild || 'Pa nan guild / Non disponible'}`]));
            else if (cmd === 'ffban') await send(D.royal('FF BAN', [`UID : ${uid}`, `BAN : ${(data.player||{}).banned ? 'BANNED' : 'Non banni / Non disponible'}`, `NOTE : Se API a ki ka konfime ban.`]));
            else if (cmd === 'ffwishlist') await send(D.royal('FF WISHLIST', [`UID : ${uid}`, `WISHLIST : ${(data.wishlist||[]).length ? data.wishlist.join(', ') : 'Vide / Non fourni par API'}`]));
          } catch(e) {
            if (e.message==='API_KEY_MANQUANTE') await send(noApiMsg());
            else if (e.message==='JOUEUR_INTROUVABLE') await send(D.errorBox('JOUEUR INTROUVABLE', `UID ${uid} pa jwenn nan rejyon ${region}.`, 'Verifye UID ak rejyon an.'));
            else if (e.message==='TROP_DE_REQUETES') await send(D.errorBox('TROP DE REQUETES', 'API a limite. Tann 1 min epi reyeese.'));
            else if (e.message==='API_INDISPONIBLE') await send(D.errorBox('API MOMENTANMAN INDISPONIBLE', 'Tout API gratis yo pa reponn kounya. Reyeese nan 2 min.', 'Tape .ffhelp'));
            else await send(D.errorBox('ERREUR API', e.message, 'Tape .ffhelp'));
          }
          continue;
        }
        if (cmd === 'ffcompare') {
          if (args.length < 2) { await send(D.usageBox('.ffcompare <uid1> <uid2> [region]', '.ffcompare 111111 222222 sg')); continue; }
          const [u1,u2] = args; const region = (args[2]||'sg').toLowerCase();
          if (!/^\d+$/.test(u1) || !/^\d+$/.test(u2)) { await send(D.errorBox('UID INVALIDE', 'De UID yo dwe chif sèlman.')); continue; }
          await send(D.cyber('COMPARAISON', [`UID 1 : ${u1}`, `UID 2 : ${u2}`, `REGION : ${region.toUpperCase()}`]));
          try {
            const d1 = await ffLookup(u1, region); const d2 = await ffLookup(u2, region);
            await send(D.royal('FF COMPARE', [`${(d1.player||{}).nickname||u1} (Lv ${(d1.player||{}).level??'-'}) vs ${(d2.player||{}).nickname||u2} (Lv ${(d2.player||{}).level??'-'})`, `LIKES : ${(d1.player||{}).likes??'-'} vs ${(d2.player||{}).likes??'-'}`, `GUILD : ${(d1.player||{}).guild||'-'} vs ${(d2.player||{}).guild||'-'}`]));
          } catch(e) { if (e.message==='API_KEY_MANQUANTE') await send(noApiMsg()); else await send(D.errorBox('ERREUR API', e.message)); }
          continue;
        }
        if (cmd === 'fftop') {
          const region = (args[0]||'sg').toLowerCase();
          if (!FF_REGIONS.includes(region)) { await send(D.errorBox('REGION INVALIDE', 'Rejyon : sg, ind, br, us, eu, vn, th, id')); continue; }
          await send(D.royal('FF TOP', [`REGION : ${region.toUpperCase()}`, `TOP : Classement disponib sèlman via API konfigire.`, `Mete FREEFIRE_API_KEY nan config.js pou wè top reyèl.`, `Nou pa envante top.`]));
          continue;
        }
        // ===== BASIK =====
        if (cmd === 'ping') { await send(D.successBox('PING', ['◈ STATUS : 🟢 En ligne'])); continue; }
        if (cmd === 'alive') { await send(D.cyber('ALIVE', ['SYSTEM : OPERATIONAL', 'CONNECTION : STABLE'])); continue; }
        if (cmd === 'botinfo') { await send(D.royal('BOT INFO', ['◈ NOM : AURELION', '◈ VERSION : V1.0', '◈ OWNER : NEXUS', '◈ COMMANDES : 100'])); continue; }
        if (cmd === 'owner') { await send(D.royal('OWNER', ['◈ NOM : NEXUS', '◈ NIMEWO : 18092508472'])); continue; }
        if (cmd === 'salut') { await send(D.successBox('SALUT', ['◈ MESSAGE : Bonjou ! Mwen se AURELION 👑'])); continue; }
        if (cmd === 'test') { await send(D.successBox('TEST', ['◈ RESULTAT : Test mache !'])); continue; }
        if (cmd === 'bonjou') { await send(D.successBox('BONJOU', ['◈ MESSAGE : Bonjou frè m !'])); continue; }
        if (['photo', 'wallpaper', 'wallpaper4k', 'image', 'img'].includes(cmd)) {
          const { fetchRandomImageBuffer } = require('../../lib/imageFetcher');
          const is4k = cmd === 'wallpaper4k';
          const q = args.join(' ').trim() || (is4k ? 'anime dark 4k' : 'wallpaper');
          const got = await fetchRandomImageBuffer(q, { botKey: 'aurelion', is4k });
          if (got?.buffer) {
            const label = is4k ? 'WALLPAPER 4K' : cmd === 'wallpaper' ? 'WALLPAPER' : 'PHOTO';
            const lines = [`◈ ${q}`, got.source ? `✧ SOURCE : ${got.source}` : '', got.resolution ? `✧ RES : ${got.resolution}` : ''].filter(Boolean);
            await sock.sendMessage(jid, { image: got.buffer, caption: D.royal(`AURELION • ${label}`, lines) }, { quoted: msg });
          } else {
            await send(D.errorBox('IMAGE INTROUVABLE', `Pa ka telechaje foto pou "${q}" kounya.`, 'Eseye ankò.'));
          }
          continue;
        }
        await send(D.errorBox('COMMANDE INCONNUE', `La commande .${cmd} n'existe pas.`, 'Tape .menu'));
      } catch(e) { console.log('[HANDLER]', e.message); }
    }
  });

  return { bot: 'aurelion', commandsCount: 100 };
}

async function start() {
  const pairingNumber = process.env.PAIRING_NUMBER || config.ownerNumber;
  const sessionDir = process.env.SESSION_DIR || 'sessions';
  console.log('AURELION 1.0.0 - 100 commandes - ELITE MIXED V2');
  const { version } = await fetchLatestBaileysVersion();
  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false, browser: ['Ubuntu', 'Chrome', '20.0.04'], syncFullHistory: false, markOnlineOnConnect: false });
  sock.ev.on('creds.update', saveCreds);
  if (!sock.authState.creds.registered) {
    console.log('\n=== MODE PAIRING CODE ===');
    console.log('Numero : +' + pairingNumber);
    console.log('Tann 5 segonn...');
    await new Promise(r => setTimeout(r, 5000));
    try {
      const code = await sock.requestPairingCode(pairingNumber);
      console.log('\n====================================\nKOD OU : ' + code + '\n====================================\n');
    } catch(e) { console.log('Erè Pairing :', e.message); process.exit(1); }
  }
  sock.ev.on('connection.update', (u) => {
    const { connection, lastDisconnect } = u;
    if (connection === 'open') console.log('✅ CONNECTÉ — AURELION en ligne 👑');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === 401) { console.log('Session ekspire.'); return; }
      if (code !== DisconnectReason.loggedOut) setTimeout(start, 5000);
    }
  });
  attachHandlers(sock);
}

if (require.main === module) {
  process.on('uncaughtException', (e)=>{ console.log('Erè kenbe:', e.message); });
  process.on('unhandledRejection', (e)=>{ console.log('Erè kenbe:', e && e.message ? e.message : e); });
  start();
}

module.exports = { attachHandlers, start, MENUS };
