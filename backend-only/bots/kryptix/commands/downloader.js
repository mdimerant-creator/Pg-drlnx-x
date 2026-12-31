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
const YTDLP_TIMEOUT = 120000;
const MIN_VIDEO_BYTES = 32 * 1024;
const MIN_AUDIO_BYTES = 4 * 1024;
const MAX_VIDEO_ATTEMPTS = 3;

function formatBox(lines) {
  return [
    '╔═══════════════════╗',
    '║ 〔 KRYPTIX-MD 〕',
    '╠═══════════════════╣',
    ...lines.map((l) => `║ ⌬ ${style(l)}`),
    '╚═══════════════════╝'
  ].join('\n');
}

function formatVideoSuccessCaption(title) {
  return [
    '┏ [ KRYPTIX-MD ] ┓',
    `┃ ⌬ ${style('Téléchargement réussi ✓')}`,
    `┃ ⌬ ${style(`Vidéo : ${title}`)}`,
    '┗━━━━━━━━━━━━━━━━━┛'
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

function runExecFile(cmd, args, timeout = YTDLP_TIMEOUT) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

function isHtmlOrJsonPayload(buf, contentType = '') {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/json') || ct.includes('text/plain')) {
    return true;
  }
  const head = buf.slice(0, 64).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<!doctype') || head.startsWith('<html') || head.startsWith('<xml') || head.startsWith('{') || head.startsWith('[')) {
    return true;
  }
  return false;
}

function isValidMp4Buffer(buf, contentType = '') {
  if (!Buffer.isBuffer(buf) || buf.length < MIN_VIDEO_BYTES) return false;
  if (isHtmlOrJsonPayload(buf, contentType)) return false;

  // Valid ISO BMFF (MP4 / M4V / MOV) starts with box size + 'ftyp' at bytes 4..8
  const isFtyp = buf.length >= 12 && buf.slice(4, 8).toString('ascii') === 'ftyp';
  if (!isFtyp) return false;

  // Ensure file actually contains moov or mdat boxes (rejects truncated/header-only files)
  const hasMdat = buf.indexOf(Buffer.from('mdat', 'ascii')) !== -1;
  const hasMoov = buf.indexOf(Buffer.from('moov', 'ascii')) !== -1;
  return hasMdat && hasMoov;
}

function isValidAudioBuffer(buf, contentType = '') {
  if (!Buffer.isBuffer(buf) || buf.length < MIN_AUDIO_BYTES) return false;
  if (isHtmlOrJsonPayload(buf, contentType)) return false;
  const isId3 = buf.slice(0, 3).toString('ascii') === 'ID3';
  const isMp3Frame = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
  const isM4a = buf.length >= 12 && buf.slice(4, 8).toString('ascii') === 'ftyp';
  const isOgg = buf.slice(0, 4).toString('ascii') === 'OggS';
  return isId3 || isMp3Frame || isM4a || isOgg || /^audio\//i.test(String(contentType || ''));
}

function isValidDocumentBuffer(buf, contentType = '') {
  if (!Buffer.isBuffer(buf) || buf.length < 1024) return false;
  return !isHtmlOrJsonPayload(buf, contentType);
}

function removeFileSafe(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {}
}

function cleanupTempPrefix(dir, prefix) {
  try {
    for (const f of fs.readdirSync(dir)) {
      if (f.startsWith(prefix)) removeFileSafe(path.join(dir, f));
    }
  } catch {}
}

function findCompletedTempFile(dir, prefix, expectedExt) {
  try {
    const files = fs.readdirSync(dir).filter((f) => {
      if (!f.startsWith(prefix)) return false;
      const lower = f.toLowerCase();
      if (lower.endsWith('.part') || lower.endsWith('.ytdl') || lower.endsWith('.temp')) return false;
      return expectedExt ? lower.endsWith(`.${expectedExt}`) : true;
    });
    for (const f of files) {
      const full = path.join(dir, f);
      const st = fs.statSync(full);
      if (st.isFile() && st.size > 0) return full;
    }
  } catch {}
  return null;
}

async function verifyVideoPlayableWithFfprobe(filePath) {
  try {
    const out = await runExecFile(
      'ffprobe',
      [
        '-v', 'error',
        '-select_streams', 'v:0',
        '-show_entries', 'stream=codec_name,width,height',
        '-show_entries', 'format=duration',
        '-of', 'json',
        filePath
      ],
      15000
    );
    const info = JSON.parse(String(out || '{}'));
    const hasVideo = Array.isArray(info.streams) && info.streams.length > 0;
    const duration = Number(info.format?.duration || 0);
    return hasVideo && Number.isFinite(duration) && duration > 0;
  } catch (err) {
    // If ffprobe is not installed in the environment, fall back to binary MP4 validation
    if (/ENOENT|not found/i.test(String(err?.message || ''))) return true;
    return false;
  }
}

async function transcodeToWhatsappMp4(inputPath, outPath, maxHeight = 480) {
  try {
    await runExecFile(
      'ffmpeg',
      [
        '-y',
        '-i', inputPath,
        '-vf', `scale=-2:'min(${maxHeight},ih)'`,
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-crf', '28',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '96k',
        '-movflags', '+faststart',
        outPath
      ],
      YTDLP_TIMEOUT
    );
    if (!fs.existsSync(outPath)) return null;
    const buf = fs.readFileSync(outPath);
    return isValidMp4Buffer(buf, 'video/mp4') ? buf : null;
  } catch {
    return null;
  }
}

async function ensurePlayableVideoBuffer(rawBuf, sourceExt = 'mp4', maxHeight = 480) {
  if (!Buffer.isBuffer(rawBuf) || rawBuf.length < MIN_VIDEO_BYTES) return null;
  if (isHtmlOrJsonPayload(rawBuf)) return null;

  const tmpDir = os.tmpdir();
  const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const inFile = path.join(tmpDir, `kryptix_val_${stamp}.${sourceExt}`);
  const outFile = path.join(tmpDir, `kryptix_fix_${stamp}.mp4`);

  try {
    // Fast path: already a valid MP4 buffer with ftyp + moov + mdat
    if (isValidMp4Buffer(rawBuf, 'video/mp4')) {
      fs.writeFileSync(inFile, rawBuf);
      const ok = await verifyVideoPlayableWithFfprobe(inFile);
      if (ok && rawBuf.length <= FIFTY_MB) return rawBuf;
      // If oversized or ffprobe reports issue, try re-encoding to compact WhatsApp MP4
      const fixed = await transcodeToWhatsappMp4(inFile, outFile, maxHeight);
      if (fixed) return fixed;
      return ok ? rawBuf : null;
    }

    // Non-MP4 container (e.g. MKV/WebM): transcode to WhatsApp-playable H.264/AAC MP4
    fs.writeFileSync(inFile, rawBuf);
    return await transcodeToWhatsappMp4(inFile, outFile, maxHeight);
  } finally {
    removeFileSafe(inFile);
    removeFileSafe(outFile);
  }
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

async function tryYtDlpVideo(url, formatSelector, extraArgs = [], maxHeight = 480) {
  const tmpDir = os.tmpdir();
  const prefix = `kryptix_vid_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const outTpl = path.join(tmpDir, `${prefix}.%(ext)s`);
  const args = [
    '-f', formatSelector,
    '--merge-output-format', 'mp4',
    '--no-playlist',
    '--no-part',
    '--no-warnings',
    ...extraArgs,
    '-o', outTpl,
    url
  ];

  try {
    await runExecFile('yt-dlp', args, YTDLP_TIMEOUT);
    const completed =
      findCompletedTempFile(tmpDir, prefix, 'mp4') ||
      findCompletedTempFile(tmpDir, prefix, '');
    if (!completed) return null;
    const rawBuf = fs.readFileSync(completed);
    const ext = path.extname(completed).replace(/^\./, '').toLowerCase() || 'mp4';
    return await ensurePlayableVideoBuffer(rawBuf, ext, maxHeight);
  } catch {
    return null;
  } finally {
    cleanupTempPrefix(tmpDir, prefix);
  }
}

async function tryYtDlpAudio(url) {
  const tmpDir = os.tmpdir();
  const prefix = `kryptix_aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const outTpl = path.join(tmpDir, `${prefix}.%(ext)s`);
  const args = [
    '-x',
    '--audio-format', 'mp3',
    '--audio-quality', '192K',
    '--no-playlist',
    '--no-part',
    '--no-warnings',
    '-o', outTpl,
    url
  ];

  try {
    await runExecFile('yt-dlp', args, YTDLP_TIMEOUT);
    const completed =
      findCompletedTempFile(tmpDir, prefix, 'mp3') ||
      findCompletedTempFile(tmpDir, prefix, '');
    if (!completed) return null;
    const buf = fs.readFileSync(completed);
    return isValidAudioBuffer(buf, 'audio/mpeg') ? buf : null;
  } catch {
    return null;
  } finally {
    cleanupTempPrefix(tmpDir, prefix);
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

async function tryCobaltVideo(targetUrl, quality = '360') {
  const endpoints = [
    'https://api.cobalt.tools/',
    'https://cobalt.api.timelessnesses.me/'
  ];
  for (const ep of endpoints) {
    try {
      const r = await axios.post(
        ep,
        { url: targetUrl, downloadMode: 'auto', videoQuality: quality },
        { timeout: TIMEOUT, headers: { Accept: 'application/json', 'Content-Type': 'application/json' } }
      );
      const dlUrl = r.data?.url;
      if (!dlUrl || !/^https?:\/\//i.test(dlUrl)) continue;
      const bin = await axios.get(dlUrl, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxRedirects: 5,
        validateStatus: (s) => s >= 200 && s < 300
      });
      const ct = String(bin.headers?.['content-type'] || '');
      const buf = Buffer.from(bin.data || []);
      if (isHtmlOrJsonPayload(buf, ct)) continue;
      const valid = await ensurePlayableVideoBuffer(buf, 'mp4', Number(quality) || 480);
      if (valid) return valid;
    } catch {}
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
      const bin = await axios.get(dlUrl, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxRedirects: 5,
        validateStatus: (s) => s >= 200 && s < 300
      });
      const ct = String(bin.headers?.['content-type'] || '');
      const buf = Buffer.from(bin.data || []);
      if (kind === 'audio') {
        if (isValidAudioBuffer(buf, ct)) return buf;
      } else if (kind === 'video') {
        if (isHtmlOrJsonPayload(buf, ct)) continue;
        const valid = await ensurePlayableVideoBuffer(buf, 'mp4', 480);
        if (valid) return valid;
      } else if (isValidDocumentBuffer(buf, ct)) {
        return buf;
      }
    } catch {}
  }
  return null;
}

function isDirectBinaryMediaUrl(url) {
  return /\.(mp4|mov|m4v|webm|mkv|mp3|m4a|pdf|zip|apk)(\?.*)?$/i.test(String(url || '').trim());
}

async function downloadValidatedVideo(url) {
  const attempts = [
    // Attempt 1: 480p / 360p H.264 MP4 via yt-dlp (fast & WhatsApp compatible)
    () => tryYtDlpVideo(
      url,
      'bestvideo[height<=480][ext=mp4][vcodec^=avc1]+bestaudio[ext=m4a]/best[height<=480][ext=mp4]/best[height<=480]',
      [],
      480
    ),
    // Attempt 2: 360p lighter fallback via yt-dlp alternate player client
    () => tryYtDlpVideo(
      url,
      'best[height<=360][ext=mp4]/worst[ext=mp4]/best[ext=mp4]/best',
      ['--extractor-args', 'youtube:player_client=android,ios,web'],
      360
    ),
    // Attempt 3: External API chain (Cobalt + Vreden + Zenz) with full MP4 validation
    async () => {
      const apiBuf = await tryApiChain(url, 'video');
      if (apiBuf) return apiBuf;
      return await tryCobaltVideo(url, '360');
    }
  ];

  // Never stop before trying all 3 attempts silently
  for (let i = 0; i < MAX_VIDEO_ATTEMPTS; i++) {
    const buf = await attempts[i]();
    if (buf && isValidMp4Buffer(buf, 'video/mp4')) {
      return buf;
    }
  }

  // Only allow direct HTTP download for actual direct video file URLs (never YouTube HTML pages!)
  if (isDirectBinaryMediaUrl(url)) {
    try {
      const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxRedirects: 5,
        validateStatus: (s) => s >= 200 && s < 300
      });
      const ct = String(res.headers?.['content-type'] || '');
      const buf = Buffer.from(res.data || []);
      if (!isHtmlOrJsonPayload(buf, ct)) {
        return await ensurePlayableVideoBuffer(buf, 'mp4', 480);
      }
    } catch {}
  }

  return null;
}

async function downloadByUrl(url, kind = 'video') {
  if (kind === 'video') {
    return downloadValidatedVideo(url);
  }

  if (kind === 'audio') {
    for (let i = 0; i < 2; i++) {
      const localBuf = await tryYtDlpAudio(url);
      if (localBuf) return localBuf;
      const apiBuf = await tryApiChain(url, 'audio');
      if (apiBuf) return apiBuf;
    }
    return null;
  }

  const apiBuf = await tryApiChain(url, kind);
  if (apiBuf) return apiBuf;

  if (isDirectBinaryMediaUrl(url)) {
    try {
      const directRes = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        maxRedirects: 5,
        validateStatus: (s) => s >= 200 && s < 300
      });
      const ct = String(directRes.headers?.['content-type'] || '');
      const buf = Buffer.from(directRes.data || []);
      if (isValidDocumentBuffer(buf, ct)) return buf;
    } catch {}
  }
  return null;
}

