const axios = require('axios');
const { reply } = require('../utils/style');

const API_KEY = process.env.OPENAI_API_KEY || '';
const NOMS = ['ia','chatgpt','imagine','dalle','gpt','ask','question','repond','traduis','resume','explique','code','debug','corrige','ameliorer','generer','story','poeme','chanson','blague','citation','conseil','recette','itineraire','plan','strategie','analyse','compare','recommande','suggest'];

const mod = {};
NOMS.forEach(nom => {
  mod[nom] = async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args.length) return reply(sock, jid, `Usage : .${nom} <texte> ❌`);
    await reply(sock, jid, `Traitement IA pour .${nom}...`);
    if (!API_KEY) {
      return reply(sock, jid, 'Clé API OpenAI non configurée (OPENAI_API_KEY manquante). Exporte-la dans Termux. ❌');
    }
    try {
      const res = await axios.post('https://api.openai.com/v1/chat/completions', {
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: args.join(' ') }],
        max_tokens: 500
      }, { headers: { Authorization: `Bearer ${API_KEY}` } });
      return reply(sock, jid, res.data.choices[0].message.content);
    } catch (e) {
      return reply(sock, jid, `Erreur IA : ${e.message} ❌`);
    }
  };
});
module.exports = mod;
