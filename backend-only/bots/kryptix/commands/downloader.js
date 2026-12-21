'use strict';

const axios = require('axios');
const yts = require('yt-search');
const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { style } = require('./fontStyle');
const { replyCard } = require('./sysCard');

const FIFTY_MB = 50 * 1024 * 1024;
const TIMEOUT = 25000;

// Sèlman 4 stil ofisyèl yo — pa gen 5èm stil
const BAR_STYLES = [
  { prefix: '◈ _𝗱𝗼𝘄𝗻𝗹𝗼𝗮𝗱_', empty: '▱', full: '▰' },
  { prefix: '⌬ _𝖉𝖔𝖜𝖓𝖑𝖔𝖆𝖉_', empty: '◇', full: '◆' },
  { prefix: '✣ _𝘥𝘰𝘸𝘯𝘭𝘰𝘢𝘥_', empty: '⬡', full: '⬢' },
  { prefix: '✧ _𝙙𝙤𝙬𝙣𝙡𝙤𝙖𝗱_', empty: '▱', full: '▰' }
];

function formatBox(lines) {
  return [
    '╔═══════════════════╗',
    '║ 〔 KRYPTIX-MD 〕',
    '╠═══════════════════╣',
    ...lines.map((l) => `║ ⌬ ${style(l)}`),
    '╚═══════════════════╝'
  ].join('\n');
}

function formatSeconds(seconds) {
  const n = Number(seconds);
  if (!Number.isFinite(n) || n <= 0) return '0:00';
  const total = Math.floor(n);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function buildBarText(barStyle, pct) {
  const filled = Math.max(0, Math.min(4, Math.round(pct / 25)));
  const bar = barStyle.full.repeat(filled) + barStyle.empty.repeat(4 - filled);
  return `${barStyle.prefix} ${bar} ${pct}%`;
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function runExecFile(cmd, args) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 120000, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

async function searchYouTubeVideo(query) {
  const search = await yts(query);
  const video = search && Array.isArray(search.videos) ? search.videos[0] : null;
  if (!video || !video.url) return null;

  const duration =
    video.timestamp && String(video.timestamp).trim()
      ? String(video.timestamp).trim()
      : formatSeconds(video.seconds);

  return {
    title: video.title || query,
    duration,
    channel: (video.author && video.author.name) || 'Inconnu',
    thumbnail: video.thumbnail || null,
    url: video.url
  };
}

async function tryYtDlpBuffer(url, isAudio = false) {
  const ext = isAudio ? 'mp3' : 'mp4';
  const tmpFile = path.join(os.tmpdir(), `kryptix_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`);
  const args = isAudio
    ? ['-x', '--audio-format', 'mp3', '--no-playlist', '-o', tmpFile, url]
    : ['-f', 'mp4[height<=720]/best[ext=mp4]/best', '--no-playlist', '-o', tmpFile, url];

  try {
    await runExecFile('yt-dlp', args);
    const actual = fs.existsSync(tmpFile) ? tmpFile : `${tmpFile}.${ext}`;
    if (!fs.existsSync(actual)) return null;
    const buf = fs.readFileSync(actual);
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  } finally {
    try { fs.unlinkSync(tmpFile); } catch {}
    try { fs.unlinkSync(`${tmpFile}.${ext}`); } catch {}
  }
}

function extractMediaUrl(data) {
  if (!data || typeof data !== 'object') return null;
  const candidates = [
    data?.result?.download?.url,
    data?.result?.url,
    data?.result?.video,
    data?.result?.mp4,
    data?.data?.url,
    data?.data?.download_url,
    data?.url,
    data?.download_url
  ];
  for (const u of candidates) {
    if (typeof u === 'string' && /^https?:\/\//i.test(u)) return u;
  }
  return null;
}

async function tryApiChain(targetUrl, kind = 'video') {
  const enc = encodeURIComponent(targetUrl);
  const endpoints =
    kind === 'audio'
      ? [
          `https://api.vreden.my.id/api/ytmp3?url=${enc}`,
          `https://api.zenzapis.xyz/downloader/ytmp3?url=${enc}`
        ]
      : [
          `https://api.vreden.my.id/api/ytmp4?url=${enc}`,
          `https://api.zenzapis.xyz/downloader/ytmp4?url=${enc}`,
          `https://api.vreden.my.id/api/tiktok?url=${enc}`,
          `https://api.vreden.my.id/api/igdl?url=${enc}`,
          `https://api.vreden.my.id/api/fbdl?url=${enc}`
        ];

  for (const ep of endpoints) {
    try {
      const r = await axios.get(ep, { timeout: TIMEOUT });
      const dlUrl = extractMediaUrl(r.data);
      if (!dlUrl) continue;
      const bin = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 60000 });
      const buf = Buffer.from(bin.data);
      if (buf.length > 10000) return buf;
    } catch {
      // Eseye pwochen API a
    }
  }
  return null;
}

async function downloadByUrl(url, kind = 'video') {
  const localBuf = await tryYtDlpBuffer(url, kind === 'audio');
  if (localBuf) return localBuf;

  const apiBuf = await tryApiChain(url, kind);
  if (apiBuf) return apiBuf;

  if (/^https?:\/\//i.test(url)) {
    try {
      const directRes = await axios.get(url, { responseType: 'arraybuffer', timeout: 60000 });
      const buf = Buffer.from(directRes.data);
      if (buf.length > 10000) return buf;
    } catch {
      return null;
    }
  }
  return null;
}

async function runFourStepDownload(sock, jid, m, query, kind = 'video', ext = 'mp4') {
  const isUrl = /^https?:\/\//i.test(query);

  // MESAJ 1 - RECHERCHE (AVAN RECHÈCH LA, AK REQUÊTE)
  await sock.sendMessage(
    jid,
    {
      text: formatBox([
        'Recherche en cours...',
        `Requête : ${query}`,
        'Veuillez patienter...'
      ])
    },
    { quoted: m }
  );

  let meta = null;
  if (!isUrl) {
    meta = await searchYouTubeVideo(query);
  } else {
    meta = { title: query, duration: '0:00', channel: 'Lien direct', thumbnail: null, url: query };
  }

  if (!meta) {
    await sock.sendMessage(jid, { text: replyCard('Vidéo introuvable') }, { quoted: m });
    return;
  }

  // MESAJ 2 - TROUVÉ (AVEC VRE INFOS YTS)
  await sock.sendMessage(
    jid,
    {
      text: formatBox([
        'Vidéo trouvée ✓',
        `Titre : ${meta.title}`,
        `Durée : ${meta.duration}`,
        `Chaîne : ${meta.channel}`
      ])
    },
    { quoted: m }
  );

  // MESAJ 3 - DOWNLOAD (SAN KAD, 1 NAN 4 STIL YO O AZA, EDIT 0 -> 100%, APRÈ SUPRIME)
  const chosenStyle = BAR_STYLES[Math.floor(Math.random() * BAR_STYLES.length)];
  const downloadMsg = await sock.sendMessage(jid, { text: buildBarText(chosenStyle, 0) });

  const downloadPromise = downloadByUrl(meta.url, kind);

  for (const pct of [25, 50, 75]) {
    await sleep(350);
    if (downloadMsg?.key) {
      await sock.sendMessage(jid, {
        text: buildBarText(chosenStyle, pct),
        edit: downloadMsg.key
      }).catch(() => {});
    }
  }

  const buffer = await downloadPromise;

  if (downloadMsg?.key) {
    await sock.sendMessage(jid, {
      text: buildBarText(chosenStyle, 100),
      edit: downloadMsg.key
    }).catch(() => {});
    await sleep(250);
    await sock.sendMessage(jid, { delete: downloadMsg.key }).catch(() => {});
  }

  if (!buffer) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Téléchargement impossible pour le moment, réessayez.') },
      { quoted: m }
    );
    return;
  }

  // MESAJ 4 - VRE VIDÉO / ODIYO / DOKIMAN
  const safeTitle = String(meta.title || query).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  const caption = formatBox([
    'Téléchargement réussi ✓',
    `Vidéo : ${meta.title}`
  ]);

  if (buffer.length > FIFTY_MB) {
    await sock.sendMessage(
      jid,
      {
        document: buffer,
        mimetype: kind === 'audio' ? 'audio/mpeg' : 'video/mp4',
        fileName: `${safeTitle}.${ext}`,
        caption
      },
      { quoted: m }
    );
    return;
  }

  if (kind === 'audio') {
    await sock.sendMessage(jid, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: m });
    await sock.sendMessage(jid, { text: caption }, { quoted: m });
  } else {
    await sock.sendMessage(jid, { video: buffer, mimetype: 'video/mp4', caption }, { quoted: m });
  }
}

