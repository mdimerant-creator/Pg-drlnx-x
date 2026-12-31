'use strict';

const fs = require('fs');
const { exec } = require('child_process');
const util = require('util');
const execAsync = util.promisify(exec);
const axios = require('axios');
const sharp = require('sharp');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { register } = require('../lib/registry');
const {
  pick,
  cleanNum,
  getTargetJid,
  getQuotedMsg,
  reply,
  makeTempPath,
  cleanupFiles
} = require('../lib/i18n_cmd');

function reg(name, desc, run) {
  register({ name, category: 'MEDIA', desc, run });
}

async function getMedia(msg, wanted) {
  const q = getQuotedMsg(msg);
  const src = q || msg?.message || {};
  const candidates = wanted ? [wanted] : ['image', 'video', 'audio', 'sticker', 'document'];
  for (const kind of candidates) {
    const key = `${kind}Message`;
    const node = src[key] || msg?.message?.[key];
    if (node) {
      const stream = await downloadContentFromMessage(node, kind === 'document' ? 'document' : kind);
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      return { kind, node, buffer: Buffer.concat(chunks) };
    }
  }
  return null;
}

function needMedia(sock, jid, msg, cmd, kindLabel) {
  return reply(
    sock,
    jid,
    msg,
    cmd.toUpperCase(),
    pick(
      jid,
      `📎 Reponn yon ${kindLabel} epi ekri *.${cmd}*.`,
      `📎 Répondez à un(e) ${kindLabel} avec *.${cmd}*.`,
      `📎 Reply to a ${kindLabel} with *.${cmd}*.`
    )
  );
}

async function sendStickerFromBuffer(sock, jid, msg, buf) {
  const inFile = makeTempPath('img');
  const outFile = makeTempPath('webp');
  try {
    const png = await sharp(buf).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    fs.writeFileSync(inFile, png);
    await execAsync(`ffmpeg -y -i "${inFile}" -vcodec libwebp -lossless 0 -q:v 80 "${outFile}"`);
    await sock.sendMessage(jid, { sticker: fs.readFileSync(outFile) }, { quoted: msg });
  } catch {
    const webp = await sharp(buf).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 82 }).toBuffer();
    await sock.sendMessage(jid, { sticker: webp }, { quoted: msg });
  } finally {
    cleanupFiles(inFile, outFile);
  }
}

async function runImageEffect(sock, jid, msg, cmd, transformer, caption) {
  try {
    const m = await getMedia(msg, null);
    if (!m || (m.kind !== 'image' && m.kind !== 'sticker')) return needMedia(sock, jid, msg, cmd, 'foto / sticker');
    const out = await transformer(sharp(m.buffer), m.buffer);
    await sock.sendMessage(jid, { image: out, caption: caption || `✨ .${cmd}` }, { quoted: msg });
  } catch (e) {
    await reply(sock, jid, msg, cmd.toUpperCase(), `❌ ${e.message}`);
  }
}

async function runVideoFfmpeg(sock, jid, msg, cmd, argsBuilder, outExt = 'mp4', sendAs = 'video') {
  const inPath = makeTempPath('mp4');
  const outPath = makeTempPath(outExt);
  try {
    const m = await getMedia(msg, null);
    if (!m || (m.kind !== 'video' && m.kind !== 'audio')) return needMedia(sock, jid, msg, cmd, 'videyo / odyo');
    fs.writeFileSync(inPath, m.buffer);
    await execAsync(`ffmpeg -y -i "${inPath}" ${argsBuilder(outPath)} "${outPath}"`);
    const buf = fs.readFileSync(outPath);
    if (sendAs === 'audio') {
      await sock.sendMessage(jid, { audio: buf, mimetype: outExt === 'ogg' ? 'audio/ogg; codecs=opus' : 'audio/mpeg', ptt: outExt === 'ogg' }, { quoted: msg });
    } else if (sendAs === 'gif') {
      await sock.sendMessage(jid, { video: buf, gifPlayback: true, caption: `🎞️ .${cmd}` }, { quoted: msg });
    } else if (sendAs === 'sticker') {
      await sock.sendMessage(jid, { sticker: buf }, { quoted: msg });
    } else {
      await sock.sendMessage(jid, { video: buf, caption: `🎬 .${cmd}` }, { quoted: msg });
    }
  } catch (e) {
    await reply(sock, jid, msg, cmd.toUpperCase(), `❌ ${e.message.slice(0, 140)}`);
  } finally {
    cleanupFiles(inPath, outPath);
  }
}

