'use strict';

const fs = require('fs');
const { execFile } = require('child_process');
const { promisify } = require('util');
const axios = require('axios');
const yts = require('yt-search');
const config = require('../config');
const { register } = require('../lib/registry');
const { pick, reply, makeTempPath, cleanupFiles } = require('../lib/i18n_cmd');

const execFileAsync = promisify(execFile);
const MAX_WA_BYTES = 16 * 1024 * 1024; // 16 MB safe WhatsApp media limit

function reg(name, desc, run) {
  register({ name, category: 'DOWNLOAD', desc, run });
}

async function fetchImageUrl(query, suffix = '') {
  const q = `${query} ${suffix}`.trim();
  const sources = [
    async () => {
      const r = await axios.get(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=8`, { timeout: 10000 });
      return (r.data?.results || []).map((x) => x.url).filter(Boolean);
    },
    async () => {
      const r = await axios.get(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&prop=imageinfo&iiprop=url&format=json&gsrlimit=8`, { timeout: 10000 });
      return Object.values(r.data?.query?.pages || {}).map((p) => p.imageinfo?.[0]?.url).filter((u) => u && /\.(jpg|jpeg|png|webp)/i.test(u));
    }
  ];
  for (const fn of sources) {
    try {
      const list = await fn();
      if (list.length > 0) return list[Math.floor(Math.random() * Math.min(5, list.length))];
    } catch {}
  }
  return `https://loremflickr.com/720/720/${encodeURIComponent(query || 'wallpaper')}`;
}

function formatAudioCaption(v) {
  return `🎵 *${v.title || 'Audio'}*\n👤 Channel : ${v.author?.name || '-'}\n⏱️ Durée : ${v.timestamp || '-'}\n👁️ Views : ${v.views || '-'}\n🔗 ${v.url}`;
}

function formatVideoCaption(v) {
  return `🎬 *${v.title || 'Video'}*\n⏱️ Durée : ${v.timestamp || '-'}\n👁️ Views : ${v.views || '-'}\n🔗 ${v.url}`;
}

async function tryCobalt(url, isAudio = false, lowQuality = false) {
  const endpoints = [
    'https://api.cobalt.tools/',
    'https://cobalt.api.timelessnesses.me/',
    'https://cobalt-api.kwiatekmicek.com/'
  ];
  const body = isAudio
    ? { url, downloadMode: 'audio', audioFormat: 'mp3', audioBitrate: lowQuality ? '128' : '192' }
    : { url, downloadMode: 'auto', videoQuality: lowQuality ? '360' : '480' };
  for (const ep of endpoints) {
    try {
      const r = await axios.post(ep, body, {
        timeout: 12000,
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' }
      });
      if (r.data?.url) return r.data.url;
    } catch {}
  }
  return null;
}

async function tryCobaltBuffer(url, isAudio = false, lowQuality = false) {
  const direct = await tryCobalt(url, isAudio, lowQuality);
  if (!direct) return null;
  try {
    const media = await axios.get(direct, { responseType: 'arraybuffer', timeout: 30000 });
    return Buffer.from(media.data);
  } catch {
    return null;
  }
}

async function tryYtDlpBuffer(url, isAudio = false, lowQuality = false) {
  const ext = isAudio ? 'mp3' : 'mp4';
  const tmpOut = makeTempPath(ext);
  try {
    const args = isAudio
      ? ['-f', 'bestaudio', '-x', '--audio-format', 'mp3', '--audio-quality', lowQuality ? '128K' : '192K', '-o', tmpOut, url]
      : ['-f', lowQuality ? 'best[height<=360][ext=mp4]/worst[ext=mp4]' : 'best[height<=480][ext=mp4]/best[ext=mp4]', '-o', tmpOut, url];
    await execFileAsync('yt-dlp', args, { timeout: 45000 });
    if (fs.existsSync(tmpOut)) return fs.readFileSync(tmpOut);
  } catch {} finally {
    cleanupFiles(tmpOut);
  }
  return null;
}

