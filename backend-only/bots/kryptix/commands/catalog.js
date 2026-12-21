'use strict';

const RAW_CATEGORIES = [
  {
    key: 'download',
    label: 'TÉLÉCHARGEMENT',
    items: [
      ['video', 'télécharger une vidéo'], ['mp4', 'télécharger en MP4'], ['ytdl', 'télécharger depuis YouTube'],
      ['shorts', 'télécharger un Short'], ['tiktok', 'télécharger TikTok'], ['ttsans', 'TikTok sans filigrane'],
      ['instagram', 'télécharger Instagram'], ['reels', 'télécharger un Reel'], ['igtv', 'télécharger IGTV'],
      ['facebook', 'télécharger Facebook'], ['fbwatch', 'télécharger FB Watch'], ['twitter', 'télécharger Twitter'],
      ['xvideo', 'télécharger vidéo X'], ['pinterest', 'télécharger Pinterest'], ['pinimg', 'image Pinterest'],
      ['threads', 'télécharger Threads'], ['snapchat', 'télécharger Snapchat'], ['likee', 'télécharger Likee'],
      ['kwai', 'télécharger Kwai'], ['vimeo', 'télécharger Vimeo'], ['dailymotion', 'télécharger Dailymotion'],
      ['reddit', 'télécharger Reddit'], ['streamable', 'télécharger Streamable'], ['rumble', 'télécharger Rumble'],
      ['bilibili', 'télécharger Bilibili'], ['douyin', 'télécharger Douyin'], ['capcut', 'modèle CapCut'],
      ['mediafire', 'fichier MediaFire'], ['gdrive', 'fichier Google Drive'], ['mega', 'fichier Mega'],
      ['terabox', 'fichier TeraBox'], ['dropbox', 'fichier Dropbox'], ['onedrive', 'fichier OneDrive'],
      ['apk', 'télécharger un APK'], ['apkcombo', 'APK depuis APKCombo'], ['apkpure', 'APK depuis APKPure'],
      ['fdroid', 'application F-Droid'], ['torrent', 'lien magnet torrent'], ['pdfdl', 'télécharger PDF'],
      ['zipdl', 'télécharger archive ZIP']
    ]
  },
  {
    key: 'ai',
    label: 'IA',
    items: [
      ['ai', 'discuter avec l\'IA'], ['gpt', 'réponse style GPT'], ['ask', 'poser une question'],
      ['imagine', 'générer une image IA'], ['traduire', 'traduire un texte'], ['resume', 'résumer un texte'],
      ['corriger', 'corriger l\'orthographe'], ['ecrire', 'rédiger un texte'], ['coder', 'générer du code'],
      ['debug', 'corriger un bug'], ['expliquer', 'expliquer un concept'], ['poeme', 'écrire un poème'],
      ['histoire', 'inventer une histoire'], ['idee', 'proposer des idées'], ['email', 'rédiger un e-mail'],
      ['cv', 'structurer un CV'], ['pitch', 'préparer un pitch'], ['sql', 'requête SQL'],
      ['regex', 'expression régulière'], ['analyse', 'analyser un texte'], ['ocr', 'extraire un texte'],
      ['prompt', 'optimiser un prompt'], ['debat', 'arguments de débat'], ['titre', 'proposer des titres'],
      ['slogan', 'créer un slogan'], ['synthese', 'synthèse rapide'], ['reformuler', 'reformuler une phrase'],
      ['plan', 'plan détaillé'], ['faq', 'générer une FAQ'], ['tradfr', 'traduire en français']
    ]
  },
  {
    key: 'jeu',
    label: 'JEUX',
    items: [
      ['quiz', 'question de culture générale'], ['devinette', 'énigme à résoudre'], ['slot', 'machine à sous'],
      ['pari', 'miser des jetons'], ['bataille', 'duel de cartes'], ['chifoumi', 'pierre papier ciseaux'],
      ['de', 'lancer un dé'], ['piece', 'pile ou face'], ['roulette', 'roulette chance'],
      ['pendu', 'jeu du pendu'], ['action', 'gage amusant'], ['verite', 'question vérité'],
      ['compatibilite', 'score de compatibilité'], ['clash', 'vanne amicale'], ['compliment', 'compliment aléatoire'],
      ['blague', 'blague courte'], ['meme', 'idée de mème'], ['trivia', 'quiz express'],
      ['blackjack', 'mini blackjack'], ['poker', 'tirage poker'], ['demineur', 'grille démineur'],
      ['motus', 'deviner le mot'], ['charade', 'charade classique'], ['arenes', 'combat d\'arène'],
      ['loterie', 'tirage loterie'], ['chance', 'indice du jour'], ['pileface', 'lancer rapide'],
      ['duel', 'défi instantané'], ['scorejeu', 'tableau des scores'], ['bonusjeu', 'récompense ludique']
    ]
  },
  {
    key: 'groupe',
    label: 'GROUPE',
    items: [
      ['kick', 'expulser un membre'], ['ajouter', 'ajouter un membre'], ['promouvoir', 'nommer admin'],
      ['retrograder', 'retirer admin'], ['tagall', 'mentionner tous'], ['hidetag', 'mention invisible'],
      ['antilien', 'bloquer les liens'], ['bienvenue', 'message bienvenue'], ['aurevoir', 'message départ'],
      ['avertir', 'avertir un membre'], ['retirerwarn', 'retirer avertissement'], ['muet', 'restreindre un membre'],
      ['demuet', 'lever restriction'], ['fermer', 'fermer le groupe'], ['ouvrir', 'ouvrir le groupe'],
      ['nomgroupe', 'changer nom groupe'], ['descgroupe', 'changer description'], ['lien', 'lien d\'invitation'],
      ['revoquer', 'révoquer le lien'], ['admins', 'liste des admins'], ['sondage', 'créer un sondage'],
      ['nettoyer', 'purger messages'], ['antispam', 'protection anti-spam'], ['antibadword', 'filtre mots interdits'],
      ['regles', 'afficher les règles'], ['fantomes', 'membres inactifs'], ['fondateur', 'créateur du groupe'],
      ['statutgrp', 'état du groupe'], ['lockmedia', 'bloquer médias'], ['unlockmedia', 'autoriser médias']
    ]
  },
  {
    key: 'outils',
    label: 'OUTILS',
    items: [
      ['sticker', 'créer un autocollant'], ['toimg', 'autocollant vers image'], ['tovideo', 'média vers vidéo'],
      ['toaudio', 'vidéo vers audio'], ['qr', 'générer un QR code'], ['raccourcir', 'réduire une URL'],
      ['capture', 'capture d\'écran web'], ['calcul', 'calculatrice'], ['base64', 'encoder Base64'],
      ['decode64', 'décoder Base64'], ['empreinte', 'hash SHA-256'], ['identifiant', 'générer UUID'],
      ['formaterjson', 'valider JSON'], ['geoloc', 'infos adresse IP'], ['domaine', 'infos WHOIS'],
      ['dns', 'résolution DNS'], ['convertpdf', 'vers document PDF'], ['redim', 'redimensionner image'],
      ['rogner', 'recadrer image'], ['metadonnees', 'lire métadonnées'], ['fusionemoji', 'combiner emojis'],
      ['palette', 'code couleur HEX'], ['dictée', 'texte vers audio'], ['transcription', 'audio vers texte'],
      ['ping', 'vitesse du bot'], ['actif', 'vérifier disponibilité'], ['infosys', 'infos système'],
      ['minuteur', 'compte à rebours'], ['horloge', 'heure mondiale'], ['convertisseur', 'conversion unités']
    ]
  },
  {
    key: 'info',
    label: 'INFOS',
    items: [
      ['meteo', 'météo d\'une ville'], ['actualites', 'fil d\'actualités'], ['definition', 'définition d\'un mot'],
      ['wiki', 'résumé Wikipédia'], ['crypto', 'cours crypto-monnaie'], ['tauxchange', 'taux de change'],
      ['bourse', 'indice boursier'], ['joursferies', 'jours fériés'], ['espace', 'actualité spatiale'],
      ['pays', 'fiche pays'], ['fuseau', 'heure fuseau horaire'], ['synonymes', 'synonymes d\'un mot'],
      ['livres', 'infos livre'], ['films', 'infos film'], ['series', 'infos série'],
      ['resultats', 'scores sportifs'], ['anniversaire', 'éphéméride'], ['population', 'données démographiques'],
      ['capitale', 'capitales du monde'], ['monnaie', 'devises officielles']
    ]
  },
  {
    key: 'musique',
    label: 'MUSIQUE',
    items: [
      ['lecture', 'lancer un titre'], ['paroles', 'paroles de chanson'], ['radio', 'station radio'],
      ['recherche', 'chercher un titre'], ['album', 'infos album'], ['pochette', 'image pochette'],
      ['tempo', 'BPM d\'un morceau'], ['tonalite', 'gamme musicale'], ['playlist', 'liste de lecture'],
      ['file', 'file d\'attente'], ['encours', 'titre en cours'], ['remix', 'version remix'],
      ['karaoke', 'piste karaoké'], ['balado', 'épisode podcast'], ['rythme', 'boucle rythmique'],
      ['accords', 'accords guitare'], ['identification', 'reconnaître titre'], ['favoris', 'morceaux favoris'],
      ['tendance', 'tops musicaux'], ['mix', 'enchaînement musical']
    ]
  },
  {
    key: 'economie',
    label: 'ÉCONOMIE',
    items: [
      ['solde', 'consulter son solde'], ['quotidien', 'bonus journalier'], ['transfert', 'envoyer des pièces'],
      ['boutique', 'catalogue objets'], ['rang', 'classement membre'], ['niveau', 'progression XP'],
      ['travail', 'gagner des pièces'], ['voler', 'tentative de vol'], ['depot', 'déposer en banque'],
      ['retrait', 'retirer de banque'], ['investir', 'placement financier'], ['top', 'classement général'],
      ['impot', 'taxe système'], ['pret', 'demander un prêt'], ['reclamer', 'récompense gratuite'],
      ['cadeau', 'offrir un bonus'], ['coffre', 'coffre sécurisé'], ['experience', 'points XP'],
      ['insigne', 'badge débloqué'], ['profil', 'fiche économique']
    ]
  },
  {
    key: 'owner',
    label: 'PROPRIÉTAIRE',
    items: [
      ['diffuser', 'message global'], ['bannir', 'bloquer utilisateur'], ['debannir', 'débloquer utilisateur'],
      ['evaluer', 'évaluer expression'], ['redemarrer', 'relancer le bot'], ['proprietaire', 'infos propriétaire'],
      ['photo', 'photo du bot'], ['nombot', 'nom du bot'], ['biobot', 'biographie bot'],
      ['bloquer', 'bloquer contact'], ['debloquer', 'débloquer contact'], ['bannis', 'liste bannis'],
      ['executer', 'commande shell'], ['arreter', 'arrêter le bot'], ['vidercache', 'nettoyer temporaires'],
      ['recharger', 'recharger modules'], ['sauvegarde', 'sauvegarder données'], ['journaux', 'logs récents'],
      ['mode', 'mode privé/public'], ['prefixe', 'afficher préfixe']
    ]
  },
  {
    key: 'divers',
    label: 'DIVERS',
    items: [
      ['citation', 'citation inspirante'], ['proverbe', 'proverbe populaire'], ['motivation', 'boost quotidien'],
      ['horoscope', 'signe du jour'], ['zodiaque', 'profil astrologique'], ['anecdote', 'fait insolite'],
      ['defi', 'défi du jour'], ['conseil', 'conseil pratique'], ['bienfait', 'astuce bien-être'],
      ['questionjour', 'question ouverte'], ['dicton', 'dicton ancien'], ['bonheur', 'pensée positive'],
      ['focus', 'méthode concentration'], ['lecturejour', 'extrait conseillé'], ['curiosite', 'savoir rapide'],
      ['resolution', 'objectif hebdo'], ['gratitude', 'exercice gratitude'], ['resumejour', 'bilan du jour'],
      ['humeur', 'check humeur'], ['aleatoire', 'choix au hasard']
    ]
  },
  {
    key: 'anime',
    label: 'ANIMÉ',
    items: [
      ['anime', 'fiche animé'], ['waifu', 'illustration waifu'], ['neko', 'illustration neko'],
      ['manga', 'fiche manga'], ['personnage', 'héros animé'], ['calin', 'réaction câlin'],
      ['salut', 'réaction salut'], ['sourire', 'réaction sourire'], ['danse', 'réaction danse'],
      ['applaudir', 'réaction applaudissements']
    ]
  },
  {
    key: 'religion',
    label: 'RELIGION',
    items: [
      ['verset', 'verset biblique'], ['sourate', 'extrait coranique'], ['priere', 'méditation prière'],
      ['psaumes', 'psaume du jour'], ['meditation', 'recueillement'], ['paix', 'message de paix'],
      ['sagesse', 'parole de sagesse'], ['bénédiction', 'souhait spirituel'], ['lecturefoi', 'passage spirituel'],
      ['rappel', 'rappel moral']
    ]
  },
  {
    key: 'sport',
    label: 'SPORT',
    items: [
      ['football', 'infos football'], ['basketball', 'infos basketball'], ['tennis', 'infos tennis'],
      ['classementsport', 'tableau ligue'], ['calendrier', 'matchs à venir'], ['joueur', 'fiche joueur'],
      ['equipe', 'fiche équipe'], ['record', 'record sportif'], ['entrainement', 'séance sportive'],
      ['pronostic', 'analyse match']
    ]
  },
  {
    key: 'sante',
    label: 'SANTÉ',
    items: [
      ['imc', 'calcul indice masse'], ['hydratation', 'objectif eau jour'], ['sommeil', 'conseils sommeil'],
      ['etirement', 'routine étirements'], ['respiration', 'exercice respiration'], ['nutrition', 'équilibre repas'],
      ['posture', 'conseil posture'], ['repos', 'pause récupératrice'], ['energie', 'anti-fatigue'],
      ['vitamines', 'repères nutritionnels']
    ]
  },
  {
    key: 'ecole',
    label: 'ÉCOLE',
    items: [
      ['revision', 'fiche révision'], ['formule', 'rappel formule'], ['vocabulaire', 'mot de vocabulaire'],
      ['conjugaison', 'verbe conjugué'], ['histoiregeo', 'repère historique'], ['chimie', 'élément chimique'],
      ['physique', 'loi physique'], ['methode', 'organisation étude'], ['exercice', 'énoncé pratique'],
      ['examen', 'conseils examen']
    ]
  },
  {
    key: 'cuisine',
    label: 'CUISINE',
    items: [
      ['recette', 'idée recette'], ['ingredients', 'liste ingrédients'], ['dessert', 'idée dessert'],
      ['epices', 'association épices'], ['cuisson', 'temps cuisson'], ['menu', 'idée repas'],
      ['boisson', 'recette boisson'], ['substitution', 'remplacer ingrédient'], ['astucechef', 'astuce cuisine'],
      ['portion', 'ajustement portions']
    ]
  },
  {
    key: 'voyage',
    label: 'VOYAGE',
    items: [
      ['destination', 'idée destination'], ['itineraire', 'parcours voyage'], ['bagages', 'liste bagages'],
      ['budgetvoyage', 'estimation séjour'], ['transport', 'options trajet'], ['culture', 'us et coutumes'],
      ['phraseutile', 'expressions locales'], ['securite', 'conseils voyage'], ['carte', 'repère géographique'],
      ['souvenir', 'idées souvenirs']
    ]
  }
];

function buildCatalog() {
  const map = new Map();
  const seen = new Set();

  for (const cat of RAW_CATEGORIES) {
    for (const [name, desc] of cat.items) {
      if (seen.has(name)) {
        throw new Error(`Doublon détecté : ${name}`);
      }
      seen.add(name);
      map.set(name, {
        name,
        category: cat.key,
        categoryLabel: cat.label,
        desc
      });
    }
  }

  return map;
}

const CATEGORIES = RAW_CATEGORIES.map(({ key, label }) => ({ key, label }));
const CATALOG = buildCatalog();

module.exports = { CATEGORIES, CATALOG };

