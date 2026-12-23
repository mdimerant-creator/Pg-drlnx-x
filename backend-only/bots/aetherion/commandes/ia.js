'use strict';

const { reply } = require('../utils/style');
const { askAI } = require('../../../lib/aiFallback');

const NOMS = ['ia','chatgpt','imagine','dalle','gpt','ask','question','repond','traduis','resume','explique','code','debug','corrige','ameliorer','generer','story','poeme','chanson','blague','citation','conseil','recette','itineraire','plan','strategie','analyse','compare','recommande','suggest'];

const mod = {};
NOMS.forEach(nom => {
  mod[nom] = async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    const text = args.join(' ').trim();
    if (!text) return reply(sock, jid, `Usage : .${nom} <texte>`);
    const result = await askAI(
      `Command: .${nom}. Respond directly, clearly and concisely to: ${text}`,
      { botName: 'AETHERION' }
    );
    if (result.text) {
      return reply(sock, jid, result.text);
    }
    return reply(sock, jid, '⏳ Le service IA est indisponible pour le moment, réessayez plus tard.');
  };
});
module.exports = mod;