// ─── Stickers ───
const stickerFn = async (sock, jid, msg) => {
  const m = await getMedia(msg, null);
  if (!m) return needMedia(sock, jid, msg, 'sticker', 'foto / videyo');
  if (m.kind === 'video') {
    return runVideoFfmpeg(sock, jid, msg, 'sticker', () => '-t 6 -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,fps=12" -vcodec libwebp -loop 0 -an -q:v 65', 'webp', 'sticker');
  }
  await sendStickerFromBuffer(sock, jid, msg, m.buffer);
};
['sticker', 'sticker2', 'sticker3', 'tosticker', 'towebp'].forEach((n) => reg(n, `Konvèti an sticker (${n})`, stickerFn));

reg('stickeremoji', 'Kreye yon sticker ak emoji', async (sock, jid, msg, args) => {
  const em = (args[0] || '😎').slice(0, 4);
  const svg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><text x="256" y="340" font-size="280" text-anchor="middle">${em}</text></svg>`;
  await sendStickerFromBuffer(sock, jid, msg, Buffer.from(svg));
});

reg('stickertext', 'Kreye yon sticker ak tèks', async (sock, jid, msg, args) => {
  const txt = (args.join(' ').trim() || 'NEXUS').slice(0, 40).replace(/[<>&"]/g, '');
  const svg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" rx="64" fill="#061426" stroke="#00E5FF" stroke-width="10"/>
    <text x="256" y="275" font-family="sans-serif" font-size="48" font-weight="bold" fill="#FFFFFF" text-anchor="middle">${txt}</text>
  </svg>`;
  await sendStickerFromBuffer(sock, jid, msg, Buffer.from(svg));
});

reg('stickerid', 'Afiche ID/info teknik yon sticker', async (sock, jid, msg) => {
  const m = await getMedia(msg, 'sticker');
  if (!m) return needMedia(sock, jid, msg, 'stickerid', 'sticker');
  await reply(sock, jid, msg, 'STICKERID', `📦 Size: ${m.buffer.length} bytes\n🎞️ Animated: ${m.node?.isAnimated ? 'YES' : 'NO'}`);
});

reg('stickerinfo', 'Afiche enfòmasyon detaye sticker la', async (sock, jid, msg) => {
  const m = await getMedia(msg, 'sticker');
  if (!m) return needMedia(sock, jid, msg, 'stickerinfo', 'sticker');
  await reply(sock, jid, msg, 'STICKERINFO', `📐 ${m.node?.width || 512}x${m.node?.height || 512}\n📦 ${(m.buffer.length / 1024).toFixed(1)} KB\n🎭 Mime: ${m.node?.mimetype || 'image/webp'}`);
});

reg('stickerlist', 'Lis kòmand sticker NEXUS yo', async (sock, jid, msg) => {
  await reply(sock, jid, msg, 'STICKERLIST', '🎨 .sticker .sticker2 .sticker3 .stickeremoji .stickertext .stickercr .stickerpack .toimg');
});

reg('stickerpack', 'Kreye yon pack sticker rapid (reponn medya)', stickerFn);

