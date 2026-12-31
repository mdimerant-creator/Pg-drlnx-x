const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");

function L(lang, ht, fr, en) {
  if (lang === "fr") return fr;
  if (lang === "en") return en;
  return ht;
}

function hashInt(seed, min = 0, max = 100) {
  const h = crypto.createHash("sha256").update(String(seed)).digest();
  const n = h.readUInt32BE(0);
  return min + (n % (max - min + 1));
}

function pick(arr, seed = null) {
  if (!Array.isArray(arr) || !arr.length) return "";
  if (seed === null || seed === undefined) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  return arr[hashInt(seed, 0, arr.length - 1)];
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatUptime(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${r}s`);
  return parts.join(" ");
}

function jidDigits(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}

function ensureGroupObj(store, from, section) {
  const g = store.getGroup(from);
  if (!g[section] || typeof g[section] !== "object") g[section] = {};
  return g[section];
}

function saveGroupObj(store) {
  store.saveGroups();
}

function ensureOwnerObj(store, section) {
  const s = store.getSettings();
  if (!s[section] || typeof s[section] !== "object") s[section] = {};
  return s[section];
}

function saveOwnerObj(store) {
  store.saveSettings();
}

function parseOnOff(text, currentVal) {
  const v = String(text || "").trim().toLowerCase();
  if (["on", "1", "true", "wi", "oui", "enable", "active", "aktive", "act"].includes(v)) return true;
  if (["off", "0", "false", "non", "no", "disable", "dezaktive", "desactiver"].includes(v)) return false;
  return !Boolean(currentVal);
}

function runBin(bin, args, timeoutMs = 45000) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let done = false;
    const finish = (code) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      resolve({ code, stdout, stderr });
    };
    let child;
    try {
      child = spawn(bin, args, { stdio: ["ignore", "pipe", "pipe"] });
    } catch (e) {
      return resolve({ code: -1, stdout: "", stderr: String(e?.message || e) });
    }
    const t = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch {}
      finish(-1);
    }, timeoutMs);
    child.stdout.on("data", (d) => { stdout += d.toString(); });
    child.stderr.on("data", (d) => { stderr += d.toString(); });
    child.on("error", (e) => { stderr += String(e?.message || e); finish(-1); });
    child.on("close", finish);
  });
}

function getTargetJid(ctx) {
  const mentioned = ctx.m?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  if (mentioned.length) return mentioned[0];
  const quotedParticipant = ctx.m?.message?.extendedTextMessage?.contextInfo?.participant;
  if (quotedParticipant) return quotedParticipant;
  const digits = String(ctx.text || "").replace(/\D/g, "");
  if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  return ctx.sender;
}

function makeTempPath(prefix, ext = ".bin") {
  return path.join(os.tmpdir(), `${prefix}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}${ext}`);
}

function rmSafe(p) {
  try { if (p && fs.existsSync(p)) fs.unlinkSync(p); } catch {}
}

function getGroupMeta(ctx) {
  if (!ctx.isGroup) return Promise.resolve(null);
  return ctx.sock.groupMetadata(ctx.from).catch(() => null);
}

function isSenderAdmin(meta, sender) {
  if (!meta || !Array.isArray(meta.participants)) return false;
  const sDig = jidDigits(sender);
  const p = meta.participants.find((x) => jidDigits(x.id) === sDig);
  return Boolean(p && (p.admin === "admin" || p.admin === "superadmin"));
}

function requireOwnerReply(ctx) {
  if (!ctx.isOwner(ctx.sender)) {
    ctx.reply(L(ctx.lang, "Kòmand sa a rezève pou owner la sèlman.", "Cette commande est réservée au propriétaire.", "This command is owner-only."));
    return false;
  }
  return true;
}

function requireGroupReply(ctx) {
  if (!ctx.isGroup) {
    ctx.reply(L(ctx.lang, "Kòmand sa a mache nan gwoup sèlman.", "Cette commande fonctionne uniquement dans un groupe.", "This command works in groups only."));
    return false;
  }
  return true;
}

module.exports = {
  L,
  hashInt,
  pick,
  formatBytes,
  formatUptime,
  jidDigits,
  ensureGroupObj,
  saveGroupObj,
  ensureOwnerObj,
  saveOwnerObj,
  parseOnOff,
  runBin,
  getTargetJid,
  makeTempPath,
  rmSafe,
  getGroupMeta,
  isSenderAdmin,
  requireOwnerReply,
  requireGroupReply,
};
