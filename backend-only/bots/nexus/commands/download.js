'use strict';

const axios = require('axios');
const yts = require('yt-search');
const config = require('../config');
const { register } = require('../lib/registry');
const { pick, reply } = require('../lib/i18n_cmd');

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

async function tryCobalt(url, isAudio = false) {
  const endpoints = ['https://api.cobalt.tools/', 'https://cobalt.api.timelessnesses.me/'];
  for (const ep of endpoints) {
    try {
      const r = await axios.post(
        ep,
        { url, downloadMode: isAudio ? 'audio' : 'auto', audioFormat: 'mp3', videoQuality: '480' },
        { timeout: 10000, headers: { Accept: 'application/json', 'Content-Type': 'application/json' } }
      );
      if (r.data?.url) return r.data.url;
    } catch {}
  }
  return null;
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

reg('play', 'Chèche mizik sou YouTube epi jwe/voye lyen', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim();
  if (!q) return reply(sock, jid, msg, 'PLAY', pick(jid, 'Itilize : .play non chante a', 'Usage : .play nom de la chanson', 'Usage : .play song name'));
  const v = await searchYoutubeFirst(q);
  if (!v) return reply(sock, jid, msg, 'PLAY', pick(jid, `🔎 Chèche : https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, `🔎 Recherche : https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, `🔎 Search : https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`));
  const direct = await tryCobalt(v.url, true);
  if (direct) {
    try {
      const res = await axios.get(direct, { responseType: 'arraybuffer', timeout: 18000 });
      await sock.sendMessage(jid, { audio: Buffer.from(res.data), mimetype: 'audio/mpeg', fileName: `${v.title}.mp3` }, { quoted: msg });
      return;
    } catch {}
  }
  const caption = `🎵 *${v.title}*\n👤 ${v.author?.name || '-'}\n⏱️ ${v.timestamp || '-'}\n👁️ ${v.views || '-'}\n🔗 ${v.url}`;
  if (v.thumbnail) {
    try {
      const thumb = await axios.get(v.thumbnail, { responseType: 'arraybuffer', timeout: 8000 });
      return await sock.sendMessage(jid, { image: Buffer.from(thumb.data), caption }, { quoted: msg });
    } catch {}
  }
  await reply(sock, jid, msg, 'PLAY', caption);
});

reg('ytmp3', 'Telechaje / jwenn odyo MP3 sou YouTube', async (sock, jid, msg, args) => {
  const input = args.join(' ').trim();
  if (!input) return reply(sock, jid, msg, 'YTMP3', pick(jid, 'Itilize : .ytmp3 <lyen oswa non mizik>', 'Usage : .ytmp3 <lien ou titre>', 'Usage : .ytmp3 <link or title>'));
  const isUrl = /^https?:\/\//i.test(input);
  const v = isUrl ? { url: input, title: 'YouTube Audio', timestamp: '-' } : await searchYoutubeFirst(input);
  const targetUrl = v?.url || input;
  const direct = await tryCobalt(targetUrl, true);
  if (direct) {
    try {
      const res = await axios.get(direct, { responseType: 'arraybuffer', timeout: 20000 });
      return await sock.sendMessage(jid, { audio: Buffer.from(res.data), mimetype: 'audio/mpeg', fileName: `${v?.title || 'audio'}.mp3` }, { quoted: msg });
    } catch {}
  }
  await reply(
    sock,
    jid,
    msg,
    'YTMP3',
    pick(
      jid,
      `🎵 *${v?.title || 'Audio'}*\n🔗 ${targetUrl}\n💡 Sèvè MP3 ekstèn lan pa disponib pou kounya — ou ka louvri lyen an dirèk.`,
      `🎵 *${v?.title || 'Audio'}*\n🔗 ${targetUrl}\n💡 Convertisseur MP3 temporairement occupé — utilisez le lien direct.`,
      `🎵 *${v?.title || 'Audio'}*\n🔗 ${targetUrl}\n💡 MP3 converter temporarily busy — open the direct link.`
    )
  );
});

reg('ytmp4', 'Telechaje / jwenn videyo MP4 sou YouTube', async (sock, jid, msg, args) => {
  const input = args.join(' ').trim();
  if (!input) return reply(sock, jid, msg, 'YTMP4', pick(jid, 'Itilize : .ytmp4 <lyen oswa non videyo>', 'Usage : .ytmp4 <lien ou titre>', 'Usage : .ytmp4 <link or title>'));
  const isUrl = /^https?:\/\//i.test(input);
  const v = isUrl ? { url: input, title: 'YouTube Video', timestamp: '-' } : await searchYoutubeFirst(input);
  const targetUrl = v?.url || input;
  const direct = await tryCobalt(targetUrl, false);
  if (direct) {
    try {
      const res = await axios.get(direct, { responseType: 'arraybuffer', timeout: 22000 });
      return await sock.sendMessage(jid, { video: Buffer.from(res.data), caption: `🎬 ${v?.title || ''}` }, { quoted: msg });
    } catch {}
  }
  await reply(sock, jid, msg, 'YTMP4', `🎬 *${v?.title || 'Video'}*\n⏱️ ${v?.timestamp || '-'}\n🔗 ${targetUrl}`);
});

reg('video', 'Chèche epi voye yon videyo YouTube', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim();
  if (!q) return reply(sock, jid, msg, 'VIDEO', pick(jid, 'Itilize : .video non videyo a', 'Usage : .video titre', 'Usage : .video title'));
  const v = await searchYoutubeFirst(q);
  if (!v) return reply(sock, jid, msg, 'VIDEO', `🔎 https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`);
  const direct = await tryCobalt(v.url, false);
  if (direct) {
    try {
      const res = await axios.get(direct, { responseType: 'arraybuffer', timeout: 22000 });
      return await sock.sendMessage(jid, { video: Buffer.from(res.data), caption: `🎬 ${v.title}` }, { quoted: msg });
    } catch {}
  }
  await reply(sock, jid, msg, 'VIDEO', `🎬 *${v.title}*\n⏱️ ${v.timestamp || '-'}\n👁️ ${v.views || '-'}\n🔗 ${v.url}`);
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
