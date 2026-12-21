import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import pino from "pino";
import {
  makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
  Browsers,
  delay,
} from "@whiskeysockets/baileys";

const PORT = Number(process.env.PORT) || 3000;
const PAIRING_TTL_MS = 60_000;
const SESSIONS_ROOT = path.resolve(process.env.SESSIONS_DIR || path.join(process.cwd(), "sessions"));

// Strict allowlist of bots to prevent arbitrary folder creation / path traversal
const BOT_ALLOWLIST = new Map([
  ["DRLNX - X", "drlnx-x"],
  ["DRLNX-X", "drlnx-x"],
  ["drlnx-x", "drlnx-x"],
  ["AETHERION", "aetherion"],
  ["aetherion", "aetherion"],
  ["AURELION", "aurelion"],
  ["aurelion", "aurelion"],
]);

const BOT_DISPLAY_NAMES = {
  "drlnx-x": "DRLNX - X",
  aetherion: "AETHERION",
  aurelion: "AURELION",
};

const logger = pino({ level: process.env.LOG_LEVEL || "info" });
const app = express();

// Configure CORS so the GitHub Pages frontend can call this backend
app.use(
  cors({
    origin: process.env.ALLOWED_ORIGIN ? process.env.ALLOWED_ORIGIN.split(",").map((s) => s.trim()) : "*",
    methods: ["GET", "POST", "OPTIONS"],
  }),
);
app.use(express.json({ limit: "16kb" }));

// Active session registry keyed by `${botKey}:${cleanNumber}`
const sessions = new Map();

function ensureSessionsRoot() {
  if (!fs.existsSync(SESSIONS_ROOT)) {
    fs.mkdirSync(SESSIONS_ROOT, { recursive: true });
  }
}

function normalizeBot(rawBot) {
  if (typeof rawBot !== "string") return null;
  const trimmed = rawBot.trim();
  return BOT_ALLOWLIST.get(trimmed) || BOT_ALLOWLIST.get(trimmed.toUpperCase()) || null;
}

function sanitizePhoneNumber(rawNumber) {
  if (typeof rawNumber !== "string" && typeof rawNumber !== "number") return null;
  const digits = String(rawNumber).replace(/[\s+\-()]/g, "");
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
  if (new Set(digits).size === 1) return null;
  return digits;
}

function getSafeSessionDir(botKey, cleanNumber) {
  const target = path.resolve(SESSIONS_ROOT, botKey, cleanNumber);
  if (!target.startsWith(`${SESSIONS_ROOT}${path.sep}`)) {
    throw new Error("Invalid session directory path");
  }
  return target;
}

