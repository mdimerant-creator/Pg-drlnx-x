const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'database', 'nexus.json');
function load() {
  try {
    if (!fs.existsSync(file)) return fresh();
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch { return fresh(); }
}
function fresh() {
  return { settings: { mode: 'public', langDefault: 'fr' }, users: {}, groups: {}, warns: {}, premium: [], logs: [] };
}
let data = load();
function save() {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}
function getUser(jid) {
  if (!data.users[jid]) { data.users[jid] = { lang: 'fr', xp: 0, joined: Date.now() }; save(); }
  return data.users[jid];
}
function getGroup(jid) {
  if (!data.groups[jid]) { data.groups[jid] = { antilink: false, antispam: false, welcome: true, goodbye: true, rules: '' }; save(); }
  return data.groups[jid];
}
function addLog(action, jid, by) {
  data.logs.unshift({ action, jid, by, at: new Date().toISOString() });
  data.logs = data.logs.slice(0, 200);
  save();
}
module.exports = { data, save, getUser, getGroup, addLog };

