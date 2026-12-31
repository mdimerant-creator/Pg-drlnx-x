import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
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

const require = createRequire(import.meta.url);
const aetherionBot = require("./bots/aetherion/index.js");
const aurelionBot = require("./bots/aurelion/index.js");
const nexusBot = require("./bots/nexus/index.js");
const kryptixBot = require("./bots/kryptix/index.js");
const darlensv8Bot = require("./bots/darlensv8/index.js");
const darklordBot = require("./bots/darklord/index.js");

const { logEnvCheck } = require("./lib/aiFallback.js");
const PORT = Number(process.env.PORT) || 3000;
const PAIRING_TTL_MS = 60_000;
const PREMIUM_CODE = process.env.PREMIUM_CODE || "DARLENS-V8-2026";
console.log("[BACKEND BUILD] 2026-12-24-v3 — DARKLORD + DARLENS + NEXUS + AETHERION + AURELION + KRYPTIX");
logEnvCheck();
const SESSIONS_ROOT = path.resolve(process.env.SESSIONS_DIR || path.join(process.cwd(), "sessions"));

// Strict allowlist — 6 real bots: DARKLORD, AETHERION, AURELION, NEXUS, KRYPTIX, DARLENS-BOT-V8
const BOT_ALLOWLIST = new Map([
  ["DARKLORD", "darklord"],
  ["darklord", "darklord"],
  ["DARKLORD-V2", "darklord"],
  ["darklord-v2", "darklord"],
  ["AETHERION", "aetherion"],
  ["aetherion", "aetherion"],
  ["AURELION", "aurelion"],
  ["aurelion", "aurelion"],
  ["NEXUS", "nexus"],
  ["nexus", "nexus"],
  ["NEXUS-X-ULTIMATE", "nexus"],
  ["nexus-x-ultimate", "nexus"],
  ["KRYPTIX", "kryptix"],
  ["kryptix", "kryptix"],
  ["KRYPTIX-MD", "kryptix"],
  ["kryptix-md", "kryptix"],
  ["DARLENSV8", "darlensv8"],
  ["darlensv8", "darlensv8"],
  ["DARLENS-V8", "darlensv8"],
  ["darlens-v8", "darlensv8"],
  ["DARLENS-BOT-V8", "darlensv8"],
  ["darlens-bot-v8", "darlensv8"],
]);

const BOT_DISPLAY_NAMES = {
  darklord: "DARKLORD",
  aetherion: "AETHERION",
  aurelion: "AURELION",
  nexus: "NEXUS-X-ULTIMATE",
  kryptix: "KRYPTIX-MD",
  darlensv8: "DARLENS-BOT-V8",
};

// Map each selected bot strictly to its real Termux bot module
const BOT_RUNNERS = {
  darklord: darklordBot,
  aetherion: aetherionBot,
  aurelion: aurelionBot,
  nexus: nexusBot,
  kryptix: kryptixBot,
  darlensv8: darlensv8Bot,
};

function isValidPremiumCode(input) {
  if (typeof input !== "string") return false;
  const candidate = Buffer.from(input.trim(), "utf8");
  const expected = Buffer.from(String(PREMIUM_CODE).trim(), "utf8");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

const logger = pino({ level: process.env.LOG_LEVEL || "info" });
const app = express();

// Preload command counts once on boot for accurate startup logs
const aetherionLoadedCount = aetherionBot.chargerCommandes().size;
const kryptixLoadedCount = kryptixBot.CATALOG ? kryptixBot.CATALOG.size : 0;
const darlensv8LoadedCount = darlensv8Bot.COMMANDS_COUNT || 300;
const darklordLoadedCount = darklordBot.COMMANDS_COUNT || 311;

// Configure CORS so the GitHub Pages frontend can always call this backend
const defaultAllowedOrigins = ["https://mdimerant-creator.github.io"];
const envAllowedOrigins = process.env.ALLOWED_ORIGIN
  ? process.env.ALLOWED_ORIGIN.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  : [];
const allowedOriginSet = new Set([...defaultAllowedOrigins, ...envAllowedOrigins]);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || envAllowedOrigins.length === 0 || allowedOriginSet.has(origin.replace(/\/+$/, ""))) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "x-owner-code"],
  optionsSuccessStatus: 204,
};
app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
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
      commandsCount: 0,
      connectedAt: null,
      deviceName: "",
      welcomeSent: false,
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