function formatPairingCode(rawCode) {
  const clean = String(rawCode || "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
  if (clean.length === 8) {
    return `${clean.slice(0, 4)}-${clean.slice(4)}`;
  }
  return clean;
}

function getOrCreateEntry(botKey, cleanNumber) {
  const key = `${botKey}:${cleanNumber}`;
  let entry = sessions.get(key);
  if (!entry) {
    entry = {
      key,
      botKey,
      number: cleanNumber,
      sessionDir: getSafeSessionDir(botKey, cleanNumber),
      sock: null,
      connected: false,
      registered: false,
      code: null,
      codeExpiresAt: 0,
      pairingInFlight: false,
      reconnectTimer: null,
    };
    sessions.set(key, entry);
  }
  return entry;
}

function hasSavedCreds(sessionDir) {
  const credsPath = path.join(sessionDir, "creds.json");
  if (!fs.existsSync(credsPath)) return false;
  try {
    const parsed = JSON.parse(fs.readFileSync(credsPath, "utf8"));
    return Boolean(parsed && parsed.registered === true);
  } catch {
    return false;
  }
}

function cleanupSocket(entry) {
  if (entry.reconnectTimer) {
    clearTimeout(entry.reconnectTimer);
    entry.reconnectTimer = null;
  }
  if (entry.sock) {
    try {
      entry.sock.ev.removeAllListeners();
      entry.sock.end(new Error("Session reset"));
    } catch {
      // Ignore close errors on dead sockets
    }
    entry.sock = null;
  }
}

function clearExpiredCode(entry) {
  if (entry.code && entry.codeExpiresAt > 0 && Date.now() >= entry.codeExpiresAt) {
    entry.code = null;
    entry.codeExpiresAt = 0;
  }
}

async function startSocket(entry) {
  cleanupSocket(entry);
  fs.mkdirSync(entry.sessionDir, { recursive: true });

  const { state, saveCreds } = await useMultiFileAuthState(entry.sessionDir);
  const { version } = await fetchLatestBaileysVersion();

  entry.registered = Boolean(state.creds?.registered);

  const sock = makeWASocket({
    version,
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    auth: state,
    browser: Browsers.ubuntu("Chrome"),
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  entry.sock = sock;

  sock.ev.on("creds.update", async () => {
    try {
      await saveCreds();
      entry.registered = Boolean(sock.authState?.creds?.registered);
    } catch (err) {
      logger.error({ err, session: entry.key }, "Failed saving WhatsApp credentials");
    }
  });

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === "open") {
      entry.connected = true;
      entry.registered = true;
      entry.code = null;
      entry.codeExpiresAt = 0;
      logger.info({ session: entry.key }, "WhatsApp session connected");
    }

    if (connection === "close") {
      entry.connected = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const isLoggedOut = statusCode === DisconnectReason.loggedOut;

      logger.info({ session: entry.key, statusCode, isLoggedOut }, "WhatsApp session closed");

      if (isLoggedOut) {
        entry.registered = false;
        entry.code = null;
        entry.codeExpiresAt = 0;
        cleanupSocket(entry);
        try {
          fs.rmSync(entry.sessionDir, { recursive: true, force: true });
        } catch (err) {
          logger.error({ err, session: entry.key }, "Failed removing logged-out session folder");
        }
        return;
      }

      // Only auto-reconnect sessions that are already registered (linked on phone)
      if (entry.registered || hasSavedCreds(entry.sessionDir)) {
        entry.reconnectTimer = setTimeout(() => {
          startSocket(entry).catch((err) => {
            logger.error({ err, session: entry.key }, "Reconnect attempt failed");
          });
        }, 4000);
      } else if (statusCode === DisconnectReason.restartRequired) {
        entry.reconnectTimer = setTimeout(() => {
          startSocket(entry).catch((err) => {
            logger.error({ err, session: entry.key }, "Restart after pairing failed");
          });
        }, 1500);
      }
    }
  });

  return sock;
}

async function restoreSavedSessions() {
  ensureSessionsRoot();
  const botDirs = fs.readdirSync(SESSIONS_ROOT, { withFileTypes: true }).filter((d) => d.isDirectory());

  for (const botDir of botDirs) {
    const botKey = normalizeBot(botDir.name);
    if (!botKey) continue;

    const botPath = path.join(SESSIONS_ROOT, botDir.name);
    const numDirs = fs.readdirSync(botPath, { withFileTypes: true }).filter((d) => d.isDirectory());

    for (const numDir of numDirs) {
      const cleanNumber = sanitizePhoneNumber(numDir.name);
      if (!cleanNumber) continue;

      const sessionDir = getSafeSessionDir(botKey, cleanNumber);
      if (hasSavedCreds(sessionDir)) {
        const entry = getOrCreateEntry(botKey, cleanNumber);
        logger.info({ session: entry.key }, "Restoring saved WhatsApp session");
        startSocket(entry).catch((err) => {
          logger.error({ err, session: entry.key }, "Failed restoring session");
        });
      }
    }
  }
}

// Health check endpoint for Render
app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "drlnx-pairing-backend" });
});

app.get("/", (_req, res) => {
  res.json({
    ok: true,
    service: "DRLNX Pairing Backend (Real Baileys)",
    endpoints: ["POST /api/pairing", "GET /api/status?bot=...&number=..."],
  });
});