async function compressWithFfmpeg(buf, isAudio) {
  const inF = makeTempPath(isAudio ? 'mp3' : 'mp4');
  const outF = makeTempPath(isAudio ? 'mp3' : 'mp4');
  try {
    fs.writeFileSync(inF, buf);
    const ffArgs = isAudio
      ? ['-y', '-i', inF, '-b:a', '128k', '-vn', outF]
      : ['-y', '-i', inF, '-vf', 'scale=-2:360', '-c:v', 'libx264', '-crf', '30', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', outF];
    await execFileAsync('ffmpeg', ffArgs, { timeout: 60000 });
    if (fs.existsSync(outF)) return fs.readFileSync(outF);
  } catch {} finally {
    cleanupFiles(inF, outF);
  }
  return buf;
}

async function downloadYouTubeMedia(url, isAudio) {
  let buf = (await tryCobaltBuffer(url, isAudio, false)) || (await tryYtDlpBuffer(url, isAudio, false));
  if (!buf || buf.length > MAX_WA_BYTES) {
    const small = (await tryCobaltBuffer(url, isAudio, true)) || (await tryYtDlpBuffer(url, isAudio, true));
    if (small) buf = small;
  }
  if (buf && buf.length > MAX_WA_BYTES) {
    buf = await compressWithFfmpeg(buf, isAudio);
  }
  if (!buf) return { status: 'failed' };
  if (buf.length > MAX_WA_BYTES) return { status: 'too_large' };
  return { status: 'ok', buffer: buf };
}

async function sendAudioWithCaption(sock, jid, msg, v) {
  const dl = await downloadYouTubeMedia(v.url, true);
  if (dl.status === 'too_large') {
    return sock.sendMessage(jid, { text: `Fichye a twò gwo, men link lan:\n${v.url}` }, { quoted: msg });
  }
  if (dl.status !== 'ok') {
    return sock.sendMessage(jid, { text: pick(jid, `❌ Pa ka telechaje odyo a pou kounya.\n🔗 ${v.url}`, `❌ Impossible de télécharger l'audio pour le moment.\n🔗 ${v.url}`, `❌ Could not download audio right now.\n🔗 ${v.url}`) }, { quoted: msg });
  }
  const safeName = String(v.title || 'audio').replace(/[\\/:*?"<>|]/g, '').slice(0, 80) || 'audio';
  await sock.sendMessage(jid, { audio: dl.buffer, mimetype: 'audio/mpeg', fileName: `${safeName}.mp3` }, { quoted: msg });
  await sock.sendMessage(jid, { text: formatAudioCaption(v) }, { quoted: msg });
}

async function sendVideoWithCaption(sock, jid, msg, v) {
  const dl = await downloadYouTubeMedia(v.url, false);
  if (dl.status === 'too_large') {
    return sock.sendMessage(jid, { text: `Fichye a twò gwo, men link lan:\n${v.url}` }, { quoted: msg });
  }
  if (dl.status !== 'ok') {
    return sock.sendMessage(jid, { text: pick(jid, `❌ Pa ka telechaje videyo a pou kounya.\n🔗 ${v.url}`, `❌ Impossible de télécharger la vidéo pour le moment.\n🔗 ${v.url}`, `❌ Could not download video right now.\n🔗 ${v.url}`) }, { quoted: msg });
  }
  await sock.sendMessage(jid, { video: dl.buffer, mimetype: 'video/mp4' }, { quoted: msg });
  await sock.sendMessage(jid, { text: formatVideoCaption(v) }, { quoted: msg });
}

async function searchYoutubeFirst(query) {
  try {
    const res = await yts(query);
    return res?.videos?.[0] || null;
  } catch {
    return null;
  }
}

reg('photo', 'Chèche epi voye yon foto', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim();
  if (!q) return reply(sock, jid, msg, 'PHOTO', pick(jid, 'Itilize : .photo naruto', 'Usage : .photo naruto', 'Usage : .photo naruto'));
  try {
    const url = await fetchImageUrl(q);
    const img = await axios.get(url, { responseType: 'arraybuffer', timeout: 12000, headers: { 'User-Agent': 'Mozilla/5.0' } });
    await sock.sendMessage(jid, { image: Buffer.from(img.data), caption: `🖼️ ${q}` }, { quoted: msg });
  } catch {
    await reply(sock, jid, msg, 'PHOTO', pick(jid, `🔎 Lyen foto pou *${q}* : https://unsplash.com/s/photos/${encodeURIComponent(q)}`, `🔎 Résultat photo pour *${q}* : https://unsplash.com/s/photos/${encodeURIComponent(q)}`, `🔎 Photo results for *${q}* : https://unsplash.com/s/photos/${encodeURIComponent(q)}`));
  }
});

reg('photoanime', 'Chèche epi voye yon foto anime', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim() || 'anime wallpaper';
  try {
    let url = null;
    if (!args.length) {
      try {
        const r = await axios.get('https://api.waifu.pics/sfw/waifu', { timeout: 8000 });
        url = r.data?.url || null;
      } catch {}
    }
    if (!url) url = await fetchImageUrl(q, 'anime');
    const img = await axios.get(url, { responseType: 'arraybuffer', timeout: 12000, headers: { 'User-Agent': 'Mozilla/5.0' } });
    await sock.sendMessage(jid, { image: Buffer.from(img.data), caption: `🌸 Anime : ${q}` }, { quoted: msg });
  } catch {
    await reply(sock, jid, msg, 'PHOTOANIME', pick(jid, `🔎 Chèche anime *${q}* : https://wallhaven.cc/search?q=${encodeURIComponent(q)}`, `🔎 Anime *${q}* : https://wallhaven.cc/search?q=${encodeURIComponent(q)}`, `🔎 Anime *${q}* : https://wallhaven.cc/search?q=${encodeURIComponent(q)}`));
  }
});

reg('play', 'Chèche mizik sou YouTube epi voye odyo MP3 + caption', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim();
  if (!q) return reply(sock, jid, msg, 'PLAY', pick(jid, 'Itilize : .play Alan Walker', 'Usage : .play Alan Walker', 'Usage : .play Alan Walker'));
  const v = await searchYoutubeFirst(q);
  if (!v) return reply(sock, jid, msg, 'PLAY', pick(jid, `❌ Pa jwenn mizik pou *${q}*.`, `❌ Aucun résultat pour *${q}*.`, `❌ No song found for *${q}*.`));
  await sendAudioWithCaption(sock, jid, msg, v);
});