// ─── Conversions ───
const toImgFn = (fmt) => async (sock, jid, msg) => {
  const m = await getMedia(msg, null);
  if (!m) return needMedia(sock, jid, msg, `to${fmt}`, 'sticker / foto');
  try {
    const sh = sharp(m.buffer);
    const out = fmt === 'png' ? await sh.png().toBuffer() : await sh.jpeg({ quality: 92 }).toBuffer();
    await sock.sendMessage(jid, { image: out, caption: `🖼️ .to${fmt}` }, { quoted: msg });
  } catch (e) {
    await reply(sock, jid, msg, `TO${fmt.toUpperCase()}`, `❌ ${e.message}`);
  }
};
reg('toimg', 'Konvèti sticker an foto', toImgFn('png'));
reg('topng', 'Konvèti an PNG', toImgFn('png'));
reg('tojpg', 'Konvèti an JPG', toImgFn('jpg'));
reg('tojpeg', 'Konvèti an JPEG', toImgFn('jpeg'));

reg('toaudio', 'Ekstrè odyo MP3 depi videyo', (s, j, m) => runVideoFfmpeg(s, j, m, 'toaudio', () => '-vn -acodec libmp3lame -q:a 4', 'mp3', 'audio'));
reg('toaudio2', 'Ekstrè odyo MP3 (v2)', (s, j, m) => runVideoFfmpeg(s, j, m, 'toaudio2', () => '-vn -acodec libmp3lame -q:a 4', 'mp3', 'audio'));
reg('tomp3', 'Konvèti an MP3', (s, j, m) => runVideoFfmpeg(s, j, m, 'tomp3', () => '-vn -acodec libmp3lame -q:a 4', 'mp3', 'audio'));
reg('tovoice', 'Konvèti an nòt vwa PTT', (s, j, m) => runVideoFfmpeg(s, j, m, 'tovoice', () => '-vn -acodec libopus -b:a 64k', 'ogg', 'audio'));
reg('tovoice2', 'Konvèti an nòt vwa PTT (v2)', (s, j, m) => runVideoFfmpeg(s, j, m, 'tovoice2', () => '-vn -acodec libopus -b:a 64k', 'ogg', 'audio'));
reg('togif', 'Konvèti videyo an GIF', (s, j, m) => runVideoFfmpeg(s, j, m, 'togif', () => '-t 8 -an -vf "scale=480:-2,fps=15" -c:v libx264 -pix_fmt yuv420p', 'mp4', 'gif'));
reg('tomp4', 'Konvèti an MP4', (s, j, m) => runVideoFfmpeg(s, j, m, 'tomp4', () => '-c:v libx264 -pix_fmt yuv420p -movflags +faststart', 'mp4', 'video'));
reg('tovideo', 'Konvèti sticker/imaj/videyo an videyo', (s, j, m) => runVideoFfmpeg(s, j, m, 'tovideo', () => '-c:v libx264 -pix_fmt yuv420p', 'mp4', 'video'));

// ─── Video Edits ───
reg('mutevideo', 'Retire son nan yon videyo', (s, j, m) => runVideoFfmpeg(s, j, m, 'mutevideo', () => '-an -c:v copy', 'mp4', 'video'));
reg('unmute', 'Anplifye / restore son videyo a', (s, j, m) => runVideoFfmpeg(s, j, m, 'unmute', () => '-af "volume=1.4" -c:v copy', 'mp4', 'video'));
reg('trim', 'Koupe 10 premye segond videyo a', (s, j, m) => runVideoFfmpeg(s, j, m, 'trim', () => '-t 10 -c:v libx264 -c:a aac', 'mp4', 'video'));
reg('cut', 'Koupe 15 premye segond videyo/odyo a', (s, j, m) => runVideoFfmpeg(s, j, m, 'cut', () => '-t 15 -c:v libx264 -c:a aac', 'mp4', 'video'));
reg('slowmo', 'Ralanti videyo a (0.5x)', (s, j, m) => runVideoFfmpeg(s, j, m, 'slowmo', () => '-vf "setpts=2.0*PTS" -an -c:v libx264 -pix_fmt yuv420p', 'mp4', 'video'));
reg('timelapse', 'Akselere videyo a (2x)', (s, j, m) => runVideoFfmpeg(s, j, m, 'timelapse', () => '-vf "setpts=0.5*PTS" -an -c:v libx264 -pix_fmt yuv420p', 'mp4', 'video'));
reg('reversevideo', 'Retounen videyo a bak', (s, j, m) => runVideoFfmpeg(s, j, m, 'reversevideo', () => '-t 8 -vf reverse -an -c:v libx264 -pix_fmt yuv420p', 'mp4', 'video'));
reg('loop', 'Repete videyo a 2 fwa', (s, j, m) => runVideoFfmpeg(s, j, m, 'loop', () => '-stream_loop 1 -t 14 -c:v libx264 -an', 'mp4', 'video'));
reg('boomerang', 'Efè boomerang sou videyo (reponn videyo)', (s, j, m) => runVideoFfmpeg(s, j, m, 'boomerang', () => '-t 4 -filter_complex "[0:v]reverse[r];[0:v][r]concat=n=2:v=1:a=0" -an -c:v libx264 -pix_fmt yuv420p', 'mp4', 'gif'));
reg('addmusic', 'Ajoute yon ti normalize odyo / mizik', (s, j, m) => runVideoFfmpeg(s, j, m, 'addmusic', () => '-af "loudnorm" -c:v copy', 'mp4', 'video'));

