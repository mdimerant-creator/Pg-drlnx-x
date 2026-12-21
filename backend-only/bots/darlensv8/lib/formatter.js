function frame(title, body) {
  const lines = String(body).split('\n');
  let out = '╔═══════════════╗\n';
  out += '  ' + title + '\n';
  out += '╠───────────────╣\n';
  for (const l of lines) {
    if (l.trim() === '') { out += '║\n'; continue; }
    out += '║ ' + l + '\n';
  }
  out += '╚═══════════════╝';
  return out;
}
function menuFrame(title, rows) { return frame(title, rows.join('\n')); }
module.exports = { frame, menuFrame };
