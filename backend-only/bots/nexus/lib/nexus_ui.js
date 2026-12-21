async function showProcess(sock, jid, msg){
  let m = await sock.sendMessage(jid, { text: `╭━━━━〔  NEXUS PROCESS 〕━━━━╮\n┃\n┃  ◈ REQUEST RECEIVED\n┃  ◈ PROCESSING...\n┃\n┃  [██░░░░░░░░]  20%\n┃\n┃  Please wait while NEXUS\n┃  processes your request.\n┃\n╰━━━━━〔 NEXUS ENGINE 〕━━━━━╯` }, { quoted: msg });
  await new Promise(r=>setTimeout(r,800));
  try{ await sock.sendMessage(jid, { text: `╭━━━━〔  NEXUS PROCESS 〕━━━━╮\n┃\n┃  ◈ REQUEST RECEIVED\n┃  ◈ PROCESSING...\n┃\n┃  [██████░░░░]  60%\n┃\n┃  Please wait while NEXUS\n┃  processes your request.\n┃\n╰━━━━━〔 NEXUS ENGINE 〕━━━━━╯`, edit: m.key }); }catch(e){}
  await new Promise(r=>setTimeout(r,800));
  try{ await sock.sendMessage(jid, { text: `╭━━━━〔  NEXUS PROCESS 〕━━━━╮\n┃\n┃  ◈ REQUEST RECEIVED\n┃  ◈ PROCESSING...\n┃\n┃  [██████████]  100%\n┃\n┃  Please wait while NEXUS\n┃  processes your request.\n┃\n╰━━━━━〔 NEXUS ENGINE 〕━━━━━╯`, edit: m.key }); }catch(e){}
  await new Promise(r=>setTimeout(r,400));
  try{ await sock.deleteMessage(jid, m.key); }catch(e){ try{ await sock.sendMessage(jid, { delete: m.key }); }catch(_){} }
}
function frame(category, lines){
  let out = `╔══〔 ◈ NEXUS COMMAND ◈ 〕══╗\n║\n║  ⌬ CATEGORY : ${category}\n║\n╠══════════════════════\n║\n`;
  for(let l of lines) out += `║  ◈ ${l[0]}\n║  ├─ ${l[1]}\n║\n`;
  out += `╚═══〔 NEXUS X ULTIMATE 〕═══╝`;
  return out;
}
function getSender(msg){ return msg.key.participant || msg.key.remoteJid || ''; }
function isOwner(msg){
  const s = getSender(msg);
  const owners = ['18092508472','119563903602874'];
  return owners.some(o => s.includes(o));
}
module.exports = { showProcess, frame, getSender, isOwner };