reg('ytmp3', 'Telechaje odyo MP3 depi link oswa non YouTube', async (sock, jid, msg, args) => {
  const input = args.join(' ').trim();
  if (!input) return reply(sock, jid, msg, 'YTMP3', pick(jid, 'Itilize : .ytmp3 <lyen oswa non mizik>', 'Usage : .ytmp3 <lien ou titre>', 'Usage : .ytmp3 <link or title>'));
  const isUrl = /^https?:\/\//i.test(input);
  const v = isUrl ? { url: input, title: 'YouTube Audio', author: { name: '-' }, timestamp: '-', views: '-' } : await searchYoutubeFirst(input);
  if (!v) return reply(sock, jid, msg, 'YTMP3', pick(jid, `❌ Pa jwenn rezilta pou *${input}*.`, `❌ Aucun résultat pour *${input}*.`, `❌ No results for *${input}*.`));
  await sendAudioWithCaption(sock, jid, msg, v);
});

reg('ytmp4', 'Telechaje videyo MP4 depi link oswa non YouTube', async (sock, jid, msg, args) => {
  const input = args.join(' ').trim();
  if (!input) return reply(sock, jid, msg, 'YTMP4', pick(jid, 'Itilize : .ytmp4 <lyen oswa non videyo>', 'Usage : .ytmp4 <lien ou titre>', 'Usage : .ytmp4 <link or title>'));
  const isUrl = /^https?:\/\//i.test(input);
  const v = isUrl ? { url: input, title: 'YouTube Video', timestamp: '-', views: '-' } : await searchYoutubeFirst(input);
  if (!v) return reply(sock, jid, msg, 'YTMP4', pick(jid, `❌ Pa jwenn rezilta pou *${input}*.`, `❌ Aucun résultat pour *${input}*.`, `❌ No results for *${input}*.`));
  await sendVideoWithCaption(sock, jid, msg, v);
});

reg('video', 'Chèche epi voye videyo MP4 YouTube + caption', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim();
  if (!q) return reply(sock, jid, msg, 'VIDEO', pick(jid, 'Itilize : .video Akashi edit', 'Usage : .video Akashi edit', 'Usage : .video Akashi edit'));
  const v = await searchYoutubeFirst(q);
  if (!v) return reply(sock, jid, msg, 'VIDEO', pick(jid, `❌ Pa jwenn videyo pou *${q}*.`, `❌ Aucune vidéo trouvée pour *${q}*.`, `❌ No video found for *${q}*.`));
  await sendVideoWithCaption(sock, jid, msg, v);
});

