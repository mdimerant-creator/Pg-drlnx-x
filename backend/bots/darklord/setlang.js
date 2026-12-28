const { LANG_LABELS, t, getLang: readLangFile, setLang: writeLangFile } = require("./lang");

/**
 * Handles `.setlang ht|fr|en` — saves language strictly for THIS chat / group (`from`)
 * in `lang.json` ({ "<groupJid>": "fr" }) so ALL subsequent commands in this chat
 * switch language immediately with no reconnect required.
 */
async function handleSetLang({ sock, from, sender, m, args, reply, store, isOwner, isGroup, matchesParticipant, isParticipantAdmin }) {
  const langFile = store?.files?.langFile;
  const getChatLang = (jid) => (store ? store.getLang(jid) : readLangFile(jid, langFile));
  const setChatLang = (jid, code) => (store ? store.setLang(code, jid) : writeLangFile(jid, code, langFile));

  const currentLang = getChatLang(from);
  const requested = args[0];

  if (!requested) {
    return reply(`${t(currentLang, "langUsage")}\n${t(currentLang, "langCurrent", LANG_LABELS[currentLang] || currentLang)}`);
  }

  let canSet = !isGroup || isOwner(sender) || Boolean(m?.key?.fromMe);
  if (isGroup && !canSet) {
    try {
      const meta = await sock.groupMetadata(from);
      const sp = meta.participants.find((p) => matchesParticipant(p, sender));
      canSet = isParticipantAdmin(sp);
    } catch (err) {
      console.log("CMD ERROR:", err);
    }
  }

  if (!canSet) {
    return reply(t(currentLang, "adminOnly"));
  }

  const saved = setChatLang(from, requested);
  if (!saved) {
    return reply(t(currentLang, "langUsage"));
  }

  console.log("LANG:", from, saved);
  return reply(t(saved, "langChanged", LANG_LABELS[saved]));
}

module.exports = { handleSetLang };
