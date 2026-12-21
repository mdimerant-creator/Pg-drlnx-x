'use strict';

const subMenus = require('./subMenus');

async function sendMenu(sock, jid, m, text) {
  await sock.sendMessage(jid, { text }, { quoted: m });
}

async function handleDlMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuDownload());
}

async function handleAiMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuAi());
}

async function handleJeuxMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuJeux());
}

async function handleGroupMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuGroupe());
}

async function handleOutilsMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuOutils());
}

async function handleInfoMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuInfo());
}

async function handleMusiqueMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuMusique());
}

async function handleEconomieMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuEconomie());
}

async function handleAnimeMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuAnime());
}

async function handleEcoleMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuEcole());
}

async function handleCuisineMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuCuisine());
}

async function handleOwnerMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuOwner());
}

async function handleDiversMenu(sock, jid, m) {
  await sendMenu(sock, jid, m, subMenus.menuDivers());
}

const SUBMENU_COMMANDS = new Set([
  'dlmenu',
  'aimenu',
  'jeuxmenu',
  'groupmenu',
  'outilsmenu',
  'infomenu',
  'musiquemenu',
  'economenu',
  'animemenu',
  'ecolemenu',
  'cuisinemenu',
  'ownermenu',
  'diversmenu'
]);

module.exports = {
  SUBMENU_COMMANDS,
  handleDlMenu,
  handleAiMenu,
  handleJeuxMenu,
  handleGroupMenu,
  handleOutilsMenu,
  handleInfoMenu,
  handleMusiqueMenu,
  handleEconomieMenu,
  handleAnimeMenu,
  handleEcoleMenu,
  handleCuisineMenu,
  handleOwnerMenu,
  handleDiversMenu
};

