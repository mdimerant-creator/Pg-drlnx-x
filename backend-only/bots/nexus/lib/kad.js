function getLangFor(jid){
  try{
    const db=require('./db');
    if(jid && db.data?.users?.[jid]?.lang) return db.data.users[jid].lang;
    if(jid && global.db && global.db['lang_'+jid]) return global.db['lang_'+jid];
    return db.data?.settings?.langDefault || 'fr';
  }catch(e){ return 'fr'; }
}
const T={
  ht:{unknown:'Kòmand sa a pa nan menu an ❌',seeMenu:'Ekri .menu pou wè tout kòmand yo',ex1:'Egzanp : .photo Messi',ex2:'Egzanp : .split - Reply sou yon foto',needReply:'Ou dwe fè Reply sou yon foto anvan',onlyOwner:'Kòmand sa a rezève pou owner sèlman ❌'},
  fr:{unknown:'Cette commande n’est pas dans le menu ❌',seeMenu:'Écris .menu pour voir toutes les commandes',ex1:'Exemple : .photo Messi',ex2:'Exemple : .split - Réponds à une photo',needReply:'Tu dois répondre à une photo d’abord',onlyOwner:'Commande réservée au owner uniquement ❌'},
  en:{unknown:'This command is not in the menu ❌',seeMenu:'Type .menu to see all commands',ex1:'Example: .photo Messi',ex2:'Example: .split - Reply to a photo',needReply:'You must reply to a photo first',onlyOwner:'This command is owner only ❌'},
  es:{unknown:'Este comando no está en el menú ❌',seeMenu:'Escribe .menu para ver todos los comandos',ex1:'Ejemplo: .photo Messi',ex2:'Ejemplo: .split - Responde a una foto',needReply:'Debes responder a una foto primero',onlyOwner:'Comando solo para el owner ❌'},
};
function t(key, jid){ const l=getLangFor(jid); const d=T[l]||T.fr; return d[key]||T.fr[key]; }
function kad(cmd, lines, jid){
  let s='*╭─════════════⊷❍*\n';
  s+='  ┋           *`→`* _`'+cmd+'`_\n';
  for(const l of lines) s+='*┋* *├─⋄* '+l+'\n';
  s+='*╰═══════════════⍟*';
  return s;
}
function kadUnknown(cmd, jid){ return kad(cmd, [t('unknown',jid), t('seeMenu',jid), t('ex1',jid), t('ex2',jid)], jid); }
function kadNeed(cmd, need, example, jid){ return kad(cmd, [need, 'Egzanp : '+example], jid); }
// === KAD CAPTION - MONOSPACE TI MAJISKIL ANLE A ===
const SMALL={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'};
function smallCaps(s){ return String(s).toLowerCase().split('').map(c=>SMALL[c]||c).join(''); }
function kadCaption(cmd, lines, jid){
  const top = smallCaps(cmd);
  let s = '─⧼ `'+top+'` ⧽─┈≽' + '\n';
  for(const l of lines) s += '   *│✣├─⋄* '+l+'\n';
  s += '   ╰──────────┈⊷';
  return s;
}


function wrapKad(text, max){
  const words = String(text).split(' ');
  const out = []; let cur = '';
  for(const w of words){
    if((cur + ' ' + w).trim().length > max){ out.push(cur.trim()); cur = w; }
    else cur = (cur + ' ' + w).trim();
  }
  if(cur) out.push(cur);
  return out.length ? out : [''];
}
function kadStep(cmd, lines, jid){
  let s = '╭───────────────☘︎ ' + '\n';
  s += '> ╭━━━━━━━❑ `' + smallCaps(cmd) + '` ❑' + '\n';
  for(const l of lines){
    const parts = wrapKad(l, 32);
    for(const part of parts) s += '> ┃➣ ' + part + ' ' + '\n';
  }
  s += '> ╰━━━━━━━━━❑' + '\n';
  s += '╰───────────────☘︎';
  return s;
}
module.exports={kad,kadUnknown,kadNeed,kadCaption,smallCaps,kadStep,t,getLangFor};