const dejaBienvenueSession = new Set();
const inFlightWelcomes = new Set();

function cleanPhoneNumber(val) {
  return String(val || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}

function getWelcomeSessionKey(entry, sock) {
  const cleanNum = cleanPhoneNumber(sock?.user?.id || entry.number);
  return { cleanNum, sessionKey: cleanNum ? `${entry.botKey}:${cleanNum}` : "" };
}

function getWelcomeFlagPath(entry) {
  return path.join(entry.sessionDir, "welcome_sent.flag");
}

function hasWelcomeBeenSent(entry, sessionKey) {
  if (entry?.welcomeSent) return true;
  if (sessionKey && dejaBienvenueSession.has(sessionKey)) return true;
  try {
    return Boolean(entry?.sessionDir && fs.existsSync(getWelcomeFlagPath(entry)));
  } catch {
    return false;
  }
}

function markWelcomeSent(entry, sessionKey) {
  if (entry) entry.welcomeSent = true;
  if (sessionKey) dejaBienvenueSession.add(sessionKey);
  try {
    fs.mkdirSync(entry.sessionDir, { recursive: true });
    fs.writeFileSync(getWelcomeFlagPath(entry), String(Date.now()), "utf8");
  } catch (err) {
    logger.warn({ err, session: entry.key }, "Failed writing welcome_sent.flag");
  }
}

function clearWelcomeSession(entry, sock) {
  const { cleanNum, sessionKey } = getWelcomeSessionKey(entry, sock);
  if (entry) entry.welcomeSent = false;
  if (!sessionKey) return;
  const removed = dejaBienvenueSession.delete(sessionKey);
  inFlightWelcomes.delete(sessionKey);
  try {
    const flagPath = getWelcomeFlagPath(entry);
    if (fs.existsSync(flagPath)) fs.unlinkSync(flagPath);
  } catch {}
  if (removed) {
    console.log(`[WELCOME-PAIRING] Sesyon fèmen pou ${cleanNum} (${entry.botKey}) -> retire nan dejaBienvenueSession`);
  }
}

function getWelcomeMessage(botName) {
  const BOT_NAME = String(botName || "BOT").trim().toUpperCase();
  return [
    "▰▰▰▰▰▰▰▰▰▰▰▰",
    `      ✧ [ ${BOT_NAME} ] ✧`,
    "▰▰▰▰▰▰▰▰▰▰▰▰",
    ` ▹ 𝕭𝖔𝖓𝖏𝖔𝖚𝖗 👋 𝕭𝖎𝖊𝖓𝖛𝖊𝖓𝖚 𝖘𝖚𝖗 ${BOT_NAME}`,
    " ▹ 𝕺𝖜𝖓𝖊𝖗 : +50958070727",
    "   +18092508472",
    " ▹ 𝕿𝖆𝖕𝖊 .menu 𝖕𝖔𝖚𝖗 𝖛𝖔𝖎𝖗 𝖑𝖊𝖘 𝖈𝖔𝖒𝖒𝖆𝖓𝖉𝖊𝖘",
    "▱▱▱▱▱▱▱▱▱▱▱▱",
  ].join("\n");
}

const WELCOME_OWNER_NUMBERS = ["50958070727", "18092508472"];

async function maybeSendWelcomeOnce(sock, entry) {
  const { cleanNum, sessionKey } = getWelcomeSessionKey(entry, sock);
  if (!cleanNum) {
    console.log(`[WELCOME-PAIRING] Pa gen nimewo / sock.user.id disponib pou ${entry.key}`);
    return;
  }
  if (inFlightWelcomes.has(sessionKey) || hasWelcomeBeenSent(entry, sessionKey)) return;

  inFlightWelcomes.add(sessionKey);
  console.log(`[WELCOME-PAIRING] Koneksyon open pou ${cleanNum}`);

  const botDisplayName = BOT_DISPLAY_NAMES[entry.botKey] || entry.botKey.toUpperCase();
  const welcomeText = getWelcomeMessage(botDisplayName);
  console.log("\n" + welcomeText + "\n");
  const retryDelays = [5000, 15000, 30000];

  try {
    for (let attempt = 0; attempt < retryDelays.length; attempt++) {
      await delay(retryDelays[attempt]);
      if (!entry.connected || entry.sock !== sock) return;
      if (hasWelcomeBeenSent(entry, sessionKey)) return;

      for (const ownerNum of WELCOME_OWNER_NUMBERS) {
        const digits = String(ownerNum).replace(/\D/g, "");
        const targetJid = `${digits}@s.whatsapp.net`;
        console.log(`[WELCOME-PAIRING] Ap voye Bienvenue bay OWNER ${targetJid} (esè ${attempt + 1}/${retryDelays.length})`);

        try {
          await sock.sendMessage(targetJid, { text: welcomeText });
          markWelcomeSent(entry, sessionKey);
          console.log(`✅ Pal bienvenue voye bay +${digits}`);
          logger.info({ session: entry.key, bot: botDisplayName, to: targetJid }, "Sent pairing welcome to owner");
          return;
        } catch (err) {
          console.log(`[WELCOME-PAIRING] Bienvenue voye ECHWE pou +${digits}: ${err?.message || err}`);
          logger.warn({ err, session: entry.key, attempt: attempt + 1, to: targetJid }, "Pairing welcome attempt failed");
        }
      }
    }
  } finally {
    inFlightWelcomes.delete(sessionKey);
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

  // Attach the EXACT real Termux bot handler for the selected bot
  const botRunner = BOT_RUNNERS[entry.botKey];
  if (!botRunner || typeof botRunner.attachHandlers !== "function") {
    throw new Error(`No bot handler found for ${entry.botKey}`);
  }
  const attached = botRunner.attachHandlers(sock, {
    number: entry.number,
    sessionDir: entry.sessionDir,
  });
  entry.commandsCount = attached?.commandsCount || 0;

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
      entry.connectedAt = Date.now();
      entry.deviceName = String(sock.user?.name || sock.authState?.creds?.me?.name || "WhatsApp").slice(0, 60);
      logger.info(
        { session: entry.key, bot: entry.botKey, commands: entry.commandsCount },
        "Real WhatsApp bot session connected",
      );
      maybeSendWelcomeOnce(sock, entry).catch((err) => {
        logger.error({ err, session: entry.key }, "Welcome message dispatch error");
      });
    }

    if (connection === "close") {
      entry.connected = false;
      inFlightWelcomes.delete(getWelcomeSessionKey(entry, sock).sessionKey);
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const isLoggedOut = statusCode === DisconnectReason.loggedOut;

      logger.info({ session: entry.key, statusCode, isLoggedOut }, "WhatsApp session closed");

      if (isLoggedOut) {
        clearWelcomeSession(entry, sock);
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

      // Auto-reconnect registered sessions (linked on phone)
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
        logger.info({ session: entry.key }, "Restoring saved real bot session");
        startSocket(entry).catch((err) => {
          logger.error({ err, session: entry.key }, "Failed restoring session");
        });
      }
    }
  }
}

