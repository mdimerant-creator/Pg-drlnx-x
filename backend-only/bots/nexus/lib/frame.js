// NEXUS X ULTIMATE - Cadre unique
function frame(title, body) {
  const lines = String(body || '').split('\n');
  let out = '╭━━━〔 NEXUS X ULTIMATE 〕━━━╮\n';
  out += '┃ ◈ ' + title + '\n';
  out += '┃\n';
  for (const l of lines) out += '┃ ➤ ' + l + '\n';
  out += '┃\n';
  out += '╰━━━━〔 POWERED BY NEXUS 〕━━━━╯';
  return out;
}
function runtime(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h + 'h ' + m + 'm ' + sec + 's';
}
module.exports = { frame, runtime };

