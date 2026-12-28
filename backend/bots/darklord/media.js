const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

let sharpLib = null;
try {
  sharpLib = require("sharp");
} catch {
  sharpLib = null;
}

function runFfmpeg(args, timeoutMs = 90000) {
  return new Promise((resolve, reject) => {
    let stderr = "";
    let settled = false;
    const finish = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) reject(err);
      else resolve();
    };
    let child;
    try {
      child = spawn("ffmpeg", ["-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
    } catch (err) {
      return finish(err);
    }
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch {}
      finish(new Error("ffmpeg timeout"));
    }, timeoutMs);
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", (err) => finish(err));
    child.on("close", (code) => {
      if (code === 0) finish(null);
      else finish(new Error(`ffmpeg exited ${code}: ${stderr.slice(-240)}`));
    });
  });
}

function unwrapMessage(msg) {
  if (!msg) return null;
  if (msg.viewOnceMessage?.message) return msg.viewOnceMessage.message;
  if (msg.viewOnceMessageV2?.message) return msg.viewOnceMessageV2.message;
  if (msg.viewOnceMessageV2Extension?.message) return msg.viewOnceMessageV2Extension.message;
  if (msg.ephemeralMessage?.message) return msg.ephemeralMessage.message;
  if (msg.documentWithCaptionMessage?.message) return msg.documentWithCaptionMessage.message;
  return msg;
}

function getQuotedMessage(m) {
  const unwrapped = unwrapMessage(m?.message);
  const q = unwrapped?.extendedTextMessage?.contextInfo?.quotedMessage;
  return unwrapMessage(q);
}

function findMediaInMessage(m, allowedTypes = ["image", "video", "audio", "sticker", "document"]) {
  const sources = [getQuotedMessage(m), unwrapMessage(m?.message)].filter(Boolean);
  for (const src of sources) {
    if (allowedTypes.includes("image") && src.imageMessage) return { type: "image", content: src.imageMessage, source: src };
    if (allowedTypes.includes("video") && src.videoMessage) return { type: "video", content: src.videoMessage, source: src };
    if (allowedTypes.includes("audio") && src.audioMessage) return { type: "audio", content: src.audioMessage, source: src };
    if (allowedTypes.includes("sticker") && src.stickerMessage) return { type: "sticker", content: src.stickerMessage, source: src };
    if (allowedTypes.includes("document") && src.documentMessage) return { type: "document", content: src.documentMessage, source: src };
  }
  return null;
}

async function downloadMediaBuffer(media) {
  const stream = await downloadContentFromMessage(media.content, media.type);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function safeUnlink(p) {
  try {
    if (p && fs.existsSync(p)) fs.unlinkSync(p);
  } catch {}
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function requireSharp() {
  if (!sharpLib) throw new Error("sharp not installed");
  return sharpLib;
}

async function toProfileJpeg(buf) {
  const sharp = requireSharp();
  return sharp(buf)
    .resize(640, 640, { fit: "cover", position: "center" })
    .jpeg({ quality: 90 })
    .toBuffer();
}

async function imageToSticker(buf, isVideo = false) {
  if (!isVideo && sharpLib) {
    return sharpLib(buf)
      .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 80 })
      .toBuffer();
  }
  const stamp = `darklord_stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(os.tmpdir(), `${stamp}.${isVideo ? "mp4" : "bin"}`);
  const outPath = path.join(os.tmpdir(), `${stamp}.webp`);
  try {
    fs.writeFileSync(inPath, buf);
    const vf = "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,fps=15";
    const args = isVideo
      ? ["-i", inPath, "-t", "6", "-vf", vf, "-loop", "0", "-an", "-vsync", "0", "-c:v", "libwebp", "-q:v", "60", outPath]
      : ["-i", inPath, "-vf", vf, "-c:v", "libwebp", "-q:v", "80", outPath];
    await runFfmpeg(args, 60000);
    return fs.readFileSync(outPath);
  } finally {
    safeUnlink(inPath);
    safeUnlink(outPath);
  }
}

async function textToSticker(text) {
  const sharp = requireSharp();
  const clean = String(text || "DARKLORD").trim().slice(0, 120);
  const words = clean.split(/\s+/);
  const lines = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > 14 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  const limited = lines.slice(0, 6);
  const fontSize = limited.length > 4 ? 46 : limited.length > 2 ? 58 : 72;
  const startY = 256 - ((limited.length - 1) * (fontSize * 1.2)) / 2;
  const tspans = limited
    .map((line, i) => `<tspan x="256" y="${Math.round(startY + i * fontSize * 1.2)}">${escapeXml(line)}</tspan>`)
    .join("");
  const svg = `<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <rect width="512" height="512" rx="48" fill="#101018" />
    <rect x="14" y="14" width="484" height="484" rx="40" fill="none" stroke="#c82333" stroke-width="6" />
    <text font-family="DejaVu Sans, Arial, sans-serif" font-weight="bold" font-size="${fontSize}" fill="#ffffff" text-anchor="middle" dominant-baseline="middle">${tspans}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
}