// Health check endpoint for Railway
app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "drlnx-pairing-backend",
    bots: {
      darklord: { loadedCommands: darklordLoadedCount, premium: true },
      aetherion: { loadedCommands: aetherionLoadedCount },
      aurelion: { loadedCommands: 100 },
      nexus: { loadedCommands: nexusBot.commands ? Math.max(nexusBot.commands.size, 6) : 6 },
      kryptix: { loadedCommands: kryptixLoadedCount },
      darlensv8: { loadedCommands: darlensv8LoadedCount, premiumLocked: true },
    },
  });
});

app.get("/", (_req, res) => {
  res.json({
    ok: true,
    service: "DRLNX Pairing Backend (DARKLORD, AETHERION, AURELION, NEXUS-X-ULTIMATE, KRYPTIX-MD, DARLENS-BOT-V8)",
    bots: ["darklord", "aetherion", "aurelion", "nexus", "kryptix", "darlensv8"],
    endpoints: [
      "POST /api/pairing",
      "POST /pairing",
      "POST /api/verify-premium",
      "GET /status",
      "GET /api/status?bot=...&number=...",
    ],
  });
});

// Verify website Premium V8 lock code (separate from bot VIP 👑 list in lib/premium.js)
app.post("/api/verify-premium", (req, res) => {
  const code = req.body?.premiumCode ?? req.body?.code ?? "";
  if (!isValidPremiumCode(code)) {
    return res.status(403).json({
      ok: false,
      error: "KÒD PREMIUM PA BON - Kontakte Darlens pou jwenn kòd la",
    });
  }
  return res.json({ ok: true, bot: "darlensv8" });
});

