'use strict';

const OWNER_NUMBER = '18092508472';

const groupState = {
  warns: new Map(),
  flags: new Map(),
  messages: new Map()
};

function normalizePhone(raw) {
  return String(raw || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function toJid(phone) {
  const digits = normalizePhone(phone);
  if (!digits || digits.length < 7) return null;
  return `${digits}@s.whatsapp.net`;
}

function extractContextInfo(m) {
  const msg = m?.message || {};
  return (
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.videoMessage?.contextInfo ||
    msg.audioMessage?.contextInfo ||
    msg.documentMessage?.contextInfo ||
    msg.ephemeralMessage?.message?.extendedTextMessage?.contextInfo ||
    {}
  );
}

function resolveTargetJid(m, argsText) {
  const ctx = extractContextInfo(m);
  if (Array.isArray(ctx.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0];
  }
  if (ctx.participant) {
    return ctx.participant;
  }
  const match = String(argsText || '').match(/\+?\d[\d\s-]{6,}/);
  if (match) {
    return toJid(match[0]);
  }
  return null;
}

function isAdminParticipant(participants, jidOrPhone) {
  const targetPhone = normalizePhone(jidOrPhone);
  if (!targetPhone) return false;
  return (participants || []).some((p) => {
    const pPhone = normalizePhone(p.id);
    return pPhone === targetPhone && (p.admin === 'admin' || p.admin === 'superadmin');
  });
}

async function getGroupAccess(sock, jid, m, isOwner) {
  const meta = await sock.groupMetadata(jid);
  const participants = meta?.participants || [];
  const senderJid = m.key?.participant || '';
  const senderPhone = normalizePhone(senderJid);
  const isUserAdmin = isOwner || senderPhone === OWNER_NUMBER || isAdminParticipant(participants, senderJid);

  const botId = sock.user?.id || '';
  const botLid = sock.user?.lid || '';
  const isBotAdmin =
    isAdminParticipant(participants, botId) ||
    (botLid && isAdminParticipant(participants, botLid));

  return { meta, participants, isUserAdmin, isBotAdmin, ctx: extractContextInfo(m) };
}

async function handleGroupCommand({ name, argsText, jid, sock, m, isOwner }) {
  if (!jid || !jid.endsWith('@g.us')) {
    return 'Cette commande fonctionne uniquement dans un groupe.';
  }

  try {
    const { meta, participants, isUserAdmin, isBotAdmin, ctx } = await getGroupAccess(sock, jid, m, isOwner);
    const arg = String(argsText || '').trim();

    if (name === 'admins') {
      const admins = participants
        .filter((p) => p.admin === 'admin' || p.admin === 'superadmin')
        .map((p) => `@${normalizePhone(p.id)}`);
      if (!admins.length) return 'Aucun administrateur trouvé.';
      await sock.sendMessage(
        jid,
        { text: `Administrateurs :\n${admins.join('\n')}`, mentions: participants.filter((p) => p.admin).map((p) => p.id) },
        { quoted: m }
      );
      return `Liste des admins envoyée (${admins.length}).`;
    }

    if (name === 'fondateur') {
      const ownerJid = meta?.owner || participants.find((p) => p.admin === 'superadmin')?.id;
      if (!ownerJid) return 'Fondateur introuvable.';
      await sock.sendMessage(jid, { text: `Fondateur : @${normalizePhone(ownerJid)}`, mentions: [ownerJid] }, { quoted: m });
      return `Fondateur : ${normalizePhone(ownerJid)}`;
    }

    if (name === 'regles') {
      const rules = groupState.messages.get(`${jid}:rules`) || meta?.desc || 'Aucune règle définie.';
      return `Règles du groupe :\n${rules}`;
    }

    if (name === 'tagall' || name === 'hidetag') {
      const mentions = participants.map((p) => p.id);
      const text = arg || `Appel général (${mentions.length} membres)`;
      await sock.sendMessage(jid, { text, mentions }, { quoted: m });
      return `Mention envoyée à ${mentions.length} membres.`;
    }

    // Toutes les autres commandes de groupe nécessitent que l'utilisateur soit admin/owner
    if (!isUserAdmin) {
      return 'Cette commande est réservée aux admins.';
    }

    if (name === 'kick') {
      const target = resolveTargetJid(m, arg);
      if (!target) {
        return 'Utilisez : .kick @membre ou répondez à son message';
      }
      if (normalizePhone(target) === OWNER_NUMBER) {
        return 'Impossible d\'exclure le Propriétaire : Darlens.';
      }
      if (!isBotAdmin) {
        return 'Je dois être admin pour exclure un membre.';
      }
      await sock.groupParticipantsUpdate(jid, [target], 'remove');
      return 'Membre exclu avec succès.';
    }

    if (name === 'ajouter') {
      const target = resolveTargetJid(m, arg);
      if (!target) {
        return 'Utilisez : .ajouter 18092508472';
      }
      if (!isBotAdmin) {
        return 'Je dois être admin pour ajouter un membre.';
      }
      await sock.groupParticipantsUpdate(jid, [target], 'add');
      return `Membre ajouté : ${normalizePhone(target)}`;
    }

    if (name === 'promouvoir') {
      const target = resolveTargetJid(m, arg);
      if (!target) {
        return 'Utilisez : .promouvoir @membre ou répondez à son message';
      }
      if (!isBotAdmin) {
        return 'Je dois être admin pour promouvoir un membre.';
      }
      await sock.groupParticipantsUpdate(jid, [target], 'promote');
      return `Membre promu admin : ${normalizePhone(target)}`;
    }

    if (name === 'retrograder') {
      const target = resolveTargetJid(m, arg);
      if (!target) {
        return 'Utilisez : .retrograder @membre ou répondez à son message';
      }
      if (normalizePhone(target) === OWNER_NUMBER) {
        return 'Impossible de rétrograder le Propriétaire : Darlens.';
      }
      if (!isBotAdmin) {
        return 'Je dois être admin pour rétrograder un membre.';
      }
      await sock.groupParticipantsUpdate(jid, [target], 'demote');
      return `Membre rétrogradé : ${normalizePhone(target)}`;
    }

    if (name === 'fermer' || name === 'muet' || name === 'lockmedia') {
      if (!isBotAdmin) return 'Je dois être admin pour modifier les paramètres du groupe.';
      await sock.groupSettingUpdate(jid, 'announcement');
      return 'Groupe fermé : seuls les admins peuvent envoyer des messages.';
    }

    if (name === 'ouvrir' || name === 'demuet' || name === 'unlockmedia') {
      if (!isBotAdmin) return 'Je dois être admin pour modifier les paramètres du groupe.';
      await sock.groupSettingUpdate(jid, 'not_announcement');
      return 'Groupe ouvert : tous les membres peuvent envoyer des messages.';
    }

    if (name === 'nomgroupe') {
      if (!arg) return 'Utilisez : .nomgroupe [nouveau nom]';
      if (!isBotAdmin) return 'Je dois être admin pour changer le nom du groupe.';
      await sock.groupUpdateSubject(jid, arg);
      return `Nom du groupe modifié : ${arg}`;
    }

    if (name === 'descgroupe') {
      if (!arg) return 'Utilisez : .descgroupe [nouvelle description]';
      if (!isBotAdmin) return 'Je dois être admin pour changer la description.';
      await sock.groupUpdateDescription(jid, arg);
      return 'Description du groupe mise à jour.';
    }

    if (name === 'lien') {
      if (!isBotAdmin) return 'Je dois être admin pour récupérer le lien d\'invitation.';
      const code = await sock.groupInviteCode(jid);
      return `Lien du groupe : https://chat.whatsapp.com/${code}`;
    }

    if (name === 'revoquer') {
      if (!isBotAdmin) return 'Je dois être admin pour révoquer le lien.';
      const code = await sock.groupRevokeInvite(jid);
      return `Nouveau lien : https://chat.whatsapp.com/${code}`;
    }

    if (name === 'sondage') {
      if (!arg) return 'Utilisez : .sondage Question | Option1 | Option2';
      const parts = arg.split('|').map((s) => s.trim()).filter(Boolean);
      const question = parts[0] || 'Sondage';
      const options = parts.length > 1 ? parts.slice(1) : ['Oui', 'Non'];
      await sock.sendMessage(jid, {
        poll: {
          name: question,
          values: options,
          selectableCount: 1
        }
      }, { quoted: m });
      return `Sondage publié : ${question}`;
    }

    if (name === 'nettoyer') {
      if (!isBotAdmin) return 'Je dois être admin pour supprimer un message.';
      if (!ctx.stanzaId) return 'Répondez au message à supprimer avec .nettoyer';
      await sock.sendMessage(jid, {
        delete: {
          remoteJid: jid,
          fromMe: false,
          id: ctx.stanzaId,
          participant: ctx.participant
        }
      });
      return 'Message supprimé.';
    }

    if (name === 'avertir') {
      const target = resolveTargetJid(m, arg);
      if (!target) return 'Utilisez : .avertir @membre ou répondez à son message';
      const key = `${jid}:${normalizePhone(target)}`;
      const count = (groupState.warns.get(key) || 0) + 1;
      groupState.warns.set(key, count);
      return `Avertissement ${count}/3 pour ${normalizePhone(target)}.`;
    }

    if (name === 'retirerwarn') {
      const target = resolveTargetJid(m, arg);
      if (!target) return 'Utilisez : .retirerwarn @membre ou répondez à son message';
      const key = `${jid}:${normalizePhone(target)}`;
      groupState.warns.set(key, 0);
      return `Avertissements réinitialisés pour ${normalizePhone(target)}.`;
    }

    if (['antilien', 'bienvenue', 'aurevoir', 'antispam', 'antibadword'].includes(name)) {
      const key = `${jid}:${name}`;
      const enabled = !groupState.flags.get(key);
      groupState.flags.set(key, enabled);
      return `${name.toUpperCase()} : ${enabled ? 'ACTIVÉ' : 'DÉSACTIVÉ'}.`;
    }

    if (arg) {
      groupState.messages.set(`${jid}:rules`, arg);
      return 'Règles enregistrées.';
    }

    return `Membres : ${participants.length} | Admins : ${participants.filter((p) => p.admin).length}`;
  } catch {
    return 'Échec, réessayez. Vérifiez que je suis admin.';
  }
}

module.exports = { handleGroupCommand };

