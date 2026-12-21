'use strict';

const { BOT_NAME } = require('./sysCard');
const { style } = require('./fontStyle');

const HEADER = [
  '▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰',
  `            〔 ${BOT_NAME} 〕`,
  '▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱'
].join('\n');

const FOOTER = '✜═══════════════════✜';

function wrapMenu(title, cmds) {
  return [
    HEADER,
    `║ ⌬ ── ${style(title)} ──`,
    ...cmds.map((c) => `║ ⌬ ${style(c)}`),
    FOOTER
  ].join('\n');
}

function menuPrincipal() {
  return wrapMenu('MENU', [
    '.dlmenu - Téléchargement',
    '.aimenu - Intelligence Artificielle',
    '.jeuxmenu - Jeux',
    '.groupmenu - Groupe',
    '.outilsmenu - Outils',
    '.infomenu - Infos',
    '.musiquemenu - Musique',
    '.economenu - Économie',
    '.animemenu - Anime',
    '.ecolemenu - École',
    '.cuisinemenu - Cuisine',
    '.ownermenu - Propriétaire',
    '.diversmenu - Divers'
  ]);
}

function menuDownload() {
  return wrapMenu('TÉLÉCHARGEMENT', [
    '.video', '.mp4', '.ytdl', '.shorts', '.tiktok', '.ttsans', '.instagram', '.reels', '.igtv', '.facebook',
    '.fbwatch', '.twitter', '.xvideo', '.pinterest', '.pinimg', '.threads', '.snapchat', '.likee', '.kwai', '.vimeo',
    '.dailymotion', '.reddit', '.streamable', '.rumble', '.bilibili', '.douyin', '.capcut', '.mediafire', '.gdrive', '.mega',
    '.terabox', '.dropbox', '.onedrive', '.apk', '.apkcombo', '.apkpure', '.fdroid', '.torrent', '.pdfdl', '.zipdl'
  ]);
}

function menuAi() {
  return wrapMenu('IA', [
    '.ai', '.gpt', '.ask', '.imagine', '.traduire', '.resume', '.corriger', '.ecrire', '.coder', '.debug',
    '.expliquer', '.poeme', '.histoire', '.idee', '.email', '.cv', '.pitch', '.sql', '.regex', '.analyse',
    '.ocr', '.prompt', '.debat', '.titre', '.slogan', '.synthese', '.reformuler', '.plan', '.faq', '.tradfr'
  ]);
}

function menuJeux() {
  return wrapMenu('JEUX', [
    '.quiz', '.devinette', '.slot', '.pari', '.bataille', '.chifoumi', '.de', '.piece', '.roulette', '.pendu',
    '.action', '.verite', '.compatibilite', '.clash', '.compliment', '.blague', '.meme', '.trivia', '.blackjack', '.poker',
    '.demineur', '.motus', '.charade', '.arenes', '.loterie', '.chance', '.pileface', '.duel', '.scorejeu', '.bonusjeu'
  ]);
}

function menuGroupe() {
  return wrapMenu('GROUPE', [
    '.kick - expulser un membre',
    '.ajouter - ajouter un membre',
    '.promouvoir - nommer admin',
    '.retrograder - retirer admin',
    '.tagall - mentionner tous',
    '.hidetag - mention invisible',
    '.antilien - bloquer les liens',
    '.bienvenue - message bienvenue',
    '.aurevoir - message départ',
    '.avertir - avertir un membre',
    '.retirerwarn - retirer avertissement',
    '.muet - restreindre un membre',
    '.demuet - lever restriction',
    '.fermer - fermer le groupe',
    '.ouvrir - ouvrir le groupe',
    '.nomgroupe - changer nom groupe',
    '.descgroupe - changer description',
    '.lien - lien d\'invitation',
    '.revoquer - révoquer le lien',
    '.admins - liste des admins',
    '.sondage - créer un sondage',
    '.nettoyer - purger messages',
    '.purgeall - supprimer tous les messages du groupe',
    '.antispam - protection anti-spam',
    '.antibadword - filtre interdits',
    '.regles - afficher les règles',
    '.fantomes - membres inactifs',
    '.fondateur - créateur du groupe',
    '.statutgrp',
    '.lockmedia',
    '.unlockmedia'
  ]);
}

