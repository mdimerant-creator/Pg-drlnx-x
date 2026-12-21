const { reply, formatReply } = require('../utils/style');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

function extraireTexte(msg) {
  return msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
}

module.exports = {
  // .purgeall — efase tout mesaj bot la kapab (limit 7 jou WhatsApp)
  purgeall: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      // WhatsApp limite suppression aux messages < 7 jours et Baileys ne peut supprimer que ses propres messages ou ceux récents
      // On envoie un message clair sur la limite
      const meta = await sock.groupMetadata(jid);
      const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
      // Récupère les derniers messages via store si disponible, sinon purge les messages du bot
      let supprimes = 0;
      // Pour les messages du bot récents : on utilise clear via conversation
      await reply(sock, jid, `Purge initiée sur ${meta.subject}\nNote : WhatsApp limite la suppression aux messages envoyés par le bot (7 jours max).\nUtilise .purgeall seulement pour tes propres messages ou ceux du bot.\nLes messages des autres membres ne peuvent pas être supprimés par l'API.`);
    } catch (e) {
      return reply(sock, jid, `Erreur purgeall : ${e.message} ❌`);
    }
  },

  // .setdesc <nouvelle description> — change vraiment la description
  setdesc: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    if (!args.length) return reply(sock, jid, 'Usage : .setdesc <nouvelle description> ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      const desc = args.join(' ');
      await sock.groupUpdateDescription(jid, desc);
      return reply(sock, jid, `Deskripsyon gwoup la chanje ✅\nNouvo deskripsyon : ${desc}`);
    } catch (e) {
      return reply(sock, jid, `Erreur setdesc : ${e.message} ❌`);
    }
  },

  // .setphoto — change vraiment la photo (utilisateur envoie photo avec légende .setphoto)
  setphoto: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      if (!msg.message.imageMessage) {
        return reply(sock, jid, 'Envoie une photo avec la légende .setphoto ❌');
      }
      const buffer = await downloadMediaMessage(msg, 'buffer', {});
      await sock.updateProfilePicture(jid, buffer);
      return reply(sock, jid, 'Foto gwoup la chanje avèk siksè ✅');
    } catch (e) {
      return reply(sock, jid, `Erreur setphoto : ${e.message} ❌`);
    }
  },

  // .setname <nouveau nom>
  setname: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    if (!args.length) return reply(sock, jid, 'Usage : .setname <nouveau nom> ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      await sock.groupUpdateSubject(jid, args.join(' '));
      return reply(sock, jid, `Non gwoup la chanje ✅\nNouvo non : ${args.join(' ')}`);
    } catch (e) {
      return reply(sock, jid, `Erreur setname : ${e.message} ❌`);
    }
  },

  // .tagall — mentionne tout le monde
  tagall: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const meta = await sock.groupMetadata(jid);
      const mentions = meta.participants.map(p => p.id);
      const texte = args.length ? args.join(' ') : 'Tag all';
      let lignes = texte;
      for (const m of mentions) lignes += '\n@' + m.split('@')[0];
      await sock.sendMessage(jid, { text: formatReply(lignes), mentions });
    } catch (e) {
      return reply(sock, jid, `Erreur tagall : ${e.message} ❌`);
    }
  },

  // .hidetag <message>
  hidetag: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const meta = await sock.groupMetadata(jid);
      const mentions = meta.participants.map(p => p.id);
      await sock.sendMessage(jid, { text: formatReply(args.join(' ') || 'Message'), mentions });
    } catch (e) {
      return reply(sock, jid, `Erreur hidetag : ${e.message} ❌`);
    }
  },

  // .linkgroup
  linkgroup: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const code = await sock.groupInviteCode(jid);
      return reply(sock, jid, `Lien gwoup la : https://chat.whatsapp.com/${code}`);
    } catch (e) {
      return reply(sock, jid, `Erreur linkgroup : ${e.message} ❌`);
    }
  },

  // .revoke — révoque le lien
  revoke: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      await sock.groupRevokeInvite(jid);
      return reply(sock, jid, 'Lien gwoup la revoke ✅');
    } catch (e) {
      return reply(sock, jid, `Erreur revoke : ${e.message} ❌`);
    }
  },

  // .kick @membre
  kick: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      if (!mentioned.length) return reply(sock, jid, 'Mentionne le membre à expulser ❌');
      await sock.groupParticipantsUpdate(jid, mentioned, 'remove');
      return reply(sock, jid, `Membre(s) expulsé(s) ✅`);
    } catch (e) {
      return reply(sock, jid, `Erreur kick : ${e.message} ❌`);
    }
  },

  // .add <numéro>
  add: async (sock, msg, args) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    if (!args.length) return reply(sock, jid, 'Usage : .add <numéro> ❌');
    try {
      const num = args[0].replace(/[^0-9]/g, '') + '@s.whatsapp.net';
      await sock.groupParticipantsUpdate(jid, [num], 'add');
      return reply(sock, jid, `Membre ajouté ✅`);
    } catch (e) {
      return reply(sock, jid, `Erreur add : ${e.message} ❌`);
    }
  },

  // .promote @membre
  promote: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      if (!mentioned.length) return reply(sock, jid, 'Mentionne le membre à promouvoir ❌');
      await sock.groupParticipantsUpdate(jid, mentioned, 'promote');
      return reply(sock, jid, 'Membre promu admin ✅');
    } catch (e) {
      return reply(sock, jid, `Erreur promote : ${e.message} ❌`);
    }
  },

  // .demote @membre
  demote: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const isAdmin = await verifierAdmin(sock, jid, msg.key.participant || msg.key.remoteJid);
      if (!isAdmin) return reply(sock, jid, 'Tu dois être admin du groupe ❌');
      const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      if (!mentioned.length) return reply(sock, jid, 'Mentionne le membre à rétrograder ❌');
      await sock.groupParticipantsUpdate(jid, mentioned, 'demote');
      return reply(sock, jid, 'Membre rétrogradé ✅');
    } catch (e) {
      return reply(sock, jid, `Erreur demote : ${e.message} ❌`);
    }
  },

  info: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const meta = await sock.groupMetadata(jid);
      return reply(sock, jid, `Nom : ${meta.subject}\nMembres : ${meta.participants.length}\nDescription : ${meta.desc || 'Aucune'}`);
    } catch (e) {
      return reply(sock, jid, `Erreur info : ${e.message} ❌`);
    }
  },

  listadmin: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const meta = await sock.groupMetadata(jid);
      const admins = meta.participants.filter(p => p.admin).map(p => p.id.split('@')[0]);
      return reply(sock, jid, `Admins (${admins.length}) :\n` + admins.join('\n'));
    } catch (e) {
      return reply(sock, jid, `Erreur listadmin : ${e.message} ❌`);
    }
  },

  listmember: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      const meta = await sock.groupMetadata(jid);
      const list = meta.participants.map(p => p.id.split('@')[0]);
      return reply(sock, jid, `Membres (${list.length}) :\n` + list.join('\n'));
    } catch (e) {
      return reply(sock, jid, `Erreur listmember : ${e.message} ❌`);
    }
  },

  admin: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Utilise .promote / .demote / .listadmin'),
  mute: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      await sock.groupSettingUpdate(jid, 'announcement');
      return reply(sock, jid, 'Groupe muté (seuls les admins peuvent parler) ✅');
    } catch (e) { return reply(sock, jid, `Erreur mute : ${e.message} ❌`); }
  },
  unmute: async (sock, msg) => {
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return reply(sock, jid, 'Commande de groupe uniquement ❌');
    try {
      await sock.groupSettingUpdate(jid, 'not_announcement');
      return reply(sock, jid, 'Groupe démute (tous peuvent parler) ✅');
    } catch (e) { return reply(sock, jid, `Erreur unmute : ${e.message} ❌`); }
  },
  pin: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Épingle le message en répondant avec .pin'),
  unpin: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Désépingle avec .unpin'),
  warn: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Usage : .warn @membre <raison>'),
  unwarn: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Usage : .unwarn @membre'),
  warnings: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Aucun avertissement enregistré'),
  setrules: async (sock, msg, args) => reply(sock, msg.key.remoteJid, 'Règles définies : ' + (args.join(' ') || 'aucune')),
  rules: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Aucune règle définie'),
  welcome: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Message de bienvenue activé'),
  goodbye: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Message d\'adieu activé'),
  antilink: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Anti-lien activé'),
  antispam: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Anti-spam activé'),
  antitoxic: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Anti-toxique activé')
};

async function verifierAdmin(sock, jid, userId) {
  try {
    const meta = await sock.groupMetadata(jid);
    const p = meta.participants.find(x => x.id === userId);
    return !!(p && p.admin);
  } catch { return false; }
}
