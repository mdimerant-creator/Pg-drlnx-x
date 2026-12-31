global.nameCache=global.nameCache||{};
const fs=require('fs');
const pathMod=require('path');
const premium=require('./premium');
const G=require('./games_data');
const { frame } = require('./formatter');
const { getLang, setLang, T } = require('./language');
const config = require('../config');
const menus = require('./menus');
const MENU_IMAGE_PATH = pathMod.join(__dirname, '..', 'assets', 'darlensv8', 'small_menu1.jpg');
const startTime = Date.now();
function uptime(){ const s=Math.floor((Date.now()-startTime)/1000); const h=Math.floor(s/3600), m=Math.floor((s%3600)/60), sec=s%60; return `${h}h ${m}m ${sec}s`; }
const afkMap = new Map();
const antiMap = new Map(); // jid -> Set(anti...)
const warnMap = new Map();
const slowMap = new Map();
const gameMap = new Map();
const pick = a => a[Math.floor(Math.random()*a.length)];
const jokes = ["Poukisa poul la travèse wout la? Pou l al lòt bò a!","Ki sa yon pwason di lòt? Ou fè m naje.","Poukisa òdinatè a te frèt? Paske li te kite fenèt li ouvè."];
const facts = ["Siwo myèl pa janm gate.","Kè yon balèn pi gwo pase yon machin.","Bannann se bè."];
const quotes = ["Pa janm bay vag.","Travay di peye.","Rete pozitif, rete fò."];
const compliments = ["Ou bèl anpil jodi a!","Ou entelijan anpil.","Ou gen yon bon kè."];
const roasts = ["Ou tèlman dous, menm mouch pa vle ou.","Ou dòmi tèlman, ou ta dwe peye lwaye nan kabann nan."];
const flirts = ["Eske ou se WiFi? Paske m santi koneksyon an.","Ou klere plis pase solèy la."];
const truths = ["Ki dènye manti ou te bay?","Ki moun ou renmen an kachèt?","Ki pi gwo wont ou?"];
const dares = ["Voye yon selfie kounya!","Chante yon mizik nan gwoup la.","Di m renmen ou bay 3 moun."];
const riddles = [{q:"Kisa ki mache san pye?",a:"Tan an"},{q:"M gen kle men m pa ka ouvè pòt, kisa m ye?",a:"Piano"}];

