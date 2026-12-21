// Stil kesyon an - tankou ᴍᴀʟᴀʏsɪᴀɢɪʀʟ
function toFancy(text){
  const map={a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ꜰ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'ꜱ',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ',0:'0',1:'1',2:'2',3:'3',4:'4',5:'5',6:'6',7:'7',8:'8',9:'9'};
  return String(text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split('').map(c=>map[c]||c).join('');
}
// Kad AI NEXUS - tout tèks rete ANDEDAN kad la, pa janm depase
function wrap(text, max){
  const clean = String(text||'').replace(/\r/g,'').replace(/\n/g,' ').replace(/\s+/g,' ').trim();
  const words = clean.split(' ').filter(Boolean);
  const lines=[]; let cur='';
  for(let w of words){
    while(w.length>max){
      if(cur){ lines.push(cur); cur=''; }
      lines.push(w.slice(0,max)); w=w.slice(max);
    }
    if(!cur) cur=w;
    else if((cur+' '+w).length<=max) cur+=' '+w;
    else { lines.push(cur); cur=w; }
  }
  if(cur) lines.push(cur);
  return lines.length?lines:[''];
}
function aiFrame(question, answer){
  const MAX = 22; // 22 = rantre nan ekran telefòn, pa depase ankò
  const qLines = wrap(question, MAX);
  const aLines = wrap(answer, MAX).slice(0, 30);
  let out='';
  out+='╔═══════════════╗\n';
  out+='          〔 *AI NEXUS* 〕    ─────────────────\n';
  out+='> ┆𖤍╭────↯\n';
  for(const l of qLines) out+='> ┃𖤍│  → '+toFancy(l)+'\n';
  for(const l of aLines) out+='> ┃𖤍│➣ '+l+'\n';
  out+='> ┆𖤍╰────↯\n';
  out+='> ╰┄┄┄┄┄┄┄┄┄┄┄┄┄〩';
  return out;
}
module.exports={ aiFrame, wrap };

