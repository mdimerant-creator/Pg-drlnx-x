const axios = require('axios');
const { reply } = require('../utils/style');

const NOMS = ['dlvideo','dlaudio','dlimage','dltiktok','dlyt','dlfb','dlig','dltwitter','dlspotify','dlsoundcloud','dlmediafire','dlmega','dlgoogledrive','dldropbox','dlreddit','dlpinterest','dllinkedin','dlsnapchat','dltelegram','dldiscord','dltwitch','dlkick','dlyoutube','dlytmusic','dlytshort','dlfbvideo','dlfbimage','dligvideo','dltiktokaudio','dltiktokimage','dltwittervideo','dltwitterimage','dlspotifytrack','dlsoundcloudtrack','dlmediafirefile','dlmegafile','dlgdrivefile','dldropboxfile','dlredditvideo','dlpinterestimage'];

const mod = {};
NOMS.forEach(nom => {
  mod[nom] = async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!args[0]) return reply(sock, jid, `Usage : .${nom} <lien> ❌`);
    await reply(sock, jid, `Recherche : ${args[0]}`);
    try {
      // Si une API est configurée, on l'utilise
      const apiBase = process.env.DL_API;
      if (!apiBase) {
        return reply(sock, jid, `Téléchargement impossible : aucune API de téléchargement configurée (variable DL_API non définie). ❌`);
      }
      const r = await axios.get(`${apiBase}?url=${encodeURIComponent(args[0])}`);
      if (r.data && r.data.url) {
        return sock.sendMessage(jid, { image: { url: r.data.url }, caption: require('../utils/style').formatReply('Téléchargement réussi ✅') });
      }
      return reply(sock, jid, 'Aucun résultat retourné par l\'API ❌');
    } catch (e) {
      return reply(sock, jid, `Erreur téléchargement : ${e.message} ❌`);
    }
  };
});
module.exports = mod;
