async function showError(sock, jid, msg, erreur, cause, solution) {
  let sol = solution.split("\n").map(l => `┃  ${l}`).join("\n");
  let text = `╭━━━━〔  𝙽𝙴𝚇𝚄𝚂 𝙴𝚁𝚁𝙾𝚁  〕━━━━╮
┃
┃  ✘ ᴅᴇᴍᴀɴᴅᴇ ᴇ́ᴄʜᴏᴜᴇ́ᴇ
┃
┃  ◈ ᴇʀʀᴇᴜʀ : *${erreur}*
┃  ◈ ᴄᴀᴜsᴇ : ${cause}
┃
┃  ✦ sᴏʟᴜᴛɪᴏɴ :
${sol}
┃
╰━━━━━━━〔  𝙽𝙴𝚇𝚄𝚂  〕━━━━━━━╯`;
  await sock.sendMessage(jid, { text }, { quoted: msg });
}
module.exports = { showError };