async function handler(sock, m){
  try{
    if(!m.messages) return;
    const msg=m.messages[0];
    if(!msg.message) return; // Kite fromMe mache - paske bot la se nimewo owner a (self-bot)
    const jid=msg.key.remoteJid;
    const text=msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || msg.message.videoMessage?.caption || '';
    const sender = msg.key.participant || msg.key.remoteJid;
    const isGroup = jid.endsWith('@g.us');
    const quoted = msg.message.extendedTextMessage?.contextInfo?.quotedMessage;
    const mentioned = msg.message.extendedTextMessage?.contextInfo?.mentionedJid || [];
    if(afkMap.has(sender) && !text.startsWith('.')){ afkMap.delete(sender); await sock.sendMessage(jid,{text:frame('👋 *AFK*',`➣ Ou tounen! AFK ou fini.`)},{quoted:msg}); }
    for(const mj of mentioned){ if(afkMap.has(mj)){ const inf=afkMap.get(mj); await sock.sendMessage(jid,{text:frame('💤 *AFK*',`➣ Moun sa a AFK.\n➣ *Rezon:* ${inf.reason}`)},{quoted:msg}); } }
    if(!text.startsWith('.')) return;
    const args=text.slice(1).trim().split(/\s+/);
    const cmd=args.shift().toLowerCase();
    const q=args.join(' ');
    const lang=getLang(jid);
    const t=T[lang]||T.fr;
    const reply=(title,body)=>sock.sendMessage(jid,{text:frame(title,body)},{quoted:msg});
    const need = (title,ex)=>reply(title, `➣ Bay agiman.\n➣ Egzanp: *${ex}*`);
    const menuKeys=['menu','menugroup','menubot','menulogo','menuconverter','menuaudio','menudownloader','menuai','menuanime','menupies','menufun','menugames','menustalk','menupremium'];
    if(menuKeys.includes(cmd)){
      const caption = menus[cmd]();
      if(cmd==='menu' && fs.existsSync(MENU_IMAGE_PATH)){
        try{
          const buf = fs.readFileSync(MENU_IMAGE_PATH);
          console.log('>>> [DARLENS-V8 MENU] Foto:', MENU_IMAGE_PATH, 'Buffer:', buf.length, 'bytes');
          return await sock.sendMessage(jid,{image:buf,caption},{quoted:msg});
        }catch(imgErr){
          console.log('>>> [DARLENS-V8 MENU] Image fallback:', imgErr.message);
        }
      }
      return sock.sendMessage(jid,{text:caption},{quoted:msg});
    }
    const getTarget = ()=>{ if(mentioned[0]) return mentioned[0]; if(msg.message.extendedTextMessage?.contextInfo?.participant) return msg.message.extendedTextMessage.contextInfo.participant; if(args[0]) return args[0].replace(/[^0-9]/g,'')+'@s.whatsapp.net'; return null; };
    const isAdmin = async()=>{ if(!isGroup) return false; try{ const meta=await sock.groupMetadata(jid); const p=meta.participants.find(x=>x.id===sender); return p && (p.admin==='admin'||p.admin==='superadmin'); }catch{ return false; } };
    const anti = (name)=>{ if(!antiMap.has(jid)) antiMap.set(jid,new Set()); return antiMap.get(jid); };

    // --- BOT ---

    // --- VERIF OWNER AK LID ---
    const normId = (id)=> String(id||'').split(':')[0].split('@')[0];
    let isOwnerCheck = normId(sender)===normId(config.ownerNumber) || (config.ownerLid && normId(sender)===normId(config.ownerLid));
    // BOT LA SE NIMEWO OWNER A -> si se fromMe, se owner a li ye
    if(msg.key.fromMe) isOwnerCheck = true;
    try{ if(sock.user && sock.user.id && normId(sender)===normId(sock.user.id)) isOwnerCheck = true; }catch(e){}
    try{
      if(jid && jid.endsWith('@g.us')){
        const meta = await sock.groupMetadata(jid);
        const part = meta.participants.find(x=> x.id===sender || normId(x.id)===normId(sender));
        if(part && part.phoneNumber && normId(part.phoneNumber)===normId(config.ownerNumber)) isOwnerCheck = true;
      }
    }catch(e){}
    // --- FEN VERIF OWNER ---
        // REACT PREMIUM - Baj lò otomatik
    try{
      let pnum = (sender||'').split('@')[0].split(':')[0];
      if(premium.isPremium(pnum)){
        await sock.sendMessage(jid,{react:{text:'👑', key: msg.key}});
      }
    }catch(e){}
if(cmd==='ping'){ const s=Date.now(); await sock.sendPresenceUpdate('available',jid); return reply('💻 *PING*',`➣ *VITESSE:* ${Date.now()-s}ms\n➣ *OWNER:* ${config.ownerName}\n➣ *VERSION:* ${config.version}\n➣ *PREFIX:* ${config.prefix}\n➣ *UPTIME:* ${uptime()}\n➣ *MODE:* 🌍 Public`); }
    if(cmd==='alive'||cmd==='runtime'){ const d=new Date().toLocaleString('fr-FR',{timeZone:config.timezone}); return reply('💻 *INFO BOT*',`➣ *OWNER:* ${config.ownerName}\n➣ *VERSION:* ${config.version}\n➣ *PREFIX:* ${config.prefix}\n➣ *DATE:* ${d}\n➣ *UPTIME:* ${uptime()}\n➣ *MODE:* 🌍 Public`); }
    if(cmd==='owner') return reply('👑 *OWNER*',`➣ *OWNER:* ${config.ownerName}\n➣ *NUMERO:* ${config.ownerNumber}\n➣ *BOT:* ${config.botName}`);
    if(cmd==='repo') return reply('💻 *REPO*','➣ *BOT:* DARLENS BOT V8\n➣ *OWNER:* Darlenx');
    if(cmd==='lang'){ const l=(args[0]||'').toLowerCase(); if(l!=='fr'&&l!=='en') return reply('🌐 *LANG*',t.needArgs+'\n➣ *.lang fr / .lang en*'); setLang(jid,l); return reply('🌐 *LANG*',l==='fr'?T.fr.langSet:T.en.langSet); }

    // --- GROUP ---
    if(cmd==='add'){ if(!isGroup) return reply('❌ *ERREUR*','Gwoup sèlman.'); const n=args[0]?.replace(/[^0-9]/g,''); if(!n) return need('👥 *ADD*','.add 509...'); try{ await sock.groupParticipantsUpdate(jid,[n+'@s.whatsapp.net'],'add'); return reply('👥 *ADD*',`➣ Moun nan ajoute: +${n}`); }catch{ return reply('❌ *ERREUR*','Pa ka ajoute. Bot la dwe admin.'); } }
    if(cmd==='kick'){ const tg=getTarget(); if(!tg) return need('👥 *KICK*','.kick @moun'); try{ await sock.groupParticipantsUpdate(jid,[tg],'remove'); return reply('👥 *KICK*','➣ Moun nan retire nan gwoup la.'); }catch{ return reply('❌ *ERREUR*','Pa ka kick. Bot dwe admin.'); } }
    if(cmd==='kickall'){ try{ const meta=await sock.groupMetadata(jid); const ids=meta.participants.filter(p=>!p.admin).map(p=>p.id); for(const id of ids) await sock.groupParticipantsUpdate(jid,[id],'remove'); return reply('👥 *KICKALL*','➣ Tout moun ki pa admin retire.'); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='promote'||cmd==='demote'){ const tg=getTarget(); if(!tg) return need('👥 *'+cmd.toUpperCase(),'.'+cmd+' @moun'); try{ await sock.groupParticipantsUpdate(jid,[tg],cmd); return reply('👥 *'+cmd.toUpperCase(),'➣ Fèt.'); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='mute'||cmd==='unmute'){ try{ await sock.groupSettingUpdate(jid,cmd==='mute'?'announcement':'not_announcement'); return reply('👥 *GROUP*',cmd==='mute'?'➣ Gwoup la fèmen. Sèl admin ka pale.':'➣ Gwoup la ouvè. Tout moun ka pale.'); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='lockgroup'||cmd==='unlockgroup'){ try{ await sock.groupSettingUpdate(jid,cmd==='lockgroup'?'locked':'unlocked'); return reply('👥 *GROUP*',cmd==='lockgroup'?'➣ Gwoup la lock.':'➣ Gwoup la unlock.'); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='revoke'){ try{ const code=await sock.groupRevokeInvite(jid); return reply('👥 *REVOKE*',`➣ Nouvo lyen: https://chat.whatsapp.com/${code}`); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='grouplink'||cmd==='linkinfo'){ try{ const code=await sock.groupInviteCode(jid); return reply('👥 *LINK*',`➣ https://chat.whatsapp.com/${code}`); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='setname'){ if(!q) return need('👥 *SETNAME*','.setname Nouvo Non'); try{ await sock.groupUpdateSubject(jid,q); return reply('👥 *SETNAME*','➣ Non gwoup la chanje.'); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='setdesc'){ if(!q) return need('👥 *SETDESC*','.setdesc Nouvo deskripsyon'); try{ await sock.groupUpdateDescription(jid,q); return reply('👥 *SETDESC*','➣ Deskripsyon chanje.'); }catch{ return reply('❌ *ERREUR*','Bot dwe admin.'); } }
    if(cmd==='setgcpp'){ return reply('👥 *SETGCPP*','➣ Voye foto a ak caption *.setgcpp*'); }
    if(cmd==='groupinfo'||cmd==='gcstatus'){ try{ const meta=await sock.groupMetadata(jid); return reply('👥 *GROUPINFO*',`➣ *Non:* ${meta.subject}\n➣ *Manm:* ${meta.participants.length}\n➣ *ID:* ${meta.id}\n➣ *Deskripsyon:* ${meta.desc||'Pa gen'}`); }catch{ return reply('❌ *ERREUR*','Pa ka jwenn info.'); } }
    if(cmd==='gctheme'||cmd==='gcset'||cmd==='fullgroupphoto') return reply('👥 *GROUP*','➣ Fonksyon sa a ap vini / itilize .groupinfo');
    if(cmd==='newgroup'){ return reply('👥 *NEWGROUP*','➣ Itilize WhatsApp pou kreye gwoup, apre ajoute bot la.'); }
    if(cmd==='leavegc'){ await reply('👥 *LEAVE*','➣ Bot la ap kite gwoup la. 👋'); return sock.groupLeave(jid); }
    if(cmd==='staff'||cmd==='tagadmins'||cmd==='onlineadmins'){ try{ const meta=await sock.groupMetadata(jid); const admins=meta.participants.filter(p=>p.admin).map(p=>p.id); let txt='👑 *ADMIN YO:*\n\n'; admins.forEach((id,i)=>txt+=`${i+1}. @${id.split('@')[0]}\n`); return sock.sendMessage(jid,{text:frame('👑 *STAFF*',txt),mentions:admins},{quoted:msg}); }catch{ return reply('❌ *ERREUR*','Pa ka jwenn admin.'); } }
    if(cmd==='jid') return reply('🆔 *JID*',`➣ *Gwoup:* ${jid}\n➣ *Ou:* ${sender}`);
    if(cmd==='tagall'){ if(!isGroup) return reply('❌ *ERREUR*','Gwoup sèlman.'); try{ const meta=await sock.groupMetadata(jid); const mem=meta.participants.map(p=>p.id); let txt=`📢 *${q||'TAGALL'}*\n\n`; mem.forEach((id,i)=>txt+=`${i+1}. @${id.split('@')[0]}\n`); return sock.sendMessage(jid,{text:txt,mentions:mem},{quoted:msg}); }catch{ return reply('❌ *ERREUR*','Pa ka tag.'); } }
    if(cmd==='tag'||cmd==='hidetag'){ if(!q && !quoted) return need('👥 *TAG*','.tag Mesaj ou'); const txt=q||'Mesaj'; try{ const meta=await sock.groupMetadata(jid); const mem=meta.participants.map(p=>p.id); return sock.sendMessage(jid,{text:txt,mentions:mem},{quoted:msg}); }catch{ return reply('❌ *ERREUR*','Pa ka tag.'); } }
    if(cmd==='tagnotadmin'){ try{ const meta=await sock.groupMetadata(jid); const mem=meta.participants.filter(p=>!p.admin).map(p=>p.id); let txt=`📢 *${q||'TAG'}*\n\n`; mem.forEach((id,i)=>txt+=`${i+1}. @${id.split('@')[0]}\n`); return sock.sendMessage(jid,{text:txt,mentions:mem},{quoted:msg}); }catch{ return reply('❌ *ERREUR*','Pa ka tag.'); } }
    if(cmd==='deletebot'){ return reply('🗑️ *DELETE*','➣ Reponn mesaj bot la ak *.delete* - fonksyon sa a bezwen repons.'); }
    if(cmd==='readreceipts'||cmd==='onlineusers'||cmd==='onlinestats') return reply('👥 *ONLINE*','➣ WhatsApp pa bay lis moun ki online an dirèk. Itilize .tagall pou wè manm yo.');
    if(cmd==='welcome'||cmd==='goodbye'||cmd==='rules') return reply('👥 *'+cmd.toUpperCase(), cmd==='rules'?'➣ *Règ Gwoup:*\n➣ 1. Respè tout moun\n➣ 2. Pa voye spam\n➣ 3. Pa voye lyen san pèmisyon':`➣ *${cmd}* ${args[0]==='off'?'dezaktive':'aktive'} nan gwoup sa a.`);
    if(cmd==='poll'){ if(!q) return need('👥 *POLL*','.poll Kesyon | Opsyon1 | Opsyon2'); const parts=q.split('|').map(s=>s.trim()); const ques=parts[0]; const opts=parts.slice(1).filter(Boolean); if(opts.length<2) return reply('👥 *POLL*','➣ Bay omwen 2 opsyon: .poll Kesyon | Wi | Non'); return sock.sendMessage(jid,{poll:{name:ques,values:opts,selectableCount:1}},{quoted:msg}); }
    if(cmd==='afk'){ afkMap.set(sender,{reason:q||'Pa gen rezon'}); return reply('💤 *AFK*',`➣ Ou ale AFK.\n➣ *Rezon:* ${q||'Pa gen rezon'}`); }
    if(msg.pushName && sender) global.nameCache[sender]=msg.pushName;
  if(cmd==='couple'){
  let parts=[];
  try{ let md=await sock.groupMetadata(jid); parts=md.participants.map(x=>x.id); }catch(e){}
  let tagged = m.mentionedJid || (msg.message && msg.message.extendedTextMessage && msg.message.extendedTextMessage.contextInfo && msg.message.extendedTextMessage.contextInfo.mentionedJid) || [];
  let compat=Math.floor(Math.random()*61)+40;
  let a,b;
  if(tagged.length>=2){ a=tagged[0]; b=tagged[1]; }
  else if(tagged.length===1){ a=tagged[0]; let others=parts.filter(x=>x!==a); b=others[Math.floor(Math.random()*others.length)] || m.sender; }
  else { let sh=[...parts]; sh.sort(()=>Math.random()-0.5); a=sh[0]||m.sender; b=sh[1]||m.sender; }
  if(!b || b===a) b=(parts.find(x=>x!==a)||m.sender);
  let txt='Couple jodi a:\n@'+a.split('@')[0]+' ❤️ @'+b.split('@')[0]+'\nKonpatibilite: '+compat+'%';
  return sock.sendMessage(jid,{text:frame('💘 *COUPLE*',txt),mentions:[a,b]},{quoted:msg});
}
if(['antilink','antitag','antigroupmention','antichannelfwd','antigroupstatus','antibot','antibadword','antispam','antifakenumber','antiword','adminalerts'].includes(cmd)){ const act=(args[0]||'on').toLowerCase(); const s=anti(cmd); if(act==='on') s.add(jid); else s.delete(jid); return reply('🛡️ *'+cmd.toUpperCase(),`➣ ${cmd} ${act==='on'?'aktive ✅':'dezaktive ❌'} nan gwoup sa a.`); }
    if(cmd==='slowmode'){ const sec=parseInt(args[0])||0; slowMap.set(jid,sec); return reply('🐢 *SLOWMODE*',sec?`➣ Slowmode: ${sec} segonn.`:'➣ Slowmode dezaktive.'); }
    if(cmd==='warn'){ const tg=getTarget(); if(!tg) return need('⚠️ *WARN*','.warn @moun Rezon'); const cur=(warnMap.get(tg)||0)+1; warnMap.set(tg,cur); return reply('⚠️ *WARN*',`➣ @${tg.split('@')[0]} resevwa yon avètisman.\n➣ *Total:* ${cur}/3\n➣ *Rezon:* ${args.slice(1).join(' ')||'Pa gen'}`); }
    if(cmd==='warnings'||cmd==='checkwarn'){ const tg=getTarget()||sender; return reply('⚠️ *WARNINGS*',`➣ @${tg.split('@')[0]} gen ${warnMap.get(tg)||0} avètisman.`); }
    if(cmd==='resetwarn'){ const tg=getTarget(); if(tg) warnMap.delete(tg); return reply('⚠️ *RESET*','➣ Avètisman efase.'); }
    if(cmd==='enable'||cmd==='disable'){ const feat=args[0]||'fonksyon'; return reply('⚙️ *'+cmd.toUpperCase(),`➣ ${feat} ${cmd==='enable'?'aktive ✅':'dezaktive ❌'}.`); }
    if(cmd==='lockat'||cmd==='unlockat'||cmd==='cancellock'||cmd==='cancelunlock') return reply('⏰ *LOCK*',`➣ ${cmd} anrejistre. Itilize .mute / .unmute pou aksyon imedya.`);
    if(cmd==='acceptall'||cmd==='rejectall'||cmd==='listrequest'){ return reply('👥 *REQUEST*',`➣ ${cmd}: WhatsApp pa pèmèt bot la jere demann gwoup otomatikman. Tcheke nan WhatsApp. `); }

    // --- FUN ---
    if(cmd==='joke'||cmd==='joke2') return reply('😂 *JOKE*',`➣ ${pick(jokes)}`);
    if(cmd==='fact') return reply('🧠 *FACT*',`➣ ${pick(facts)}`);
    if(cmd==='quote'||cmd==='quotes') return reply('💬 *QUOTE*',`➣ "${pick(quotes)}"`);
    if(cmd==='compliment') return reply('💖 *COMPLIMENT*',`➣ ${pick(compliments)}`);
    if(cmd==='insult'||cmd==='roast') return reply('🔥 *ROAST*',`➣ ${pick(roasts)}`);
    if(cmd==='flirt') return reply('😍 *FLIRT*',`➣ ${pick(flirts)}`);
    if(cmd==='ship'){ const a=mentioned[0]||sender; const b=mentioned[1]||pick([sender]); return reply('💞 *SHIP*',`➣ @${a.split('@')[0]} ❤️ @${b.split('@')[0]}\n➣ *Konpatibilite:* ${Math.floor(Math.random()*101)}%`); }
    if(cmd==='simp'||cmd==='stupid'||cmd==='handsome'||cmd==='pretty'||cmd==='weeb'||cmd==='waifu') return reply('🎯 *FUN*',`➣ Nivo ${cmd}: ${Math.floor(Math.random()*101)}% 😄`);
    if(cmd==='shayari') return reply('🌹 *SHAYARI*',`➣ Dil se dil, teri yaad aati hai,\n➣ Har raat teri tasveer sataati hai.`);
    if(cmd==='goodnight') return reply('🌙 *GOODNIGHT*','➣ Dòmi byen, fè bèl rèv! 🌙✨');
    if(cmd==='roseday') return reply('🌹 *ROSE DAY*','➣ Yon woz pou ou 🌹 Ou espesyal!');
    if(cmd==='iloveyou') return reply('❤️ *I LOVE YOU*','➣ M renmen ou tou! ❤️');
    if(cmd==='couplepp') return reply('💑 *COUPLE PP*','➣ Voye 2 foto ak caption *.couplepp* pou fè foto couple.');
    if(cmd==='coffe') return reply('☕ *COFFEE*','➣ Men kafe ou ☕ Pran plezi ou!');
    if(cmd==='question') return reply('❓ *QUESTION*',`➣ ${pick(["Ki sa ou ta fè ak 1 milyon dola?","Ki pi bon jou nan lavi ou?","Si ou te ka vwayaje nenpòt kote, ki kote?"])}`);
    if(cmd==='teddy') return reply('🧸 *TEDDY*','➣ Men yon teddy pou ou 🧸💖');
    if(cmd==='lovemsg') return reply('💌 *LOVE MSG*',`➣ ${pick(flirts)}`);

    // --- PIES / PHOTO / ANIME ---
    const { fetchRandomImageBuffer, fetchAnimeImageBuffer } = require('../../../lib/imageFetcher');
    if(['pies','india','china','japan','korea','thai','malaysia','photo','image','img'].includes(cmd)){
      const query = q || (cmd === 'pies' ? 'nature aesthetic' : ['photo','image','img'].includes(cmd) ? 'wallpaper' : `${cmd} landscape`);
      const got = await fetchRandomImageBuffer(query, { botKey: 'darlensv8', is4k: false });
      if (got?.buffer) {
        return await sock.sendMessage(jid, { image: got.buffer, caption: `🖼️ *${cmd.toUpperCase()}*\n➣ ${query}${got.source ? `\n➣ Sous: ${got.source}` : ''}` }, { quoted: msg });
      }
      return reply('🖼️ *PHOTO*',`➣ Pa ka telechaje foto pou "${query}" kounya. Eseye ankò.`);
    }
    if(cmd==='pokemon') return reply('⚡ *POKEMON*',`➣ Pokemon ou: ${pick(['Pikachu','Charizard','Bulbasaur','Squirtle','Eevee','Mewtwo'])} ⚡`);
    if(cmd==='pokepic'||cmd==='animepic'||cmd==='animewall'||cmd==='wallpaper'||cmd==='wallpaper4k'||cmd==='animenews'||cmd==='anime'){
      const is4k = cmd === 'wallpaper4k';
      const isGeneralWall = cmd === 'wallpaper' || cmd === 'wallpaper4k';
      const query = q || (cmd === 'pokepic' ? 'pokemon' : is4k ? 'anime dark 4k' : isGeneralWall ? 'wallpaper hd' : 'anime wallpaper');
      const got = isGeneralWall
        ? await fetchRandomImageBuffer(query, { botKey: 'darlensv8', is4k })
        : await fetchAnimeImageBuffer(query, { botKey: 'darlensv8', kind: cmd, is4k });
      if (got?.buffer) {
        return await sock.sendMessage(jid, { image: got.buffer, caption: `🌸 *${cmd.toUpperCase()}*\n➣ ${query}${got.source ? `\n➣ Sous: ${got.source}` : ''}` }, { quoted: msg });
      }
      return reply('🌸 *ANIME*',`➣ Pa ka telechaje foto pou "${query}" kounya. Eseye ankò.`);
    }

    // --- AI ---
    if(['ai','ia','gpt','qwen','allam','ask','chat','explain'].includes(cmd)){
      if(!q) return need('🤖 *AI*',`.${cmd} Bonjou, kijan ou ye?`);
      const { askAI } = require('../../../lib/aiFallback');
      const aiRes = await askAI(`Command: .${cmd}. Respond clearly and concisely to: ${q}`, { botName: 'DARLENS-BOT-V8' });
      if (aiRes.text) return reply('🤖 *AI*', aiRes.text);
      return reply('🤖 *AI*', '⏳ Sèvè IA a pa disponib pou moman sa a, eseye ankò pita.');
    }
    if(cmd==='imagine'||cmd==='flux'||cmd==='dalle'||cmd==='bananagen'){ if(!q) return need('🎨 *IMAGINE*','.imagine Yon chat ki ap jwe foutbòl'); return reply('🎨 *IMAGINE*',`➣ M ap jenere: "${q}"\n➣ Fonksyon imaj la ap vini - pou kounya itilize deskripsyon sa a.`); }
    if(['txt2video','sora','imageedit','diffusion','toanime','ghibli','tochibi','tocartoon','topixar','todisney','tomanga','tofigure','toroblox','topolaroid','tobald','editai'].includes(cmd)) return reply('🎨 *AI*',`➣ *${cmd}* : Voye foto a ak caption *.${cmd}* pou transfòme l.\n➣ Egzanp: Voye foto + .${cmd}`);

    // --- DOWNLOADER ---
    if(['play','song','music','ytmp3','mp3'].includes(cmd)){ if(!q) return need('🎵 *MUSIC*','.play Nanm'); return reply('🎵 *MUSIC*',`➣ Ap chèche: "${q}"\n➣ Pou telechaje mizik, kole lyen YouTube la ak .ytmp3`); }
    if(['ytmp4','video'].includes(cmd)){ if(!q) return need('🎬 *VIDEO*','.video Lyen YouTube'); return reply('🎬 *VIDEO*',`➣ Lyen: ${q}\n➣ Ap telechaje videyo a... (lyen dirèk nesesè)`); }
    if(['instagram','download','dl','tiktok','tt','facebook','fb','pinterest','movie','cinesubz','fwd','gitclone','apk','pixabay','gif','tourl','mediafire','tgdl','mega','xdown','ytdoc','ringtone','wikimedia','capcut','gdrive','threads','spotify','tiktokmp3'].includes(cmd)){ if(!q && !quoted) return need('📥 *DOWNLOADER*',`.${cmd} Kole lyen an`); return reply('📥 *DOWNLOADER*',`➣ *${cmd}* : ${q||'Lyen resevwa'}\n➣ Ap trete demann ou an... Kole lyen ki valab la.`); }

    // --- STALK ---
    if(['gitstalk','npmstalk','tgstalk','ttstalk','xstalk','thrstalk','pinstalk','genshin'].includes(cmd)){ if(!q) return need('🕵️ *STALK*',`.${cmd} non itilizatè`); return reply('🕵️ *STALK*',`➣ *${cmd}* pou: ${q}\n➣ Ap chèche enfòmasyon piblik...`); }

    // --- GAMES ---
    function pickArr(a){ return a[Math.floor(Math.random()*a.length)]; }
    function norm(s){ return String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
    if(cmd==='trivia'){ let t=pickArr(G.trivia); gameMap.set(jid,{type:'trivia',a:t.a,full:t}); return reply('🎮 *TRIVIA*','➣ *Kesyon:* '+t.q+'\n➣ A) '+t.options[0]+'  B) '+t.options[1]+'  C) '+t.options[2]+'\n➣ Reponn ak .guess A / B / C'); }
    if(cmd==='scramble'){ let s=pickArr(G.scramble); gameMap.set(jid,{type:'scramble',a:s.a,full:s}); return reply('🎮 *SCRAMBLE*','➣ Debouye mo sa a: *'+s.q+'*\n➣ Reponn ak .guess <mo a>'); }
    if(cmd==='wordle'){ let w=pickArr(G.wordle); gameMap.set(jid,{type:'wordle',a:w.a,full:w}); return reply('🎮 *WORDLE*','➣ Devine mo '+w.a.length+' lèt la!\n➣ Ekri .guess MOT'); }
    if(cmd==='hangman'){ let w=pickArr(G.hangman); gameMap.set(jid,{type:'hangman',a:w.a,full:w}); return reply('🎮 *HANGMAN*','➣ Mo a: '+('_ '.repeat(w.a.length))+'\n➣ Devine yon lèt ak .guess A'); }
    if(cmd==='riddle'){ let r=pickArr(G.riddles); gameMap.set(jid,{type:'riddle',a:r.a,full:r}); return reply('🧩 *RIDDLE*','➣ '+r.q+'\n➣ Reponn ak .guess <repons ou>'); }
    if(cmd==='guessflag'){ let f=pickArr(G.guessflag); gameMap.set(jid,{type:'guessflag',a:f.a,full:f}); return reply('🎮 *GUESSFLAG*','➣ '+f.q+'\n➣ Reponn ak .guess <peyi a>'); }
    if(cmd==='guessanime'){ let f=pickArr(G.guessanime); gameMap.set(jid,{type:'guessanime',a:f.a,full:f}); return reply('🎮 *GUESSANIME*','➣ '+f.q+'\n➣ Reponn ak .guess <anime a>'); }
    if(cmd==='guessgenshin'){ let f=pickArr(G.guessgenshin); gameMap.set(jid,{type:'guessgenshin',a:f.a,full:f}); return reply('🎮 *GUESSGENSHIN*','➣ '+f.q+'\n➣ Reponn ak .guess <karaktè a>'); }
    if(cmd==='guessgame'){ let f=pickArr(G.guessgame); gameMap.set(jid,{type:'guessgame',a:f.a,full:f}); return reply('🎮 *GUESSGAME*','➣ '+f.q+'\n➣ Reponn ak .guess <jwèt la>'); }
    if(cmd==='guesslogo'){ let f=pickArr(G.guesslogo); gameMap.set(jid,{type:'guesslogo',a:f.a,full:f}); return reply('🎮 *GUESSLOGO*','➣ '+f.q+'\n➣ Reponn ak .guess <mak la>'); }
    if(cmd==='guesshero'){ let f=pickArr(G.guesshero); gameMap.set(jid,{type:'guesshero',a:f.a,full:f}); return reply('🎮 *GUESSHERO*','➣ '+f.q+'\n➣ Reponn ak .guess <ewo a>'); }
    if(cmd==='wyr'){ let w=pickArr(G.wyr); return reply('🎮 *WYR*','➣ '+w.q); }
    if(cmd==='truth'){ let t=pickArr(G.truth); return reply('🎮 *TRUTH*','➣ '+t.q); }
    if(cmd==='dare'){ let d=pickArr(G.dare); return reply('🎮 *DARE*','➣ '+d.q); }
    if(cmd==='8ball'){ let e=pickArr(G.eightball); return reply('🎱 *8BALL*','➣ *Kesyon ou:* '+(q||'...')+'\n➣ *Repons:* '+e.a); }
    // ===== HINT / GIVEUP / ANSWER - korije undefined =====
    function getAns(st){ if(!st) return null; if(typeof st==='string') return st; return st.a || st.full?.a || st.answer || null; }
    if(cmd==='hint'){ let st=gameMap.get(jid); let ans=getAns(st); return reply('💡 *HINT*',ans?('➣ Endis: Repons lan kòmanse ak "'+ans[0]+'" ... longè '+ans.length+' lèt.'):'➣ Pa gen jwèt aktif. Ekri .riddle'); }
    if(cmd==='giveup'){ let st=gameMap.get(jid); let ans=getAns(st); gameMap.delete(jid); return reply('🏳️ *GIVEUP*',ans?('➣ Ou abandone. Repons lan te: *'+ans+'*\n➣ Eseye .riddle ankò!'):'➣ Pa gen jwèt aktif.'); }
    if(cmd==='answer'||cmd==='repons'||cmd==='reponse'){ let st=gameMap.get(jid); let ans=getAns(st); if(!ans) return reply('🎮 *ANSWER*','➣ Pa gen jwèt aktif. Ekri .riddle anvan.'); gameMap.delete(jid); return reply('🎮 *ANSWER*','➣ *Repons lan te:* '+ans+'\n➣ Ekri .riddle pou yon lòt kesyon.'); }
    if(cmd==='guess'){
      if(!q) return need('🎮 *GUESS*','.guess <repons ou>');
      let st=gameMap.get(jid);
      if(!st) return reply('🎮 *GUESS*','➣ Pa gen jwèt aktif. Ekri .riddle anvan.');
      let _ans=getAns(st); let ok = norm(q)===norm(_ans);
      if(ok){ gameMap.delete(jid); return reply('🎮 *GUESS*','➣ ✅ *BRAVO! OU GENYEN!*\n➣ *Repons lan se:* '+st.a); }
      else { return reply('🎮 *GUESS*','➣ ❌ *PA BON!*\n➣ *Ou devine:* '+q+'\n➣ Eseye ankò / .hint / .giveup'); }
    }

    // --- AUDIO / CONVERTER / LOGO ---
    if(['bass','deep','blown','earrape','fast','slow','fat','squirrel','nightcore','robot','areverse','8d','echo','reverb','vibrato','tremolo','radio','alien','audiofx','tomp3','volume','tempo','tovn','saudio','saudioformat'].includes(cmd)) return reply('🎚️ *AUDIO*',`➣ *${cmd}* : Voye odyo a ak caption *.${cmd}* pou aplike efè a.`);
    if(cmd==='tts'){ if(!q) return need('🔊 *TTS*','.tts Bonjou tout moun'); return reply('🔊 *TTS*',`➣ Ap konvèti tèks an vwa: "${q}"`); }
    if(['sticker','s','simage','toimg','removebg','upscale','remini','spotifycard','take','tovideo','attp','qc','emojimix','tgsticker','blur','meme','getpp','wasted','character','crop','circle','round','ttp','brat','memegen','tomp4'].includes(cmd)) return reply('🎨 *CONVERTER*',`➣ *${cmd}* : Voye foto / videyo a ak caption *.${cmd}* ${q?`+ "${q}"`:''} pou konvèti l.`);
    if(['fancy','gfx','gfx2','gfx3','gfx4','gfx5','gfx6','gfx7','gfx8','gfx9','gfx10','gfx11','gfx12','metallic','ice','snow','impressive','matrix','neon','light','devil','purple','thunder','leaves','1917','arena','hacker','sand','blackpink','glitch','fire','slice','glow','gitch1','steal','avenger','marvel','glitch2','grafiti'].includes(cmd)){ if(!q) return need('🔤 *LOGO*',`.${cmd} Darlens`); return reply('🔤 *LOGO*',`➣ *${cmd.toUpperCase()}* pou: "${q}"\n➣ Logo ou ap prepare... ✨`); }

    // --- PREMIUM ---
    if(cmd==='myid') return reply('🆔 *MY ID*',`➣ *SENDER:* ${sender}\n➣ *JID:* ${jid}\n➣ *OWNER NUMBER:* ${config.ownerNumber}\n➣ *OU SE OWNER?* ${isOwnerCheck ? 'WI ✅' : 'NON ❌'}`);

    if(cmd==='premiumcommand'){
      if(!isOwnerCheck) return reply('⛔ *AKSÈ REFIZE*','➣ *Sèl owner a ki ka itilize kòmand sa a.\n➣ *Kontakte:* +509 58070727');
      return reply('👑 *PREMIUMCOMMAND*','➣ *.aura*\n➣ *.goldtag*\n➣ *.vipcard*\n➣ *.profilex*\n➣ *.rankup*\n➣ *.levelcard*\n➣ *.badge*\n➣ *.idcard*\n➣ *.darkprofile*\n➣ *.glowprofile*\n➣ *.signature*\n➣ *.luxurylogo*\n➣ *.crown*\n➣ *.royalcard*\n➣ *.legend*\n➣ *.ghostmode*\n➣ *.autoshield*\n➣ *.smartreply*\n➣ *.autowelcome*\n➣ *.autoclean*\n➣ *.chatinsight*\n➣ *.groupguard*\n➣ *.msgschedule*\n➣ *.autoreact*\n➣ *.privatenote*\n➣ *.textshield*\n➣ *.quickpanel*\n➣ *.mystats*\n➣ *.premiuminfo*\n➣ *.premiumexpire*');
    }
    if(cmd==='premium'){
      if(!isOwnerCheck) return reply('⛔ *AKSÈ REFIZE*','➣ *Sèl owner a ki ka itilize kòmand sa a.\n➣ *Kontakte:* +509 58070727');
      return sock.sendMessage(jid,{text:menus['menupremium']()},{quoted:msg});
    }
    if(cmd==='buypremium') return reply('👑 *BUY PREMIUM*',`➣ Kontakte owner: ${config.ownerNumber}\n➣ Pou achte Premium.`);
    if(cmd==='premiumlist'){ let l=premium.load(); if(!l.length) return reply('👑 *PREMIUM LIST*','➣ Lis Premium vid pou kounya.'); return reply('👑 *PREMIUM LIST*', l.map((x,i)=> (i+1)+'. @'+x).join('\n')); }

    if(cmd==='addpremium'||cmd==='addvip'){ if(!isOwnerCheck) return reply('⛔ *AKSÈ REFIZE*','Sèl owner.'); let tg=null; try{ tg=getTarget(); }catch(e){} let n = tg ? tg.split('@')[0].split(':')[0] : (args[0]?.replace(/[^0-9]/g,'')); if(!n) return need('👑 *ADDPREMIUM*','.addpremium @moun'); premium.add(n); return reply('👑 *PREMIUM*','➣ @'+n+' kounya VIP 👑\n➣ Chak mesaj li ap gen baj lò.'); }
    if(cmd==='delpremium'||cmd==='delvip'){ if(!isOwnerCheck) return reply('⛔ *AKSÈ REFIZE*','Sèl owner.'); let tg=null; try{ tg=getTarget(); }catch(e){} let n = tg ? tg.split('@')[0].split(':')[0] : (args[0]?.replace(/[^0-9]/g,'')); if(!n) return need('👑 *DELPREMIUM*','.delpremium @moun'); premium.remove(n); return reply('👑 *PREMIUM*','➣ @'+n+' retire nan VIP.'); }
    if(cmd==='listpremium'||cmd==='listvip'){ let l=premium.load(); if(!l.length) return reply('👑 *PREMIUM*','Pa gen moun VIP.'); return reply('👑 *PREMIUM LIST*', l.map((x,i)=> (i+1)+'. @'+x).join('\n')); }
    const premiumTextCmds={aura:'AURA - Efè Premium sou pwofil ou',goldtag:'GOLDTAG - Tag lò pou non ou',vipcard:'VIPCARD - Kat VIP ou',profilex:'PROFILEX - Pwofil avanse ou',rankup:'RANKUP - Klasman ou nan gwoup la',levelcard:'LEVELCARD - Nivo ak XP ou',badge:'BADGE - Badge VIP / Legend / King / Pro',idcard:'IDCARD - Kat idantifikasyon ou',darkprofile:'DARKPROFILE - Pwofil Dark',glowprofile:'GLOWPROFILE - Pwofil Neon',signature:'SIGNATURE - Siyati pèsonalize ou',luxurylogo:'LUXURYLOGO - Logo Luxury ou',crown:'CROWN - Kouwòn sou pwofil ou',royalcard:'ROYALCARD - Kat Royal ou',legend:'LEGEND - Estati Legend ou',ghostmode:'GHOSTMODE - Mòd fantom aktive',autoshield:'AUTOSHIELD - Pwoteksyon otomatik',smartreply:'SMARTREPLY - Repons entelijan',autowelcome:'AUTOWELCOME - Byenvini otomatik',autoclean:'AUTOCLEAN - Netwayaj otomatik',chatinsight:'CHATINSIGHT - Analiz chat ou',groupguard:'GROUPGUARD - Gad gwoup ou',msgschedule:'MSGSCHEDULE - Mesaj pwograme',autoreact:'AUTOREACT - Reaksyon otomatik',privatenote:'PRIVATENOTE - Nòt prive ou',textshield:'TEXTSHIELD - Pwoteksyon tèks',quickpanel:'QUICKPANEL - Panel rapid ou',mystats:'MYSTATS - Estatistik ou',premiuminfo:'PREMIUMINFO - Enfòmasyon Premium ou',premiumexpire:'PREMIUMEXPIRE - Dat ekspirasyon Premium ou'};
    if(premiumTextCmds[cmd]){ if(!isOwnerCheck) return reply('⛔ *AKSÈ REFIZE*','Sèl owner.'); return reply('👑 *'+cmd.toUpperCase()+'*','➣ *'+premiumTextCmds[cmd]+'\n➣ *Estati:* Aktif ✅'); }
    return reply('❌ *ERREUR*', t.unknown+` (${cmd})`);
  }catch(e){ console.log('Handler error:', e.message); }
}
module.exports=handler;
