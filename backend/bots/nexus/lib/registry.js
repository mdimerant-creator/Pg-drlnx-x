const fs = require('fs');
const path = require('path');
const commands = new Map();

function register(cmd){
  if(cmd && cmd.name) commands.set(cmd.name, cmd);
}
// Pou ansyen fichye Phase 1 yo ki itilize register() dirèk
global.register = register;

function loadDir(dir){
  if(!fs.existsSync(dir)) return;
  for(const f of fs.readdirSync(dir)){
    const p = path.join(dir, f);
    if(fs.statSync(p).isDirectory()){ loadDir(p); continue; }
    if(!f.endsWith('.js')) continue;
    try{
      delete require.cache[require.resolve(p)];
      const c = require(p);
      // Nouvo stil : module.exports = { name, ... }
      if(c && c.name) commands.set(c.name, c);
      // Ansyen stil : register({ name, ... }) -> deja anrejistre via global.register
    }catch(e){
      console.log('[REGISTRY] Erè nan', p, ':', e.message);
    }
  }
}

function loadAll(){
  commands.clear();
  loadDir(path.join(__dirname, '..', 'commands'));
}
module.exports = { commands, loadAll, register };