async function runSingleResultDownload(sock, jid, m, query, kind = 'video', ext = 'mp4') {
  const isUrl = /^https?:\/\//i.test(query);

  let meta = null;
  if (!isUrl) {
    try {
      meta = await searchYouTubeVideo(query);
    } catch {
      meta = null;
    }
  } else {
    meta = { title: query, duration: '0:00', channel: 'Lien direct', thumbnail: null, url: query };
  }

  if (!meta) {
    await sock.sendMessage(jid, { text: replyCard('Vidéo introuvable') }, { quoted: m });
    return;
  }

  // Wait for full download + validation (up to 3 silent attempts) BEFORE sending anything
  const buffer = await downloadByUrl(meta.url, kind);

  if (!buffer || buffer.length === 0 || (kind === 'video' && !isValidMp4Buffer(buffer, 'video/mp4'))) {
    await sock.sendMessage(
      jid,
      { text: replyCard('Impossible de télécharger la vidéo pour le moment.') },
      { quoted: m }
    );
    return;
  }

  // Exactly ONE final message on success — playable media with KRYPTIX-MD banner, never followed by an error
  const safeTitle = String(meta.title || query).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
  const caption = kind === 'video'
    ? formatVideoSuccessCaption(meta.title)
    : formatBox(['Téléchargement réussi ✓', `Titre : ${meta.title}`]);

  try {
    if (ext === 'pdf' || ext === 'zip' || ext === 'apk' || buffer.length > FIFTY_MB) {
      const mime =
        ext === 'pdf' ? 'application/pdf'
        : ext === 'zip' ? 'application/zip'
        : ext === 'apk' ? 'application/vnd.android.package-archive'
        : kind === 'audio' ? 'audio/mpeg'
        : 'video/mp4';
      await sock.sendMessage(
        jid,
        {
          document: buffer,
          mimetype: mime,
          fileName: `${safeTitle}.${ext}`,
          caption
        },
        { quoted: m }
      );
      return;
    }

    if (kind === 'audio') {
      await sock.sendMessage(jid, { audio: buffer, mimetype: 'audio/mpeg' }, { quoted: m });
      return;
    }

    await sock.sendMessage(jid, { video: buffer, mimetype: 'video/mp4', caption }, { quoted: m });
  } catch {
    // Only send error if nothing was delivered successfully
    await sock.sendMessage(
      jid,
      { text: replyCard('Impossible de télécharger la vidéo pour le moment.') },
      { quoted: m }
    ).catch(() => {});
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
  await runSingleResultDownload(sock, jid, m, query, 'video', 'mp4');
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
    await runSingleResultDownload(sock, jid, m, query, 'audio', 'mp3');
    return;
  }

  const ext =
    cmdName === 'pdfdl' ? 'pdf'
    : cmdName === 'zipdl' ? 'zip'
    : ['apk', 'apkcombo', 'apkpure', 'fdroid'].includes(cmdName) ? 'apk'
    : 'mp4';

  const kind = ['pdfdl', 'zipdl', 'apk', 'apkcombo', 'apkpure', 'fdroid'].includes(cmdName) ? 'document' : 'video';
  await runSingleResultDownload(sock, jid, m, query, kind, ext);
}

module.exports = {
  DL_COMMANDS,
  cmdVideo,
  handleDlCommand,
  isValidMp4Buffer,
  isValidAudioBuffer,
  downloadValidatedVideo
};
