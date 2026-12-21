'use strict';

let currentSock = null;

function setGroupAuthSock(sock) {
  currentSock = sock;
}

function extractUserId(jid) {
  if (!jid) return '';
  return String(jid).split(':')[0].split('@')[0].trim();
}

function collectCandidates(sock, sender) {
  const botCandidates = new Set();
  const user = sock?.user || {};

  for (const raw of [user.id, user.lid]) {
    const id = extractUserId(raw);
    if (id) botCandidates.add(id);
  }

  const senderCandidates = new Set();
  const sId = extractUserId(sender);
  if (sId) senderCandidates.add(sId);

  return { botCandidates, user, senderCandidates };
}

function participantMatches(p, idSet, rawJid) {
  if (!p) return false;
  const ids = [
    extractUserId(p.id),
    extractUserId(p.lid),
    extractUserId(p.jid),
    extractUserId(p.phoneNumber)
  ].filter(Boolean);

  for (const id of ids) {
    if (idSet.has(id)) return true;
  }
  if (rawJid && (p.id === rawJid || p.lid === rawJid || p.jid === rawJid)) {
    return true;
  }
  return false;
}

function isAdminRole(p) {
  return p?.admin === 'admin' || p?.admin === 'superadmin';
}

async function checkGroupAdmins(sock, jid, sender, isOwner = false) {
  const activeSock = sock || currentSock;
  const metadata = await activeSock.groupMetadata(jid);
  const participants = Array.isArray(metadata?.participants) ? metadata.participants : [];

  const { botCandidates, user, senderCandidates } = collectCandidates(activeSock, sender);

  let botParticipant = participants.find((p) => participantMatches(p, botCandidates, user.id));
  if (!botParticipant && user.lid) {
    const lidSet = new Set([extractUserId(user.lid)].filter(Boolean));
    botParticipant = participants.find((p) => participantMatches(p, lidSet, user.lid));
  }

  let senderParticipant = participants.find((p) => participantMatches(p, senderCandidates, sender));
  if (!senderParticipant && sender?.endsWith('@lid')) {
    const mapped = activeSock?.signalRepository?.lidMapping?.getPNForLID
      ? await activeSock.signalRepository.lidMapping.getPNForLID(sender).catch(() => null)
      : null;
    if (mapped) {
      const pnSet = new Set([extractUserId(mapped)].filter(Boolean));
      senderParticipant = participants.find((p) => participantMatches(p, pnSet, mapped));
    }
  }

  const isBotAdmin = isAdminRole(botParticipant);
  const isSenderAdmin = Boolean(isOwner) || isAdminRole(senderParticipant);

  return { metadata, participants, botParticipant, senderParticipant, isBotAdmin, isSenderAdmin };
}

async function isBotAdmin(jid, sock = null) {
  const res = await checkGroupAdmins(sock || currentSock, jid, '', false);
  return res.isBotAdmin;
}

async function isSenderAdmin(jid, sender, isOwner = false, sock = null) {
  const res = await checkGroupAdmins(sock || currentSock, jid, sender, isOwner);
  return res.isSenderAdmin;
}

global.isBotAdmin = isBotAdmin;
global.isSenderAdmin = isSenderAdmin;

module.exports = {
  setGroupAuthSock,
  checkGroupAdmins,
  isBotAdmin,
  isSenderAdmin
};