reg('videol', 'Chèche lis 5 videyo sou YouTube', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim();
  if (!q) return reply(sock, jid, msg, 'VIDEOL', pick(jid, 'Itilize : .videol non rechèch', 'Usage : .videol recherche', 'Usage : .videol search'));
  try {
    const res = await yts(q);
    const list = (res?.videos || []).slice(0, 5);
    if (!list.length) return reply(sock, jid, msg, 'VIDEOL', pick(jid, 'Pa jwenn rezilta.', 'Aucun résultat.', 'No results.'));
    const body = list.map((v, i) => `${i + 1}. *${v.title}* (${v.timestamp})\n   ${v.url}`).join('\n');
    await reply(sock, jid, msg, 'VIDEOL', body);
  } catch {
    await reply(sock, jid, msg, 'VIDEOL', `🔎 https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`);
  }
});

reg('tiktok', 'Telechaje videyo TikTok san watermark', async (sock, jid, msg, args) => {
  const url = args[0] || '';
  if (!url || !/tiktok\.com/i.test(url)) {
    return reply(sock, jid, msg, 'TIKTOK', pick(jid, 'Itilize : .tiktok <lyen TikTok>', 'Usage : .tiktok <lien TikTok>', 'Usage : .tiktok <TikTok link>'));
  }
  try {
    const r = await axios.get(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 12000 });
    const dl = r.data?.data?.play;
    if (dl) {
      const vid = await axios.get(dl, { responseType: 'arraybuffer', timeout: 20000 });
      return await sock.sendMessage(jid, { video: Buffer.from(vid.data), caption: `🎵 ${r.data?.data?.title || 'TikTok'}` }, { quoted: msg });
    }
  } catch {}
  const direct = await tryCobalt(url, false);
  if (direct) {
    try {
      const vid = await axios.get(direct, { responseType: 'arraybuffer', timeout: 20000 });
      return await sock.sendMessage(jid, { video: Buffer.from(vid.data), caption: '🎵 TikTok' }, { quoted: msg });
    } catch {}
  }
  await reply(sock, jid, msg, 'TIKTOK', pick(jid, `🔗 Lyen TikTok : ${url}\n💡 API TikTok la pa reponn kounya.`, `🔗 Lien TikTok : ${url}\n💡 API TikTok indisponible.`, `🔗 TikTok link : ${url}\n💡 TikTok API unavailable.`));
});

reg('igdl', 'Telechaje Reels / Foto Instagram', async (sock, jid, msg, args) => {
  const url = args[0] || '';
  if (!url || !/instagram\.com/i.test(url)) {
    return reply(sock, jid, msg, 'IGDL', pick(jid, 'Itilize : .igdl <lyen Instagram>', 'Usage : .igdl <lien Instagram>', 'Usage : .igdl <Instagram link>'));
  }
  const direct = await tryCobalt(url, false);
  if (direct) {
    try {
      const res = await axios.get(direct, { responseType: 'arraybuffer', timeout: 20000 });
      const ct = String(res.headers?.['content-type'] || '');
      if (ct.includes('image')) {
        return await sock.sendMessage(jid, { image: Buffer.from(res.data), caption: '📸 Instagram' }, { quoted: msg });
      }
      return await sock.sendMessage(jid, { video: Buffer.from(res.data), caption: '🎬 Instagram' }, { quoted: msg });
    } catch {}
  }
  await reply(sock, jid, msg, 'IGDL', pick(jid, `🔗 Lyen Instagram : ${url}\n💡 Sèvè telechajman an pa disponib kounya.`, `🔗 Lien Instagram : ${url}\n💡 Serveur indisponible.`, `🔗 Instagram link : ${url}\n💡 Download server unavailable.`));
});

reg('fbdl', 'Telechaje videyo Facebook', async (sock, jid, msg, args) => {
  const url = args[0] || '';
  if (!url || !/(facebook\.com|fb\.watch|fb\.gg)/i.test(url)) {
    return reply(sock, jid, msg, 'FBDL', pick(jid, 'Itilize : .fbdl <lyen Facebook>', 'Usage : .fbdl <lien Facebook>', 'Usage : .fbdl <Facebook link>'));
  }
  const direct = await tryCobalt(url, false);
  if (direct) {
    try {
      const res = await axios.get(direct, { responseType: 'arraybuffer', timeout: 20000 });
      return await sock.sendMessage(jid, { video: Buffer.from(res.data), caption: '📘 Facebook' }, { quoted: msg });
    } catch {}
  }
  await reply(sock, jid, msg, 'FBDL', pick(jid, `🔗 Lyen Facebook : ${url}\n💡 Sèvè telechajman an pa disponib kounya.`, `🔗 Lien Facebook : ${url}\n💡 Serveur indisponible.`, `🔗 Facebook link : ${url}\n💡 Download server unavailable.`));
});
