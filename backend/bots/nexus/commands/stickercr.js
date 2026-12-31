const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

module.exports = {
  name: 'stickercr',
  alias: ['stickerrecherche','srecherche'],
  desc: 'Chèche foto epi fè sticker - Vèsyon Fix',
  async execute(sock, msg, args) {
    const query = args.join(' ');
    const jid = msg.key.remoteJid;
    if(!query) return sock.sendMessage(jid, { text: '✍️ Itilize: *.stickercr naruto*' }, { quoted: msg });
    await sock.sendMessage(jid, { text: `🎨 Ap chèche: ${query}...` }, { quoted: msg });

    const { fetchRandomImageBuffer } = require('../../../lib/imageFetcher');
    const got = await fetchRandomImageBuffer(query, { botKey: 'nexus', is4k: false });
    if (!got || !got.buffer) {
      return sock.sendMessage(jid, { text: `❌ Pa ka jwenn imaj pou *${query}* kounya. Eseye ankò.` }, { quoted: msg });
    }
    const tmpIn = `/tmp/stickercr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.jpg`;
    const tmpOut = `/tmp/stickercr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.webp`;
    try {
      fs.writeFileSync(tmpIn, got.buffer);
      await execPromise(`ffmpeg -y -i "${tmpIn}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000" -vcodec libwebp -q:v 80 "${tmpOut}"`);
      const webpBuffer = fs.readFileSync(tmpOut);
      await sock.sendMessage(jid, { sticker: webpBuffer }, { quoted: msg });
    } catch (e) {
      console.log('Stickercr convert err:', e.message);
      return sock.sendMessage(jid, { text: `❌ Konvèsyon sticker echwe pou *${query}*: ${e.message.slice(0, 100)}` }, { quoted: msg });
    } finally {
      try { if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn); } catch {}
      try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
    }
  }
};

