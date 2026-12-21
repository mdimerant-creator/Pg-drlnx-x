function head(){ return `╭━━━〔 ✦ AURELION ✦ 〕━━━╮\n┃  👑 ROYAL • CYBER • LUXE\n┃  ✦ ELITE MIXED INTERFACE`; }
function foot(){ return `╰━━━━━━〔 AURELION SIGNATURE 〕━━━━━━╯`; }
function royal(title, rows){
  let flat = [];
  for(const r of rows){ flat.push(...String(r).split('\n')); }
  return `${head()}\n┣━━━━━━━━━━━━━━━━━━━━\n┃  ◆ ${title}\n┃\n${flat.map(r=>'┃  '+r).join('\n')}\n┃\n${foot()}`;
}
function diamond(action, rows){ return `╭━━━━━━〔 💎 AURELION 💎 〕━━━━━━╮\n┃\n┃       ✦ ${action} ✦\n┃\n${rows.map(r=>'┃  '+r).join('\n')}\n┃\n╰━━━━━━〔 PREMIUM SYSTEM 〕━━━━━━╯`; }
function cyber(title, rows){ return `╔═══「 AURELION • ${title} 」═══╗\n║\n${rows.map(r=>'║  ◉ '+r).join('\n')}\n║\n╚═══「 AURELION CYBER CORE 」═══╝`; }
function errorBox(title, msg, fix=''){ return `┌────── ◈ AURELION NOTICE ◈ ──────┐\n│\n│  STATUS : ❌ ${title}\n│  MESSAGE : ${msg}\n${fix?`│  FIX : ${fix}\n`:''}│\n└────── AURELION ULTIMATE ────────┘`; }
function successBox(action, rows=[]){ return diamond('ACTION COMPLETED', [`◈ STATUS : SUCCESS`, `◈ ACTION : ${action}`, ...rows]); }
function usageBox(cmd, ex){ return cyber('UTILISATION', [`COMMANDE : ${cmd}`, `EXEMPLE : ${ex}`]); }
function mainMenu(){ return `${head()}\n┣━━━━━━━━━━━━━━━━━━━━\n┃ ◈ BOT : AURELION\n┃ ◈ STATUS : ONLINE\n┃ ◈ PREFIX : .\n┃ ◈ VERSION : V1.0\n┃ ◈ OWNER : NEXUS\n┃ ◈ COMMANDES : 100\n┣━━━━━━━━━━━━━━━━━━━━\n┃ 〔 SELECT A CATEGORY 〕\n┃\n┃ 01. ◈ GENERAL — .general\n┃ 02. ◈ FREE FIRE — .freefire\n┃ 03. ◈ AI — .ai\n┃ 04. ◈ MEDIA — .media\n┃ 05. ◈ DOWNLOADER — .downloader\n┃ 06. ◈ GROUP — .group\n┃ 07. ◈ UTILITIES — .utilities\n┃ 08. ◈ GAMES — .games\n┃ 09. ◈ SECURITY — .security\n┃ 10. ◈ SOCIAL — .social\n┃\n${foot()}`; }
module.exports = { royal, diamond, cyber, errorBox, successBox, usageBox, mainMenu };
