const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'database', 'antilink.json');
function load(){ try{ return JSON.parse(fs.readFileSync(file,'utf8')); }catch(e){ return {}; } }
function save(d){ fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file, JSON.stringify(d)); }
function isOn(jid){ return !!load()[jid]; }
function set(jid,v){ const d=load(); d[jid]=v; save(d); }
function hasLink(text){
  if(!text) return false;
  return /(https?:\/\/|www\.|chat\.whatsapp\.com|whatsapp\.com\/channel|youtube\.com|youtu\.be|tiktok\.com|instagram\.com|facebook\.com|fb\.gg|t\.me|discord\.gg)/i.test(text);
}
async function check(sock, jid, msg){
  if(!jid.endsWith('@g.us')) return false;
  if(!isOn(jid)) return false;
  const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || msg.message?.videoMessage?.caption || '';
  if(!hasLink(text)) return false;
  try{
    const meta = await sock.groupMetadata(jid);
    const sender = (msg.key.participant || msg.key.remoteJid).replace(/[^0-9]/g,'');
    const isAdmin = meta.participants.find(p=>p.id.split('@')[0]===sender)?.admin;
    if(isAdmin) return false;
    const botId = sock.user.id.split(':')[0];
    const botAdmin = meta.participants.find(p=>p.id.split('@')[0]===botId)?.admin;
    if(!botAdmin){ console.log('Antilink: bot pa admin, pa ka efase'); return false; }
    // KLE A : itilize msg.key nèt, pa rebati l a men
    await sock.sendMessage(jid, { delete: msg.key });
    await sock.sendMessage(jid, { text: '╭━━━〔 NEXUS X ULTIMATE 〕━━━╮\n┃ ◈ ANTILINK\n┃\n┃ ➤ 🚫 Lyen entèdi! @'+sender+' mesaj la efase.\n┃\n╰━━━━〔 POWERED BY NEXUS 〕━━━━╯', mentions: [sender+'@s.whatsapp.net'] });
    return true;
  }catch(e){ console.log('Antilink error:', e.message); return false; }
}
module.exports = { isOn, set, hasLink, check };