// ─── Image Filters & Transformations (sharp) ───
const SHARP_EFFECTS = {
  blur: (sh) => sh.blur(8).jpeg().toBuffer(),
  gray: (sh) => sh.grayscale().jpeg().toBuffer(),
  invert: (sh) => sh.negate({ alpha: false }).jpeg().toBuffer(),
  flip: (sh) => sh.flip().jpeg().toBuffer(),
  mirror: (sh) => sh.flop().jpeg().toBuffer(),
  rotate: (sh) => sh.rotate(90).jpeg().toBuffer(),
  bright: (sh) => sh.modulate({ brightness: 1.35 }).jpeg().toBuffer(),
  dark: (sh) => sh.modulate({ brightness: 0.6 }).jpeg().toBuffer(),
  contrast: (sh) => sh.linear(1.35, -35).jpeg().toBuffer(),
  enhance: (sh) => sh.sharpen().modulate({ saturation: 1.2, brightness: 1.05 }).jpeg().toBuffer(),
  upscale: (sh) => sh.resize({ width: 1600, withoutEnlargement: false }).sharpen().jpeg({ quality: 92 }).toBuffer(),
  compress: (sh) => sh.jpeg({ quality: 38 }).toBuffer(),
  resize: (sh) => sh.resize(720, 720, { fit: 'inside' }).jpeg().toBuffer(),
  crop: (sh) => sh.resize(600, 600, { fit: 'cover' }).jpeg().toBuffer(),
  sepia: (sh) => sh.tint({ r: 196, g: 158, b: 108 }).jpeg().toBuffer(),
  vintage: (sh) => sh.modulate({ saturation: 0.72, brightness: 1.04 }).tint({ r: 210, g: 185, b: 145 }).jpeg().toBuffer(),
  vintage2: (sh) => sh.modulate({ saturation: 0.6, brightness: 0.96 }).tint({ r: 180, g: 150, b: 120 }).jpeg().toBuffer(),
  retro: (sh) => sh.modulate({ saturation: 1.4, hue: 20 }).jpeg().toBuffer(),
  fade: (sh) => sh.linear(0.85, 28).jpeg().toBuffer(),
  shadow: (sh) => sh.extend({ top: 18, bottom: 28, left: 18, right: 28, background: { r: 8, g: 12, b: 18, alpha: 1 } }).jpeg().toBuffer(),
  outline: (sh) => sh.convolve({ width: 3, height: 3, kernel: [-1, -1, -1, -1, 8, -1, -1, -1, -1] }).jpeg().toBuffer(),
  sketch: (sh) => sh.grayscale().convolve({ width: 3, height: 3, kernel: [-1, -1, -1, -1, 9, -1, -1, -1, -1] }).jpeg().toBuffer(),
  cartoon: (sh) => sh.median(5).modulate({ saturation: 1.55 }).sharpen().jpeg().toBuffer(),
  paint: (sh) => sh.median(7).modulate({ saturation: 1.3 }).jpeg().toBuffer(),
  neon: (sh) => sh.modulate({ saturation: 2.1, hue: 190, brightness: 1.1 }).jpeg().toBuffer(),
  glow: (sh) => sh.modulate({ brightness: 1.25, saturation: 1.35 }).sharpen().jpeg().toBuffer(),
  glitch: (sh) => sh.modulate({ hue: 120, saturation: 1.8 }).sharpen(2).jpeg().toBuffer(),
  pixel: async (sh) => {
    const small = await sh.resize(42, 42, { fit: 'inside' }).png().toBuffer();
    return sharp(small).resize(512, 512, { kernel: sharp.kernel.nearest }).jpeg().toBuffer();
  },
  circle: async (sh) => {
    const circleSvg = Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="250" fill="#fff"/></svg>');
    return sh.resize(512, 512, { fit: 'cover' }).composite([{ input: circleSvg, blend: 'dest-in' }]).png().toBuffer();
  },
  filter1: (sh) => sh.tint({ r: 120, g: 210, b: 255 }).jpeg().toBuffer(),
  filter2: (sh) => sh.tint({ r: 255, g: 165, b: 120 }).jpeg().toBuffer(),
  addfilter: (sh) => sh.modulate({ saturation: 1.45, brightness: 1.05 }).tint({ r: 140, g: 230, b: 255 }).jpeg().toBuffer(),
  fire: (sh) => sh.modulate({ saturation: 1.9, brightness: 1.1 }).tint({ r: 255, g: 110, b: 50 }).jpeg().toBuffer(),
  water: (sh) => sh.tint({ r: 70, g: 190, b: 255 }).modulate({ saturation: 1.25 }).jpeg().toBuffer(),
  snow: (sh) => sh.linear(0.95, 25).tint({ r: 225, g: 245, b: 255 }).jpeg().toBuffer(),
  rain: (sh) => sh.modulate({ brightness: 0.85, saturation: 0.7 }).tint({ r: 145, g: 185, b: 220 }).jpeg().toBuffer(),
  confetti: (sh) => sh.modulate({ saturation: 1.75, brightness: 1.12 }).jpeg().toBuffer(),
  sparkle: (sh) => sh.modulate({ brightness: 1.2, saturation: 1.3 }).sharpen().jpeg().toBuffer(),
  starfilter: (sh) => sh.modulate({ brightness: 1.15 }).tint({ r: 255, g: 235, b: 150 }).jpeg().toBuffer(),
  heartfilter: (sh) => sh.tint({ r: 255, g: 130, b: 185 }).jpeg().toBuffer(),
  threed: (sh) => sh.extend({ top: 10, bottom: 20, left: 10, right: 20, background: { r: 0, g: 229, b: 255, alpha: 1 } }).jpeg().toBuffer(),
  pan: (sh) => sh.resize(960, 540, { fit: 'cover' }).jpeg().toBuffer(),
  slide: (sh) => sh.resize(800, 600, { fit: 'cover' }).jpeg().toBuffer(),
  zoom: async (sh, buf) => {
    const meta = await sharp(buf).metadata();
    const w = Math.max(10, Math.floor((meta.width || 400) * 0.65));
    const h = Math.max(10, Math.floor((meta.height || 400) * 0.65));
    const l = Math.floor(((meta.width || w) - w) / 2);
    const t = Math.floor(((meta.height || h) - h) / 2);
    return sh.extract({ left: l, top: t, width: w, height: h }).resize(720, 720, { fit: 'inside' }).jpeg().toBuffer();
  },
  frame: (sh) => sh.extend({ top: 24, bottom: 24, left: 24, right: 24, background: { r: 0, g: 229, b: 255, alpha: 1 } }).jpeg().toBuffer(),
  addframe2: (sh) => sh.extend({ top: 28, bottom: 28, left: 28, right: 28, background: { r: 245, g: 197, b: 66, alpha: 1 } }).jpeg().toBuffer(),
  addlogo: async (sh) => {
    const logo = Buffer.from('<svg width="260" height="50"><rect width="260" height="50" rx="14" fill="rgba(5,12,24,0.8)"/><text x="130" y="33" font-family="sans-serif" font-size="22" font-weight="bold" fill="#00E5FF" text-anchor="middle">NEXUS X</text></svg>');
    return sh.resize(720, 720, { fit: 'inside' }).composite([{ input: logo, gravity: 'southeast' }]).jpeg().toBuffer();
  },
  watermark: async (sh) => {
    const wm = Buffer.from('<svg width="280" height="44"><text x="140" y="30" font-family="sans-serif" font-size="20" font-weight="bold" fill="rgba(255,255,255,0.65)" text-anchor="middle">POWERED BY NEXUS</text></svg>');
    return sh.resize(720, 720, { fit: 'inside' }).composite([{ input: wm, gravity: 'south' }]).jpeg().toBuffer();
  },
  collage: (sh) => sh.resize(640, 640, { fit: 'cover' }).extend({ top: 12, bottom: 12, left: 12, right: 12, background: '#050812' }).jpeg().toBuffer(),
  merge: (sh) => sh.resize(720, 720, { fit: 'contain', background: '#050812' }).jpeg().toBuffer(),
  remove: (sh) => sh.flatten({ background: '#050812' }).png().toBuffer()
};