function menuOutils() {
  return wrapMenu('OUTILS', [
    '.sticker', '.toimg', '.tovideo', '.toaudio', '.qr', '.raccourcir', '.capture', '.calcul', '.base64', '.decode64',
    '.empreinte', '.identifiant', '.formaterjson', '.geoloc', '.domaine', '.dns', '.convertpdf', '.redim', '.rogner', '.metadonnees',
    '.fusionemoji', '.palette', '.dictée', '.transcription', '.ping', '.actif', '.infosys', '.minuteur', '.horloge', '.convertisseur'
  ]);
}

function menuInfo() {
  return wrapMenu('INFOS', [
    '.meteo', '.actualites', '.definition', '.wiki', '.crypto', '.tauxchange', '.bourse', '.joursferies', '.espace', '.pays',
    '.fuseau', '.synonymes', '.livres', '.films', '.series', '.resultats', '.anniversaire', '.population', '.capitale', '.monnaie'
  ]);
}

function menuMusique() {
  return wrapMenu('MUSIQUE', [
    '.lecture', '.paroles', '.radio', '.recherche', '.album', '.pochette', '.tempo', '.tonalite', '.playlist', '.file',
    '.encours', '.remix', '.karaoke', '.balado', '.rythme', '.accords', '.identification', '.favoris', '.tendance', '.mix'
  ]);
}

function menuEconomie() {
  return wrapMenu('ÉCONOMIE', [
    '.solde', '.quotidien', '.transfert', '.boutique', '.rang', '.niveau', '.travail', '.voler', '.depot', '.retrait',
    '.investir', '.top', '.impot', '.pret', '.reclamer', '.cadeau', '.coffre', '.experience', '.insigne', '.profil'
  ]);
}

function menuAnime() {
  return wrapMenu('ANIMÉ', [
    '.anime', '.waifu', '.neko', '.picanime', '.hug', '.kiss', '.slap', '.pat', '.cry', '.smile',
    '.wave', '.dance', '.manga', '.character', '.quote anime', '.gif anime', '.animeimage'
  ]);
}

function menuEcole() {
  return wrapMenu('ÉCOLE', [
    '.revision - fiche révision',
    '.formule - rappel formule',
    '.vocabulaire - mot de vocabulaire',
    '.conjugaison - verbe conjugué',
    '.histoiregeo - repère historique',
    '.chimie - élément chimique',
    '.physique - loi physique',
    '.methode - organisation étude',
    '.exercice - énoncé pratique',
    '.examen - conseils examen'
  ]);
}

function menuCuisine() {
  return wrapMenu('CUISINE', [
    '.recette - idée recette',
    '.ingredients - liste ingrédients',
    '.dessert - idée dessert',
    '.epices - association épices',
    '.cuisson - temps cuisson'
  ]);
}

function menuOwner() {
  return wrapMenu('PROPRIÉTAIRE', [
    '.diffuser', '.bannir', '.debannir', '.evaluer', '.redemarrer', '.proprietaire', '.photo', '.nombot', '.biobot', '.bloquer',
    '.debloquer', '.bannis', '.executer', '.arreter', '.vidercache', '.recharger', '.sauvegarde', '.journaux', '.mode', '.prefixe'
  ]);
}

function menuDivers() {
  return wrapMenu('DIVERS', [
    '.citation', '.proverbe', '.motivation', '.horoscope', '.zodiaque', '.anecdote', '.dicton'
  ]);
}

module.exports = {
  menuPrincipal,
  menuDownload,
  menuAi,
  menuJeux,
  menuGroupe,
  menuOutils,
  menuInfo,
  menuMusique,
  menuEconomie,
  menuAnime,
  menuEcole,
  menuCuisine,
  menuOwner,
  menuDivers
};

