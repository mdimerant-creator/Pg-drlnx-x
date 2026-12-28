const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_GROUP = () => ({
  warns: {},
  warnLimit: 3,
  mutes: [],
  bans: [],
  badwords: [],
  mods: [],
  vips: [],
  rules: "",
  welcome: "",
  goodbye: "",
  announceText: "",
  prefix: "",
  lang: "",
  slowmode: 0,
  settings: {
    antilink: false,
    antilinkgc: false,
    antibadword: false,
    antispam: false,
    antiviewonce: false,
    antidelete: false,
    antimention: false,
    antiforward: false,
    antitag: false,
    antilongtext: false,
    antimedia: false,
    antisticker: false,
    antiaudio: false,
    antivideo: false,
    antiimage: false,
    antidoc: false,
    welcome: false,
    goodbye: false,
    promotenotice: false,
    demotenotice: false,
  },
});

const DEFAULT_SETTINGS = (config) => ({
  botName: config.botName || "DARKLORD",
  prefix: config.prefix || ".",
  mode: config.mode || "public",
  maintenance: false,
  sudo: [],
  bannedUsers: [],
  bannedChats: [],
  premium: [],
  autoread: false,
  autotyping: false,
  autorecord: false,
  alwaysonline: false,
  autoviewstatus: false,
  autoreactstatus: false,
});

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : fallback;
  } catch (err) {
    console.log("CMD ERROR:", err);
    return fallback;
  }
}

function writeJson(filePath, data) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
    return true;
  } catch (err) {
    console.log("CMD ERROR:", err);
    return false;
  }
}

function createStore(sessionDir, config) {
  const baseDir = sessionDir
    ? path.join(sessionDir, "darklord_data")
    : path.join(__dirname, "data");
  fs.mkdirSync(baseDir, { recursive: true });

  const langFile = path.join(baseDir, "lang.json");
  const anticallFile = path.join(baseDir, "anticall.json");
  const settingsFile = path.join(baseDir, "settings.json");
  const groupsFile = path.join(baseDir, "groups.json");

  let langData = readJson(langFile, { global: "ht", chats: {} });
  if (!langData.global) langData.global = "ht";
  if (!langData.chats || typeof langData.chats !== "object") langData.chats = {};

  let anticallData = readJson(anticallFile, { enabled: false, notify: true });
  let settingsData = { ...DEFAULT_SETTINGS(config), ...readJson(settingsFile, {}) };
  let groupsData = readJson(groupsFile, {});

  function normalizeLang(code) {
    const c = String(code || "").trim().toLowerCase();
    if (["fr", "fra", "french", "francais", "français"].includes(c)) return "fr";
    if (["en", "eng", "english", "anglais", "angle"].includes(c)) return "en";
    if (["ht", "kr", "kreyol", "kreyòl", "creole", "haitian", "ayisyen"].includes(c)) return "ht";
    return null;
  }

  function getLang(chatJid) {
    if (chatJid && langData.chats[chatJid]) return langData.chats[chatJid];
    return langData.global || "ht";
  }

  function setLang(code, chatJid, setGlobal = false) {
    const norm = normalizeLang(code);
    if (!norm) return null;
    if (setGlobal || !chatJid) {
      langData.global = norm;
    }
    if (chatJid) {
      langData.chats[chatJid] = norm;
    }
    writeJson(langFile, langData);
    return norm;
  }

  function isAnticallEnabled() {
    return Boolean(anticallData.enabled);
  }

  function setAnticall(enabled) {
    anticallData.enabled = Boolean(enabled);
    anticallData.updatedAt = Date.now();
    writeJson(anticallFile, anticallData);
    return anticallData.enabled;
  }

  function getSettings() {
    return settingsData;
  }

  function updateSettings(patch) {
    settingsData = { ...settingsData, ...patch };
    writeJson(settingsFile, settingsData);
    return settingsData;
  }

  function saveSettings() {
    return writeJson(settingsFile, settingsData);
  }

  function getGroup(jid) {
    if (!groupsData[jid]) {
      groupsData[jid] = DEFAULT_GROUP();
    } else {
      const def = DEFAULT_GROUP();
      groupsData[jid] = {
        ...def,
        ...groupsData[jid],
        settings: { ...def.settings, ...(groupsData[jid].settings || {}) },
        warns: groupsData[jid].warns || {},
        mutes: Array.isArray(groupsData[jid].mutes) ? groupsData[jid].mutes : [],
        bans: Array.isArray(groupsData[jid].bans) ? groupsData[jid].bans : [],
        badwords: Array.isArray(groupsData[jid].badwords) ? groupsData[jid].badwords : [],
        mods: Array.isArray(groupsData[jid].mods) ? groupsData[jid].mods : [],
        vips: Array.isArray(groupsData[jid].vips) ? groupsData[jid].vips : [],
      };
    }
    return groupsData[jid];
  }

  function saveGroups() {
    return writeJson(groupsFile, groupsData);
  }

  function resetGroup(jid) {
    groupsData[jid] = DEFAULT_GROUP();
    writeJson(groupsFile, groupsData);
    return groupsData[jid];
  }

  function resetAll() {
    langData = { global: "ht", chats: {} };
    anticallData = { enabled: false, notify: true };
    settingsData = DEFAULT_SETTINGS(config);
    groupsData = {};
    writeJson(langFile, langData);
    writeJson(anticallFile, anticallData);
    writeJson(settingsFile, settingsData);
    writeJson(groupsFile, groupsData);
  }

  function getBackupObject() {
    return {
      exportedAt: new Date().toISOString(),
      lang: langData,
      anticall: anticallData,
      settings: settingsData,
      groups: groupsData,
    };
  }

  return {
    baseDir,
    files: { langFile, anticallFile, settingsFile, groupsFile },
    normalizeLang,
    getLang,
    setLang,
    isAnticallEnabled,
    setAnticall,
    getSettings,
    updateSettings,
    saveSettings,
    getGroup,
    saveGroups,
    resetGroup,
    resetAll,
    getBackupObject,
  };
}

module.exports = { createStore };