for (const [cmd, fn] of Object.entries(SHARP_EFFECTS)) {
  reg(cmd, `Efè medya (${cmd})`, (sock, jid, msg) => runImageEffect(sock, jid, msg, cmd, fn, `✨ .${cmd}`));
}

// ─── Text Overlay / Caption / Meme2 ───
const textOverlayFn = (cmd) => async (sock, jid, msg, args) => {
  const txt = (args.join(' ').trim() || 'NEXUS X').slice(0, 50).replace(/[<>&"]/g, '');
  const svg = Buffer.from(`<svg width="720" height="110"><rect width="720" height="110" fill="rgba(0,0,0,0.62)"/><text x="360" y="68" font-family="sans-serif" font-size="38" font-weight="bold" fill="#FFFFFF" text-anchor="middle">${txt}</text></svg>`);
  return runImageEffect(sock, jid, msg, cmd, (sh) => sh.resize(720, 720, { fit: 'cover' }).composite([{ input: svg, gravity: cmd === 'meme2' ? 'north' : 'south' }]).jpeg().toBuffer(), `🖼️ ${txt}`);
};
reg('addtext', 'Ajoute tèks sou foto', textOverlayFn('addtext'));
reg('caption2', 'Ajoute lejand sou foto', textOverlayFn('caption2'));
reg('meme2', 'Kreye yon meme sou foto', textOverlayFn('meme2'));

// ─── Media Metadata & Utility Commands ───
const metaInfoFn = (cmd) => async (sock, jid, msg) => {
  const m = await getMedia(msg, null);
  if (!m) return needMedia(sock, jid, msg, cmd, 'medya (foto/videyo/odyo)');
  const kb = (m.buffer.length / 1024).toFixed(1);
  const body = [
    `📁 Type : ${m.kind}`,
    `📦 Size : ${kb} KB`,
    m.node?.mimetype ? `🏷️ Mime : ${m.node.mimetype}` : '',
    m.node?.seconds ? `⏱️ Duration : ${m.node.seconds}s` : '',
    m.node?.width ? `📐 Dimensions : ${m.node.width}x${m.node.height}` : ''
  ].filter(Boolean).join('\n');
  await reply(sock, jid, msg, cmd.toUpperCase(), body);
};
['imageinfo', 'videoinfo', 'audioinfo', 'mediaduration', 'mediasize', 'mediatype'].forEach((n) => reg(n, `Info medya (${n})`, metaInfoFn(n)));

const avatarMediaFn = (cmd) => async (sock, jid, msg, args) => {
  const target = getTargetJid(msg, args) || jid;
  try {
    const url = await sock.profilePictureUrl(target, 'image');
    await sock.sendMessage(jid, { image: { url }, caption: `🖼️ .${cmd} — ${cleanNum(target)}` }, { quoted: msg });
  } catch {
    await reply(sock, jid, msg, cmd.toUpperCase(), 'Pa gen foto profil disponib.');
  }
};
reg('avatar2', 'Afiche foto profil (v2)', avatarMediaFn('avatar2'));
reg('profile', 'Afiche foto profil itilizatè', avatarMediaFn('profile'));

const { frame: nexusFrame } = require('../lib/frame');
const { fetchRandomImageBuffer } = require('../../../lib/imageFetcher');

reg('wallpaper', 'Chèche epi voye yon wallpaper HD', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim() || 'cyberpunk dark blue';
  const got = await fetchRandomImageBuffer(q, { botKey: 'nexus', is4k: false });
  if (!got || !got.buffer) {
    return reply(sock, jid, msg, 'WALLPAPER', `❌ Pa ka telechaje wallpaper pou *${q}* kounya. Eseye ankò.`);
  }
  const details = [`🖼️ Wallpaper : ${q}`, got.source ? `Sous : ${got.source}` : '', got.resolution ? `Rez : ${got.resolution}` : ''].filter(Boolean).join('\n');
  await sock.sendMessage(jid, { image: got.buffer, caption: nexusFrame('WALLPAPER', details) }, { quoted: msg });
});

reg('wallpaper4k', 'Chèche epi voye yon wallpaper 4K', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim() || 'anime dark 4k';
  const got = await fetchRandomImageBuffer(q, { botKey: 'nexus', is4k: true });
  if (!got || !got.buffer) {
    return reply(sock, jid, msg, 'WALLPAPER 4K', `❌ Pa ka telechaje wallpaper 4K pou *${q}* kounya. Eseye ankò.`);
  }
  const details = [`🖼️ Wallpaper 4K : ${q}`, got.source ? `Sous : ${got.source}` : '', got.resolution ? `Rez : ${got.resolution}` : ''].filter(Boolean).join('\n');
  await sock.sendMessage(jid, { image: got.buffer, caption: nexusFrame('WALLPAPER 4K', details) }, { quoted: msg });
});