async function stickerToPng(buf) {
  const sharp = requireSharp();
  return sharp(buf).png().toBuffer();
}

async function getImageInfo(buf) {
  const sharp = requireSharp();
  const meta = await sharp(buf).metadata();
  return {
    format: meta.format || "unknown",
    width: meta.width || 0,
    height: meta.height || 0,
    pages: meta.pages || 1,
    hasAlpha: Boolean(meta.hasAlpha),
    sizeKB: (buf.length / 1024).toFixed(1),
  };
}

async function applyImageEffect(buf, cmd, argText = "") {
  const sharp = requireSharp();
  const img = sharp(buf);
  switch (cmd) {
    case "blur": {
      const sigma = Math.max(1, Math.min(40, Number.parseFloat(argText) || 8));
      return img.blur(sigma).jpeg({ quality: 90 }).toBuffer();
    }
    case "grayscale":
      return img.grayscale().jpeg({ quality: 90 }).toBuffer();
    case "invert":
      return img.negate({ alpha: false }).jpeg({ quality: 90 }).toBuffer();
    case "sepia":
      return img
        .recomb([
          [0.393, 0.769, 0.189],
          [0.349, 0.686, 0.168],
          [0.272, 0.534, 0.131],
        ])
        .jpeg({ quality: 90 })
        .toBuffer();
    case "rotate": {
      const deg = Number.parseInt(argText, 10) || 90;
      return img.rotate(deg).jpeg({ quality: 90 }).toBuffer();
    }
    case "flip":
      return (String(argText).toLowerCase() === "v" ? img.flip() : img.flop())
        .jpeg({ quality: 90 })
        .toBuffer();
    case "circle": {
      const meta = await sharp(buf).metadata();
      const size = Math.min(meta.width || 512, meta.height || 512, 1024);
      const mask = Buffer.from(
        `<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
      );
      return sharp(buf)
        .resize(size, size, { fit: "cover" })
        .composite([{ input: mask, blend: "dest-in" }])
        .png()
        .toBuffer();
    }
    case "crop": {
      const meta = await sharp(buf).metadata();
      const size = Math.min(meta.width || 512, meta.height || 512);
      return img.resize(size, size, { fit: "cover", position: "center" }).jpeg({ quality: 90 }).toBuffer();
    }
    case "resize": {
      const match = String(argText).match(/(\d{2,4})\s*[x×, ]\s*(\d{2,4})/i);
      const w = match ? Math.max(32, Math.min(2048, Number(match[1]))) : 800;
      const h = match ? Math.max(32, Math.min(2048, Number(match[2]))) : 800;
      return img.resize(w, h, { fit: "inside" }).jpeg({ quality: 90 }).toBuffer();
    }
    case "compress":
      return img.jpeg({ quality: 40, mozjpeg: true }).toBuffer();
    case "enhance":
      return img.normalize().modulate({ saturation: 1.2, brightness: 1.05 }).sharpen().jpeg({ quality: 92 }).toBuffer();
    case "upscale": {
      const meta = await sharp(buf).metadata();
      const w = Math.min(2400, (meta.width || 512) * 2);
      const h = Math.min(2400, (meta.height || 512) * 2);
      return img.resize(w, h, { kernel: "lanczos3" }).sharpen().jpeg({ quality: 92 }).toBuffer();
    }
    default:
      throw new Error(`Unknown image effect: ${cmd}`);
  }
}

async function processAudioWithFfmpeg(buf, cmd, argText = "", inputExt = "bin") {
  const stamp = `darklord_aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(os.tmpdir(), `${stamp}.${inputExt}`);
  const outExt = cmd === "toptt" ? "ogg" : "mp3";
  const outPath = path.join(os.tmpdir(), `${stamp}_out.${outExt}`);
  try {
    fs.writeFileSync(inPath, buf);
    let args;
    switch (cmd) {
      case "toaudio":
      case "tomp3":
        args = ["-i", inPath, "-vn", "-acodec", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "toptt":
        args = ["-i", inPath, "-vn", "-c:a", "libopus", "-b:a", "48k", "-ac", "1", "-ar", "48000", outPath];
        break;
      case "bass":
        args = ["-i", inPath, "-vn", "-af", "equalizer=f=94:width_type=o:width=2:g=15", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "nightcore":
        args = ["-i", inPath, "-vn", "-af", "asetrate=44100*1.25,aresample=44100,atempo=1.06", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "slow":
        args = ["-i", inPath, "-vn", "-af", "atempo=0.75", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "fast":
        args = ["-i", inPath, "-vn", "-af", "atempo=1.45", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "reverse":
        args = ["-i", inPath, "-vn", "-af", "areverse", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "robot":
        args = ["-i", inPath, "-vn", "-af", "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "deep":
        args = ["-i", inPath, "-vn", "-af", "asetrate=44100*0.75,aresample=44100", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "chipmunk":
        args = ["-i", inPath, "-vn", "-af", "asetrate=44100*1.5,aresample=44100", "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      case "volume": {
        const gain = Math.max(0.2, Math.min(5, Number.parseFloat(argText) || 2));
        args = ["-i", inPath, "-vn", "-af", `volume=${gain}`, "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      }
      case "trim": {
        const parts = String(argText || "").trim().split(/\s+/);
        const start = parts[0] || "0";
        const dur = parts[1] || "15";
        if (!/^\d+(:\d{2}){0,2}$/.test(start) || !/^\d+(:\d{2}){0,2}$/.test(dur)) {
          throw new Error("Usage: .trim [start] [duration]");
        }
        args = ["-i", inPath, "-vn", "-ss", start, "-t", dur, "-c:a", "libmp3lame", "-b:a", "128k", outPath];
        break;
      }
      default:
        throw new Error(`Unknown audio cmd: ${cmd}`);
    }
    await runFfmpeg(args, 90000);
    return {
      buffer: fs.readFileSync(outPath),
      mimetype: cmd === "toptt" ? "audio/ogg; codecs=opus" : "audio/mpeg",
      ptt: cmd === "toptt",
    };
  } finally {
    safeUnlink(inPath);
    safeUnlink(outPath);
  }
}

async function processVideoWithFfmpeg(buf, cmd, argText = "") {
  const stamp = `darklord_vidfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(os.tmpdir(), `${stamp}.mp4`);
  const outPath = path.join(os.tmpdir(), `${stamp}_out.mp4`);
  try {
    fs.writeFileSync(inPath, buf);
    let args;
    switch (cmd) {
      case "togif":
        args = ["-i", inPath, "-t", "10", "-an", "-movflags", "faststart", "-pix_fmt", "yuv420p", "-vf", "scale=480:-2", outPath];
        break;
      case "mutevideo":
        args = ["-i", inPath, "-c:v", "copy", "-an", outPath];
        break;
      case "speedvideo": {
        const sp = Math.max(0.5, Math.min(3, Number.parseFloat(argText) || 2));
        const vFilter = `setpts=${(1 / sp).toFixed(3)}*PTS`;
        const aFilter = sp <= 2 ? `atempo=${sp.toFixed(2)}` : "atempo=2.0,atempo=1.5";
        args = ["-i", inPath, "-filter:v", vFilter, "-filter:a", aFilter, "-movflags", "faststart", outPath];
        break;
      }
      case "reversevideo":
        args = ["-i", inPath, "-t", "15", "-vf", "reverse", "-af", "areverse", "-movflags", "faststart", outPath];
        break;
      case "compressvideo":
        args = ["-i", inPath, "-vcodec", "libx264", "-crf", "30", "-preset", "veryfast", "-acodec", "aac", "-b:a", "96k", "-movflags", "faststart", outPath];
        break;
      default:
        throw new Error(`Unknown video cmd: ${cmd}`);
    }
    await runFfmpeg(args, 120000);
    return fs.readFileSync(outPath);
  } finally {
    safeUnlink(inPath);
    safeUnlink(outPath);
  }
}

module.exports = {
  unwrapMessage,
  getQuotedMessage,
  findMediaInMessage,
  downloadMediaBuffer,
  toProfileJpeg,
  imageToSticker,
  textToSticker,
  stickerToPng,
  getImageInfo,
  applyImageEffect,
  processAudioWithFfmpeg,
  processVideoWithFfmpeg,
};