// Real Baileys pairing code endpoint
app.post("/api/pairing", async (req, res) => {
  const botKey = normalizeBot(req.body?.bot);
  const cleanNumber = sanitizePhoneNumber(req.body?.number);

  if (!botKey) {
    return res.status(400).json({ error: "Bot sa a pa valab" });
  }
  if (!cleanNumber) {
    return res.status(400).json({ error: "Nimewo a pa valab" });
  }

  const entry = getOrCreateEntry(botKey, cleanNumber);
  clearExpiredCode(entry);

  if (entry.connected) {
    return res.json({
      connected: true,
      bot: BOT_DISPLAY_NAMES[botKey],
      number: cleanNumber,
    });
  }

  // If this session already has valid saved credentials, restore without asking for a new code
  if (hasSavedCreds(entry.sessionDir)) {
    if (!entry.sock) {
      startSocket(entry).catch((err) => {
        logger.error({ err, session: entry.key }, "Error restoring session from pairing request");
      });
    }
    return res.json({
      connected: entry.connected,
      registered: true,
      bot: BOT_DISPLAY_NAMES[botKey],
      number: cleanNumber,
      message: "Sesyon an deja sove, ap rekonekte...",
    });
  }

  if (entry.pairingInFlight) {
    return res.status(429).json({ error: "Gen yon demann kòd ki deja ap fèt, tann kèk segonn." });
  }

  entry.pairingInFlight = true;

  try {
    // Always open a fresh unregistered socket when requesting a new pairing code
    const sock = await startSocket(entry);

    // Wait briefly for the Baileys WebSocket handshake before calling requestPairingCode
    await delay(2200);

    if (sock.authState?.creds?.registered) {
      entry.registered = true;
      return res.json({
        connected: entry.connected,
        registered: true,
        bot: BOT_DISPLAY_NAMES[botKey],
        number: cleanNumber,
      });
    }

    const rawCode = await sock.requestPairingCode(cleanNumber);
    const formattedCode = formatPairingCode(rawCode);

    if (!formattedCode || formattedCode.replace("-", "").length !== 8) {
      throw new Error("Unexpected pairing code format from WhatsApp");
    }

    entry.code = formattedCode;
    entry.codeExpiresAt = Date.now() + PAIRING_TTL_MS;

    return res.json({
      code: formattedCode,
      expiresIn: Math.floor(PAIRING_TTL_MS / 1000),
      connected: false,
      bot: BOT_DISPLAY_NAMES[botKey],
      number: cleanNumber,
    });
  } catch (err) {
    logger.error({ err, session: entry.key }, "Baileys requestPairingCode failed");
    cleanupSocket(entry);
    return res.status(502).json({
      error: "Pa kapab jenere kòd WhatsApp la kounya. Verifye nimewo a epi eseye ankò.",
    });
  } finally {
    entry.pairingInFlight = false;
  }
});

// Live connection status endpoint
app.get("/api/status", (req, res) => {
  const botKey = normalizeBot(req.query?.bot);
  const cleanNumber = sanitizePhoneNumber(req.query?.number);

  if (!botKey) {
    return res.status(400).json({ error: "Bot sa a pa valab", connected: false });
  }
  if (!cleanNumber) {
    return res.status(400).json({ error: "Nimewo a pa valab", connected: false });
  }

  const entry = getOrCreateEntry(botKey, cleanNumber);
  clearExpiredCode(entry);

  const saved = hasSavedCreds(entry.sessionDir);
  if (saved && !entry.sock && !entry.connected) {
    startSocket(entry).catch((err) => {
      logger.error({ err, session: entry.key }, "Lazy session restore failed");
    });
  }

  return res.json({
    connected: Boolean(entry.connected),
    registered: Boolean(entry.registered || saved),
    expired: !entry.connected && !saved && !entry.code,
    bot: BOT_DISPLAY_NAMES[botKey],
    number: cleanNumber,
  });
});

app.listen(PORT, "0.0.0.0", () => {
  ensureSessionsRoot();
  logger.info({ port: PORT, sessionsRoot: SESSIONS_ROOT }, "DRLNX Baileys Pairing backend started");
  restoreSavedSessions().catch((err) => {
    logger.error({ err }, "Failed scanning saved sessions on startup");
  });
});

function shutdown() {
  for (const entry of sessions.values()) {
    cleanupSocket(entry);
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