reg('sendimg', 'Chèche epi voye yon imaj', async (sock, jid, msg, args) => {
  const q = args.join(' ').trim() || 'galaxy';
  const got = await fetchRandomImageBuffer(q, { botKey: 'nexus', is4k: false });
  if (!got || !got.buffer) {
    return reply(sock, jid, msg, 'SENDIMG', `❌ Pa ka telechaje imaj pou *${q}* kounya. Eseye ankò.`);
  }
  const details = [`🖼️ ${q}`, got.source ? `Sous : ${got.source}` : ''].filter(Boolean).join('\n');
  await sock.sendMessage(jid, { image: got.buffer, caption: nexusFrame('SENDIMG', details) }, { quoted: msg });
});

reg('download', 'Telechaje medya depi yon lyen dirèk', async (sock, jid, msg, args) => {
  const url = args[0] || '';
  if (!/^https?:\/\//i.test(url)) return reply(sock, jid, msg, 'DOWNLOAD', 'Usage: .download <URL>');
  try {
    const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 18000 });
    const ct = String(res.headers?.['content-type'] || '');
    const buf = Buffer.from(res.data);
    if (ct.includes('image')) return sock.sendMessage(jid, { image: buf, caption: '📥 Download' }, { quoted: msg });
    if (ct.includes('video')) return sock.sendMessage(jid, { video: buf, caption: '📥 Download' }, { quoted: msg });
    if (ct.includes('audio')) return sock.sendMessage(jid, { audio: buf, mimetype: 'audio/mpeg' }, { quoted: msg });
    return sock.sendMessage(jid, { document: buf, mimetype: ct || 'application/octet-stream', fileName: 'nexus_file' }, { quoted: msg });
  } catch (e) {
    await reply(sock, jid, msg, 'DOWNLOAD', `❌ ${e.message}`);
  }
});