const DL_COMMANDS = [
  'video', 'mp4', 'ytdl', 'shorts', 'tiktok', 'ttsans', 'instagram', 'reels', 'igtv', 'facebook',
  'fbwatch', 'twitter', 'xvideo', 'pinterest', 'pinimg', 'threads', 'snapchat', 'likee', 'kwai', 'vimeo',
  'dailymotion', 'reddit', 'streamable', 'rumble', 'bilibili', 'douyin', 'capcut', 'mediafire', 'gdrive', 'mega',
  'terabox', 'dropbox', 'onedrive', 'apk', 'apkcombo', 'apkpure', 'fdroid', 'torrent', 'pdfdl', 'zipdl', 'mp3'
];

async function cmdVideo(sock, jid, m, argsText) {
  const query = String(argsText || '').trim();
  if (!query) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Utilisez : .video [nom de la vidéo] / Exemple : .video Me at the zoo') },
      { quoted: m }
    );
    return;
  }
  await runFourStepDownload(sock, jid, m, query, 'video', 'mp4');
}

async function handleDlCommand(sock, jid, m, cmdName, argsText) {
  const query = String(argsText || '').trim();
  if (!query) {
    await sock.sendMessage(
      jid,
      { text: replyCard(`Utilisez : .${cmdName} [lien ou recherche]`) },
      { quoted: m }
    );
    return;
  }

  if (cmdName === 'mp3') {
    await runFourStepDownload(sock, jid, m, query, 'audio', 'mp3');
    return;
  }

  const ext =
    cmdName === 'pdfdl' ? 'pdf'
    : cmdName === 'zipdl' ? 'zip'
    : ['apk', 'apkcombo', 'apkpure', 'fdroid'].includes(cmdName) ? 'apk'
    : 'mp4';

  await runFourStepDownload(sock, jid, m, query, 'video', ext);
}

module.exports = { DL_COMMANDS, cmdVideo, handleDlCommand };

