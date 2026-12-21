const fs = require('fs');
const pathMod = require('path');
const path = 'database/groups.json';
function load(){ try{ return JSON.parse(fs.readFileSync(path,'utf8')); }catch(e){ return {}; } }
function save(d){ fs.mkdirSync(pathMod.dirname(path), { recursive: true }); fs.writeFileSync(path, JSON.stringify(d,null,2)); }
function getLang(jid){ const db=load(); return db[jid]?.lang || 'fr'; }
function setLang(jid, lang){ const db=load(); if(!db[jid]) db[jid]={}; db[jid].lang=lang; save(db); }
const T = {
  fr: { needAdmin:'Ou dwe admin pou fè sa.', needBotAdmin:'Bot la dwe admin.', needArgs:'Manke paramèt.', unknown:'Kòmand enkoni.', langSet:'Lang chanje pou Français.', onlyGroup:'Kòmand sa a pou gwoup sèlman.' },
  en: { needAdmin:'You must be admin.', needBotAdmin:'Bot must be admin.', needArgs:'Missing arguments.', unknown:'Unknown command.', langSet:'Language set to English.', onlyGroup:'This command is for groups only.' }
};
module.exports = { getLang, setLang, T };
