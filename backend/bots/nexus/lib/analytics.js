const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '../data/analytics.json');
function load(){ try{ return JSON.parse(fs.readFileSync(FILE,'utf8')); }catch(e){ return {}; } }
function save(d){ try{ fs.writeFileSync(FILE, JSON.stringify(d,null,2)); }catch(e){} }
function record(jid, sender, text){
  if(!jid.endsWith('@g.us')) return;
  let d = load();
  if(!d[jid]) d[jid] = { total:0, members:{}, hours:{}, days:{}, lastReset: Date.now() };
  let g = d[jid];
  g.total++;
  if(!g.members[sender]) g.members[sender] = { count:0, name: sender.split('@')[0] };
  g.members[sender].count++;
  let now = new Date();
  let h = now.getHours(); g.hours[h] = (g.hours[h]||0)+1;
  let day = now.toISOString().slice(0,10); g.days[day] = (g.days[day]||0)+1;
  save(d);
}
function getGroup(jid){ let d = load(); return d[jid] || { total:0, members:{}, hours:{}, days:{}, lastReset: Date.now() }; }
function resetGroup(jid){ let d = load(); d[jid] = { total:0, members:{}, hours:{}, days:{}, lastReset: Date.now() }; save(d); }
module.exports = { record, getGroup, resetGroup, load };

