function getLangFor(jid){
  try{
    const db=require('./db');
    if(jid && db.data?.users?.[jid]?.lang) return db.data.users[jid].lang;
    if(jid && global.db && global.db['lang_'+jid]) return global.db['lang_'+jid];
    return db.data?.settings?.langDefault || 'fr';
  }catch(e){ return 'fr'; }
}
let TRANS={}; try{ TRANS=require('./translations.json'); }catch(e){}
function t(key, jid){
  const l=getLangFor(jid);
  if(TRANS[l] && TRANS[l][key]) return TRANS[l][key];
  if(TRANS.ht && TRANS.ht[key]) return TRANS.ht[key];
  return key;
}
module.exports={getLangFor,t};