// Real Baileys pairing code endpoint — launches the selected real bot
async function handlePairingRequest(req, res) {
  const botKey = normalizeBot(req.body?.bot);
  const cleanNumber = sanitizePhoneNumber(req.body?.number);

  if (!botKey) {
    return res.status(400).json({ error: "Bot sa a pa valab" });
  }
  if (!cleanNumber) {
    return res.status(400).json({ error: "Nimewo a pa valab" });
  }

  // Shared Premium unlock gate for darlensv8 and darklord ONLY
  if ((botKey === "darlensv8" || botKey === "darklord") && !isValidPremiumCode(req.body?.premiumCode)) {
    return res.status(403).json({
      error: "Kòd pa kòrèk",
    });
  }

  const entry = getOrCreateEntry(botKey, cleanNumber);
  clearExpiredCode(entry);

  if (entry.connected) {
    return res.json({
      connected: true,
      bot: BOT_DISPLAY_NAMES[botKey],
      number: cleanNumber,
      commandsCount: entry.commandsCount,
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
      commandsCount: entry.commandsCount,
      message: "Sesyon an deja sove, ap rekonekte...",
    });
  }

  if (entry.pairingInFlight) {
    return res.status(429).json({ error: "Gen yon demann kòd ki deja ap fèt, tann kèk segonn." });
  }

  entry.pairingInFlight = true;

  try {
    // Open a dedicated Baileys socket wired to the real selected bot
    const sock = await startSocket(entry);

    // Wait briefly for the Baileys WebSocket handshake before requesting pairing code
    await delay(2500);

    if (sock.authState?.creds?.registered) {
      entry.registered = true;
      return res.json({
        connected: entry.connected,
        registered: true,
        bot: BOT_DISPLAY_NAMES[botKey],
        number: cleanNumber,
        commandsCount: entry.commandsCount,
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
      commandsCount: entry.commandsCount,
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
}

app.post("/api/pairing", handlePairingRequest);
app.post("/pairing", handlePairingRequest);

const HEARTBEAT_TIMEOUT_MS = 30000;
const activeClients = new Map();

function pruneStaleClients() {
  const now = Date.now();
  for (const [id, lastSeen] of activeClients.entries()) {
    if (now - lastSeen > HEARTBEAT_TIMEOUT_MS) activeClients.delete(id);
  }
}

function handleHeartbeat(req, res) {
  const clientId = String(req.body?.clientId || "").trim().slice(0, 64);
  if (clientId) activeClients.set(clientId, Date.now());
  pruneStaleClients();
  return res.json({ ok: true, activeUsers: activeClients.size });
}

app.post("/api/heartbeat", handleHeartbeat);
app.post("/heartbeat", handleHeartbeat);

// Real live connected + registered/reconnecting session counts per bot (never drops to 0 during sync)
app.get("/status", (_req, res) => {
  pruneStaleClients();
  const counts = {
    darklord: 0,
    aetherion: 0,
    aurelion: 0,
    nexus: 0,
    kryptix: 0,
    darlensv8: 0,
  };
  for (const entry of sessions.values()) {
    const isAlive = entry.connected || entry.registered || hasSavedCreds(entry.sessionDir);
    if (isAlive && Object.prototype.hasOwnProperty.call(counts, entry.botKey)) {
      counts[entry.botKey] += 1;
    }
  }
  return res.json({ ...counts, activeUsers: activeClients.size });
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
    commandsCount: entry.commandsCount,
    connectedAt: entry.connectedAt || null,
    deviceName: entry.deviceName || "",
  });
});

// Helper to cleanly disconnect a bot session and clear its session welcome lock
async function disconnectSessionEntry(entry) {
  clearWelcomeSession(entry, entry.sock);
  try {
    if (entry.sock && typeof entry.sock.logout === "function") {
      await Promise.race([entry.sock.logout(), delay(3000)]);
    }
  } catch {}
  cleanupSocket(entry);
  entry.connected = false;
  entry.registered = false;
  entry.code = null;
  entry.codeExpiresAt = 0;
  entry.connectedAt = null;
  entry.deviceName = "";
  try {
    fs.rmSync(entry.sessionDir, { recursive: true, force: true });
  } catch (err) {
    logger.error({ err, session: entry.key }, "Failed removing disconnected session folder");
  }
}

// Disconnect a user's own session from the bot info modal
app.post("/api/disconnect", async (req, res) => {
  const botKey = normalizeBot(req.body?.bot);
  const cleanNumber = sanitizePhoneNumber(req.body?.number);
  if (!botKey || !cleanNumber) {
    return res.status(400).json({ ok: false, error: "Bot oswa nimewo pa valab" });
  }
  const key = `${botKey}:${cleanNumber}`;
  const entry = sessions.get(key);
  if (!entry) {
    return res.status(404).json({ ok: false, error: "Sesyon pa jwenn" });
  }
  await disconnectSessionEntry(entry);
  return res.json({ ok: true, bot: BOT_DISPLAY_NAMES[botKey], number: cleanNumber });
});

// Authenticated Owner Panel: list all 5 bot statuses + active sessions & pairing codes
app.post("/api/owner/sessions", (req, res) => {
  const ownerCode = req.body?.ownerCode ?? req.body?.code ?? "";
  if (!isValidPremiumCode(ownerCode)) {
    return res.status(403).json({ ok: false, error: "Kòd pa bon" });
  }
  const botList = ["darklord", "aetherion", "aurelion", "nexus", "kryptix", "darlensv8"].map((botKey) => {
    const botSessions = [];
    for (const entry of sessions.values()) {
      if (entry.botKey !== botKey) continue;
      clearExpiredCode(entry);
      const saved = hasSavedCreds(entry.sessionDir);
      botSessions.push({
        number: entry.number,
        connected: Boolean(entry.connected),
        registered: Boolean(entry.registered || saved),
        code: entry.code || "",
        connectedAt: entry.connectedAt || null,
        deviceName: entry.deviceName || "",
        commandsCount: entry.commandsCount || 0,
      });
    }
    const onlineCount = botSessions.filter((s) => s.connected || s.registered).length;
    return {
      botKey,
      displayName: BOT_DISPLAY_NAMES[botKey],
      onlineCount,
      connected: onlineCount > 0,
      sessions: botSessions,
    };
  });
  return res.json({ ok: true, bots: botList });
});

// Authenticated Owner Panel: disconnect any bot session
app.post("/api/owner/disconnect", async (req, res) => {
  const ownerCode = req.body?.ownerCode ?? req.body?.code ?? "";
  if (!isValidPremiumCode(ownerCode)) {
    return res.status(403).json({ ok: false, error: "Kòd pa bon" });
  }
  const botKey = normalizeBot(req.body?.bot);
  const cleanNumber = sanitizePhoneNumber(req.body?.number);
  if (!botKey) {
    return res.status(400).json({ ok: false, error: "Bot sa a pa valab" });
  }
  let disconnected = 0;
  for (const entry of sessions.values()) {
    if (entry.botKey !== botKey) continue;
    if (cleanNumber && entry.number !== cleanNumber) continue;
    await disconnectSessionEntry(entry);
    disconnected += 1;
  }
  return res.json({ ok: true, bot: BOT_DISPLAY_NAMES[botKey], disconnected });
});

app.listen(PORT, "0.0.0.0", () => {
  ensureSessionsRoot();
  logger.info(
    {
      port: PORT,
      sessionsRoot: SESSIONS_ROOT,
      darklordCommands: darklordLoadedCount,
      aetherionCommands: aetherionLoadedCount,
      aurelionCommands: 100,
      nexusCommands: nexusBot.commands ? Math.max(nexusBot.commands.size, 6) : 6,
      kryptixCommands: kryptixLoadedCount,
      darlensv8Commands: darlensv8LoadedCount,
    },
    "DRLNX real Termux bots pairing backend started",
  );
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
