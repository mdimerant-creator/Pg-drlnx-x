const { t, getLang: readLangFile } = require("./lang");

/**
 * Handles `.crush` — reads this group/chat's language right before replying
 * and returns the exact translated text (`fr` / `en` / `ht`).
 */
async function handleCrush({ from, reply, store }) {
  const lang = store ? store.getLang(from) : readLangFile(from);
  console.log("LANG:", from, lang);
  return reply(t(lang, "crush"));
}

module.exports = { handleCrush };
