const fs = require("node:fs");
const path = require("node:path");

const LANG_LABELS = {
  ht: "Kreyòl Ayisyen 🇭🇹",
  fr: "Français 🇫🇷",
  en: "English 🇬🇧",
};

const TRANSLATIONS = {
  ht: {
    // Core / Permissions
    groupOnly: "Kòmand sa a mache sèlman nan gwoup ❌",
    ownerOnly: "Se Owner bot la sèlman ki ka itilize kòmand sa a ❌",
    adminOnly: "Se Admin gwoup la oswa Owner ki ka itilize sa a ❌",
    botNotAdmin: "Bot la pa admin ❌",
    unknownCmd: "Kòmand sa a pa egziste. Tape .menu pou wè lis kòmand ki mache yo.",
    maintenanceOn: "Bot la an mòd maintenance pou kounye a ⏳",
    cmdFailed: (msg) => `Erè : ${msg} ❌`,
    empty: "Lis la vid.",
    needQuote: "Reponn a yon mesaj pou w fè sa ❌",
    needTarget: "Tag oswa reponn yon moun ❌",
    needMedia: (kind) => `Reponn a yon ${kind} oswa voye youn ak kòmand lan ❌`,
    usage: (u) => `Itilize : ${u}`,

    // setlang
    langChanged: (label) => `Lang chanje pou: ${label} ✅`,
    langUsage: "Itilize : .setlang ht | .setlang fr | .setlang en",
    langCurrent: (label) => `Lang aktyèl : ${label}`,

    // Group management
    gcppSuccess: "Foto gwoup la chanje ✅",
    gcppNoImg: "Reponn a yon imaj oswa voye yon imaj ak .gcpp ❌",
    delGcppSuccess: "Foto gwoup la retire ✅",
    rejectOn: "Anti-call (reject otomatik) : AKTIVE ✅\nNenpòt moun ki rele bot la ap rejte otomatikman.",
    rejectOff: "Anti-call (reject otomatik) : DEZAKTIVE ❌",
    rejectNotice: "Apèl pa aksepte sou bot sa a. Voye yon mesaj pito.",
    rejectStatus: (on) => `Anti-call : ${on ? "ON ✅" : "OFF ❌"}\nItilize : .reject on | .reject off`,
    rejectReqOk: "Demann pou antre nan gwoup la rejte ✅",
    rejectReqFail: "Pa ka rejte demann lan ❌",
    added: (n) => `Manm ${n} ajoute ✅`,
    addFail: "Pa ka ajoute nimewo sa a ❌",
    kicked: "Manm retire nan gwoup la ✅",
    promoted: "Manm pase Admin ✅",
    demoted: "Admin retire ✅",
    joinedGroup: "Bot la antre nan gwoup la ✅",
    byeGroup: "Orevwa 👋",
    gcNameOk: (t) => `Non gwoup la chanje : ${t} ✅`,
    gcDescOk: "Deskripsyon gwoup la chanje ✅",
    opened: "Gwoup la OUVRI — tout moun ka ekri ✅",
    closed: "Gwoup la FÈMEN — sèl Admin ka ekri ✅",
    locked: "Paramèt gwoup la BLOK — sèl Admin ka modifye ✅",
    unlocked: "Paramèt gwoup la DEBLOKE ✅",
    linkOk: (code) => `Lien gwoup : https://chat.whatsapp.com/${code}`,
    linkReset: (code) => `Nouvo lien gwoup : https://chat.whatsapp.com/${code} ✅`,
    rulesEmpty: "Pa gen règ ankò.",
    rulesTitle: (r) => `RÈG GWOUP :\n${r}`,
    rulesSaved: "Règ gwoup yo anrejistre ✅",
    approvedUser: (num) => `Demann @${num} apwouve ✅`,
    noRequests: "Pa gen okenn demann an atant.",
    approvedAll: (n) => `${n} demann apwouve ✅`,
    inviteMsg: (name, code) => `Envitasyon pou *${name}*:\nhttps://chat.whatsapp.com/${code}`,
    inviteSent: (num) => `Envitasyon voye bay ${num} ✅`,
    modAdded: (num) => `Mod ajoute : @${num} ✅`,
    modRemoved: (num) => `Mod retire : @${num} ✅`,
    noMods: "Pa gen mod ajoute (.addmod @user)",
    vipAdded: (num) => `VIP ajoute : @${num} ✅`,
    noVips: "Pa gen VIP ajoute (.addvip @user)",
    announceSaved: "Anons anrejistre ✅",
    announceHeader: "📢 *ANONS*",
    pinned: "Mesaj la epengle ✅",
    unpinned: "Mesaj la detache ✅",
    noNonAdmins: "Pa gen manm ki pa admin.",
    ephemeralOk: (label) => `Mesaj ephemè : ${label} ✅`,
    groupReset: "Paramèt gwoup la remete a zewo ✅",

    // Moderation & Security
    toggleOk: (name, on) => `${name} : ${on ? "ON ✅" : "OFF ❌"}`,
    slowmodeSet: (sec) => `SLOWMODE : ${sec}s ✅`,
    warnAdded: (num, n, limit) => `Warn ${n}/${limit} pou @${num} ⚠️`,
    warnKick: (num, n) => `@${num} rive ${n} warn — li retire nan gwoup la ✅`,
    warnRemoved: (num, n) => `1 warn retire pou @${num} (rete ${n}) ✅`,
    warnReset: "Tout warn yo remete a 0 ✅",
    warnLimitOk: (n) => `Limit warn chanje pou : ${n} ✅`,
    warnEmpty: "Pa gen okenn warn nan gwoup sa a.",
    muted: (num) => `@${num} mute ✅`,
    unmuted: (num) => `@${num} unmute ✅`,
    banned: (num) => `@${num} ban nan gwoup la ✅`,
    unbanned: (num) => `@${num} deban ✅`,
    badwordAdded: (w) => `Mo entèdi ajoute : ${w} ✅`,
    badwordRemoved: (w) => `Mo entèdi retire : ${w} ✅`,
    badwordEmpty: "Lis mo entèdi a vid.",
    deletedMsg: "Mesaj siprime ✅",
    antilinkWarn: "Lien pa otorize nan gwoup sa a ❌",
    badwordWarn: "Mo sa a pa otorize nan gwoup sa a ❌",
    spamWarn: "Stop spam nan gwoup sa a ❌",
    lockdownOn: "LOCKDOWN ON ✅ (gwoup fèmen + antilink + antispam)",
    lockdownOff: "LOCKDOWN OFF ✅",
    welcomeSaved: "Mesaj byenvini anrejistre ✅",
    goodbyeSaved: "Mesaj orevwa anrejistre ✅",
    defaultWelcome: "Byenvini @user nan @group !",
    defaultGoodbye: "Orevwa @user !",
    promoteNotice: (list) => `👑 Pase Admin : ${list}`,
    demoteNotice: (list) => `⬇️ Retire Admin : ${list}`,

    // Reminders / Votes / Games
    reminderSet: (t, msg) => `Rapèl pwograme nan ${t} : ${msg} ✅`,
    reminderFire: (msg) => `⏰ RAPÈL : ${msg}`,
    yesLabel: "Wi ✅",
    noLabel: "Non ❌",
    guessCorrect: (n) => `🎉 Kòrèk ! (${n}) ✅`,
    guessHigher: "⬆️ Pi wo !",
    guessLower: "⬇️ Pi ba !",
    wyrList: [
      "Toujou pale laverite / Toujou manti ?",
      "Viv san telefòn 1 mwa / Viv san mizik 1 ane ?",
      "Vole nan syèl / Respire anba dlo ?",
      "Konnen lavni / Chanje pase a ?",
      "Gen 1 milyon dola jodi a / Gen 10 milyon nan 10 zan ?",
    ],
    truths: [
      "Ki dènye manti ou te di?",
      "Ki moun ou plis admire nan gwoup sa a?",
      "Ki pi gwo sekrè ou pèdi pou di?",
      "Èske w te janm gen yon crush sou yon moun nan gwoup sa a?",
      "Ki bagay ki pi fou ou te janm fè?",
    ],
    dares: [
      "Voye yon nòt vokal kote w ap chante yon chante!",
      "Mete non w pou 10 minit: 'Mwen se fan DARKLORD'.",
      "Di yon bèl konpliman bay 3e moun ki pi anwo nan chat la.",
      "Voye yon foto ki fè w ri nan gwoup la.",
    ],

    // Owner / System
    pingReply: (ms, up) => `Pong! ${ms}ms\nUptime: ${up}`,
    statusText: (s, lang, ac, up, mem) => `Bot: ${s.botName}\nMòd: ${s.mode}\nPrefiks: ${s.prefix}\nLang: ${lang}\nAnticall: ${ac ? "ON" : "OFF"}\nUptime: ${up}\nRAM: ${mem} MB`,
    ownerInfo: (name, num) => `Owner: ${name}\nWhatsApp: +${num}`,
    prefixChanged: (p) => `Prefiks chanje pou : ${p} ✅`,
    modeChanged: (m) => `Mòd bot la chanje pou : ${m} ✅`,
    nameChanged: (n) => `Non bot la chanje pou : ${n} ✅`,
    bioChanged: "Bio bot la chanje ✅",
    ppChanged: "Foto pwofil bot la chanje ✅",
    ppDeleted: "Foto pwofil bot la retire ✅",
    sudoAdded: (num) => `Sudo ajoute : ${num} ✅`,
    sudoRemoved: (num) => `Sudo retire : ${num} ✅`,
    blocked: (num) => `Itilizatè ${num} bloke ✅`,
    unblocked: (num) => `Itilizatè ${num} debloke ✅`,
    bannedUser: (num) => `Itilizatè bani : ${num} ✅`,
    unbannedUser: (num) => `Itilizatè debani : ${num} ✅`,
    chatBanned: "Chat sa a bloke pou bot la ✅",
    chatUnbanned: "Chat sa a debloke pou bot la ✅",
    premAdded: (num) => `Premium ajoute : ${num} ✅`,
    premRemoved: (num) => `Premium retire : ${num} ✅`,
    broadcastSent: (sent, total) => `Broadcast voye nan ${sent}/${total} gwoup ✅`,
    cacheCleared: (n) => `Kach netwaye (${n} fichye tanporè siprime) ✅`,
    dbReset: "Baz done sesyon an remete a zewo ✅",
    noLogs: "Pa gen log ankò.",

    // Media / Download
    stickerInfo: (info) => `Fòma: ${info.format}\nDimansyon: ${info.width}x${info.height}\nFichye: ${info.sizeKB} KB\nPaj: ${info.pages}\nAlpha: ${info.hasAlpha ? "Wi" : "Non"}`,
    videoNotFound: "Videyo a pa jwenn",
    playlistEmpty: "Playlist la vid",
    dlFailed: "Download echwe",
    invalidLink: "Lien invalide oswa kont prive",
    downloadedBy: "Telechaje pa DARKLORD",
    playstoreLabel: (url) => `Play Store :\n${url}`,

    // Fun (crush, roast, compliment, fortune, ship, etc.)
    crush: "Yon moun ki toujou gade stati ou 👀",
    coupleNeed2: "Kòmand couple a mache sèlman nan gwoup ak omwen 2 manm.",
    shipText: (a, b, pct) => `${a} + ${b} = ${pct}% konpatibilite`,
    luckText: (pct) => `🍀 Chans ou jodi a : ${pct}%`,
    iqText: (n) => `🧠 IQ : ${n}`,
    rateText: (label, n) => `${label} : ${n}/10 ⭐`,
    hugPair: (a, b) => `🤗 @${a} fè @${b} yon kalen`,
    hugSolo: "🤗 *kalen*",
    slapPair: (a, b) => `👋 @${a} bay @${b} yon kalòt`,
    slapSolo: "👋 *kalòt!*",
    roasts: [
      "Wi-Fi ou a gen plis pasyans pase ou 😂",
      "Si parès te yon spò, ou t ap gen meday lò 🥇",
      "Ou tèlman dousman menm lè w ap dòmi ou an reta 😴",
    ],
    compliments: [
      "Ou gen yon bèl enèji 🌟",
      "Ou pi entèlijan pase w panse 💡",
      "Prensans ou fè gwoup la pi bon ✨",
    ],
    fortunes: [
      "Yon bèl sipriz ap tann ou semèn sa a 🍀",
      "Rete konsantre — siksè a pre 🎯",
      "Yon bon nouvèl ap rive byento 📩",
    ],
    youWord: "Ou",
    themWord: "Li",
    thisWord: "Sa a",
    topLabel: "TOP",
    menuHeader: "Meni",
  },

  fr: {
    // Core / Permissions
    groupOnly: "Cette commande fonctionne uniquement dans un groupe ❌",
    ownerOnly: "Seul le propriétaire du bot peut utiliser cette commande ❌",
    adminOnly: "Seul un admin du groupe ou le propriétaire peut utiliser ceci ❌",
    botNotAdmin: "Le bot n'est pas admin ❌",
    unknownCmd: "Cette commande n'existe pas. Tape .menu pour voir la liste des commandes réelles.",
    maintenanceOn: "Le bot est en maintenance pour le moment ⏳",
    cmdFailed: (msg) => `Erreur : ${msg} ❌`,
    empty: "La liste est vide.",
    needQuote: "Réponds à un message pour faire cela ❌",
    needTarget: "Mentionne ou réponds à un membre ❌",
    needMedia: (kind) => `Réponds à un(e) ${kind} ou envoie-le avec la commande ❌`,
    usage: (u) => `Utilise : ${u}`,

    // setlang
    langChanged: (label) => `Langue changée pour : ${label} ✅`,
    langUsage: "Utilise : .setlang ht | .setlang fr | .setlang en",
    langCurrent: (label) => `Langue actuelle : ${label}`,

    // Group management
    gcppSuccess: "Photo du groupe changée ✅",
    gcppNoImg: "Réponds à une image ou envoie une image avec .gcpp ❌",
    delGcppSuccess: "Photo du groupe supprimée ✅",
    rejectOn: "Anti-appel (rejet automatique) : ACTIVÉ ✅\nTout appel vers le bot sera rejeté automatiquement.",
    rejectOff: "Anti-appel (rejet automatique) : DÉSACTIVÉ ❌",
    rejectNotice: "Les appels ne sont pas acceptés sur ce bot. Envoie un message à la place.",
    rejectStatus: (on) => `Anti-appel : ${on ? "ON ✅" : "OFF ❌"}\nUtilise : .reject on | .reject off`,
    rejectReqOk: "Demande d'adhésion rejetée ✅",
    rejectReqFail: "Impossible de rejeter la demande ❌",
    added: (n) => `Membre ${n} ajouté ✅`,
    addFail: "Impossible d'ajouter ce numéro ❌",
    kicked: "Membre retiré du groupe ✅",
    promoted: "Membre promu admin ✅",
    demoted: "Admin rétrogradé ✅",
    joinedGroup: "Le bot a rejoint le groupe ✅",
    byeGroup: "Au revoir 👋",
    gcNameOk: (t) => `Nom du groupe changé : ${t} ✅`,
    gcDescOk: "Description du groupe changée ✅",
    opened: "Groupe OUVERT — tout le monde peut écrire ✅",
    closed: "Groupe FERMÉ — seuls les admins peuvent écrire ✅",
    locked: "Paramètres du groupe VERROUILLÉS ✅",
    unlocked: "Paramètres du groupe DÉVERROUILLÉS ✅",
    linkOk: (code) => `Lien du groupe : https://chat.whatsapp.com/${code}`,
    linkReset: (code) => `Nouveau lien : https://chat.whatsapp.com/${code} ✅`,
    rulesEmpty: "Aucune règle définie pour le moment.",
    rulesTitle: (r) => `RÈGLES DU GROUPE :\n${r}`,
    rulesSaved: "Règles enregistrées ✅",
    approvedUser: (num) => `Demande de @${num} approuvée ✅`,
    noRequests: "Aucune demande en attente.",
    approvedAll: (n) => `${n} demandes approuvées ✅`,
    inviteMsg: (name, code) => `Invitation pour *${name}* :\nhttps://chat.whatsapp.com/${code}`,
    inviteSent: (num) => `Invitation envoyée à ${num} ✅`,
    modAdded: (num) => `Modérateur ajouté : @${num} ✅`,
    modRemoved: (num) => `Modérateur retiré : @${num} ✅`,
    noMods: "Aucun modérateur ajouté (.addmod @user)",
    vipAdded: (num) => `VIP ajouté : @${num} ✅`,
    noVips: "Aucun VIP ajouté (.addvip @user)",
    announceSaved: "Annonce enregistrée ✅",
    announceHeader: "📢 *ANNONCE*",
    pinned: "Message épinglé ✅",
    unpinned: "Message désépinglé ✅",
    noNonAdmins: "Aucun membre non-admin trouvé.",
    ephemeralOk: (label) => `Messages éphémères : ${label} ✅`,
    groupReset: "Paramètres du groupe réinitialisés ✅",

    // Moderation & Security
    toggleOk: (name, on) => `${name} : ${on ? "ON ✅" : "OFF ❌"}`,
    slowmodeSet: (sec) => `MODE LENT : ${sec}s ✅`,
    warnAdded: (num, n, limit) => `Avertissement ${n}/${limit} pour @${num} ⚠️`,
    warnKick: (num, n) => `@${num} a atteint ${n} avertissements — retiré du groupe ✅`,
    warnRemoved: (num, n) => `1 avertissement retiré pour @${num} (reste ${n}) ✅`,
    warnReset: "Tous les avertissements remis à 0 ✅",
    warnLimitOk: (n) => `Limite d'avertissements : ${n} ✅`,
    warnEmpty: "Aucun avertissement dans ce groupe.",
    muted: (num) => `@${num} réduit au silence ✅`,
    unmuted: (num) => `@${num} autorisé à parler ✅`,
    banned: (num) => `@${num} banni du groupe ✅`,
    unbanned: (num) => `@${num} débanni ✅`,
    badwordAdded: (w) => `Mot interdit ajouté : ${w} ✅`,
    badwordRemoved: (w) => `Mot interdit retiré : ${w} ✅`,
    badwordEmpty: "Liste des mots interdits vide.",
    deletedMsg: "Message supprimé ✅",
    antilinkWarn: "Les liens ne sont pas autorisés ici ❌",
    badwordWarn: "Ce mot n'est pas autorisé ici ❌",
    spamWarn: "Arrête de spammer dans ce groupe ❌",
    lockdownOn: "VERROUILLAGE ON ✅ (groupe fermé + antilink + antispam)",
    lockdownOff: "VERROUILLAGE OFF ✅",
    welcomeSaved: "Message de bienvenue enregistré ✅",
    goodbyeSaved: "Message d'au revoir enregistré ✅",
    defaultWelcome: "Bienvenue @user dans @group !",
    defaultGoodbye: "Au revoir @user !",
    promoteNotice: (list) => `👑 Promu admin : ${list}`,
    demoteNotice: (list) => `⬇️ Rétrogradé : ${list}`,

    // Reminders / Votes / Games
    reminderSet: (t, msg) => `Rappel programmé dans ${t} : ${msg} ✅`,
    reminderFire: (msg) => `⏰ RAPPEL : ${msg}`,
    yesLabel: "Oui ✅",
    noLabel: "Non ❌",
    guessCorrect: (n) => `🎉 Correct ! (${n}) ✅`,
    guessHigher: "⬆️ Plus haut !",
    guessLower: "⬇️ Plus bas !",
    wyrList: [
      "Toujours dire la vérité / Toujours mentir ?",
      "Vivre sans téléphone 1 mois / Vivre sans musique 1 an ?",
      "Voler dans le ciel / Respirer sous l'eau ?",
      "Connaître l'avenir / Changer le passé ?",
      "Avoir 1 million aujourd'hui / Avoir 10 millions dans 10 ans ?",
    ],
    truths: [
      "Quel est le dernier mensonge que tu as dit ?",
      "Qui admires-tu le plus dans ce groupe ?",
      "As-tu déjà eu un crush sur quelqu'un ici ?",
      "Quelle est la chose la plus folle que tu aies faite ?",
      "Quel est ton plus grand regret ?",
    ],
    dares: [
      "Envoie une note vocale où tu chantes 10 secondes !",
      "Fais un compliment sincère à la personne au-dessus de toi.",
      "Change ta bio pendant 10 minutes pour dire 'Team DARKLORD'.",
      "Envoie un sticker drôle maintenant.",
    ],

    // Owner / System
    pingReply: (ms, up) => `Pong ! ${ms}ms\nTemps actif : ${up}`,
    statusText: (s, lang, ac, up, mem) => `Bot : ${s.botName}\nMode : ${s.mode}\nPréfixe : ${s.prefix}\nLangue : ${lang}\nAnti-appel : ${ac ? "ON" : "OFF"}\nTemps actif : ${up}\nRAM : ${mem} MB`,
    ownerInfo: (name, num) => `Propriétaire : ${name}\nWhatsApp : +${num}`,
    prefixChanged: (p) => `Préfixe changé pour : ${p} ✅`,
    modeChanged: (m) => `Mode du bot changé pour : ${m} ✅`,
    nameChanged: (n) => `Nom du bot changé pour : ${n} ✅`,
    bioChanged: "Bio du bot changée ✅",
    ppChanged: "Photo de profil du bot changée ✅",
    ppDeleted: "Photo de profil du bot supprimée ✅",
    sudoAdded: (num) => `Sudo ajouté : ${num} ✅`,
    sudoRemoved: (num) => `Sudo retiré : ${num} ✅`,
    blocked: (num) => `Utilisateur ${num} bloqué ✅`,
    unblocked: (num) => `Utilisateur ${num} débloqué ✅`,
    bannedUser: (num) => `Utilisateur banni : ${num} ✅`,
    unbannedUser: (num) => `Utilisateur débanni : ${num} ✅`,
    chatBanned: "Ce chat est bloqué pour le bot ✅",
    chatUnbanned: "Ce chat est débloqué pour le bot ✅",
    premAdded: (num) => `Premium ajouté : ${num} ✅`,
    premRemoved: (num) => `Premium retiré : ${num} ✅`,
    broadcastSent: (sent, total) => `Diffusion envoyée à ${sent}/${total} groupes ✅`,
    cacheCleared: (n) => `Cache nettoyé (${n} fichiers temporaires supprimés) ✅`,
    dbReset: "Base de données de session réinitialisée ✅",
    noLogs: "Aucun journal pour le moment.",

    // Media / Download
    stickerInfo: (info) => `Format : ${info.format}\nTaille : ${info.width}x${info.height}\nFichier : ${info.sizeKB} KB\nPages : ${info.pages}\nAlpha : ${info.hasAlpha ? "Oui" : "Non"}`,
    videoNotFound: "Vidéo introuvable",
    playlistEmpty: "Playlist vide",
    dlFailed: "Échec du téléchargement",
    invalidLink: "Lien invalide ou compte privé",
    downloadedBy: "Téléchargé par DARKLORD",
    playstoreLabel: (url) => `Play Store :\n${url}`,

    // Fun (crush, roast, compliment, fortune, ship, etc.)
    crush: "Quelqu'un qui regarde toujours ton statut 👀",
    coupleNeed2: "La commande couple fonctionne uniquement dans un groupe d'au moins 2 membres.",
    shipText: (a, b, pct) => `${a} + ${b} = ${pct}% de compatibilité`,
    luckText: (pct) => `🍀 Ta chance aujourd'hui : ${pct}%`,
    iqText: (n) => `🧠 QI : ${n}`,
    rateText: (label, n) => `${label} : ${n}/10 ⭐`,
    hugPair: (a, b) => `🤗 @${a} fait un câlin à @${b}`,
    hugSolo: "🤗 *câlin*",
    slapPair: (a, b) => `👋 @${a} gifle @${b}`,
    slapSolo: "👋 *claque !*",
    roasts: [
      "Ton Wi-Fi a plus de patience que toi 😂",
      "Si la paresse était un sport, tu aurais la médaille d'or 🥇",
      "Tu es tellement lent que même en dormant tu es en retard 😴",
    ],
    compliments: [
      "Tu as une superbe énergie 🌟",
      "Tu es plus intelligent que tu ne le penses 💡",
      "Ta présence rend ce groupe meilleur ✨",
    ],
    fortunes: [
      "Une belle surprise t'attend cette semaine 🍀",
      "Reste concentré — le succès est proche 🎯",
      "Une bonne nouvelle arrive bientôt 📩",
    ],
    youWord: "Toi",
    themWord: "Lui/Elle",
    thisWord: "Ceci",
    topLabel: "TOP",
    menuHeader: "Menu",
  },

  en: {
    // Core / Permissions
    groupOnly: "This command only works in groups ❌",
    ownerOnly: "Only the bot owner can use this command ❌",
    adminOnly: "Only group admins or the owner can use this ❌",
    botNotAdmin: "Bot is not admin ❌",
    unknownCmd: "Command not found. Type .menu to see working commands.",
    maintenanceOn: "Bot is currently in maintenance mode ⏳",
    cmdFailed: (msg) => `Error: ${msg} ❌`,
    empty: "List is empty.",
    needQuote: "Reply to a message first ❌",
    needTarget: "Tag or reply to a user ❌",
    needMedia: (kind) => `Reply to a ${kind} or send one with the command ❌`,
    usage: (u) => `Usage: ${u}`,

    // setlang
    langChanged: (label) => `Language changed to: ${label} ✅`,
    langUsage: "Usage: .setlang ht | .setlang fr | .setlang en",
    langCurrent: (label) => `Current language: ${label}`,

    // Group management
    gcppSuccess: "Group profile picture updated ✅",
    gcppNoImg: "Reply to an image or send an image with .gcpp ❌",
    delGcppSuccess: "Group profile picture removed ✅",
    rejectOn: "Anti-call (auto-reject): ENABLED ✅\nIncoming calls to the bot will be automatically rejected.",
    rejectOff: "Anti-call (auto-reject): DISABLED ❌",
    rejectNotice: "Calls are not accepted on this bot. Please send a message instead.",
    rejectStatus: (on) => `Anti-call: ${on ? "ON ✅" : "OFF ❌"}\nUsage: .reject on | .reject off`,
    rejectReqOk: "Join request rejected ✅",
    rejectReqFail: "Could not reject join request ❌",
    added: (n) => `Member ${n} added ✅`,
    addFail: "Failed to add this number ❌",
    kicked: "Member removed from group ✅",
    promoted: "Member promoted to admin ✅",
    demoted: "Admin demoted ✅",
    joinedGroup: "Joined group ✅",
    byeGroup: "Bye 👋",
    gcNameOk: (t) => `Group name changed: ${t} ✅`,
    gcDescOk: "Group description updated ✅",
    opened: "Group OPENED — everyone can send messages ✅",
    closed: "Group CLOSED — only admins can send messages ✅",
    locked: "Group settings LOCKED — admins only ✅",
    unlocked: "Group settings UNLOCKED ✅",
    linkOk: (code) => `Group link: https://chat.whatsapp.com/${code}`,
    linkReset: (code) => `New group link: https://chat.whatsapp.com/${code} ✅`,
    rulesEmpty: "No rules set yet.",
    rulesTitle: (r) => `GROUP RULES:\n${r}`,
    rulesSaved: "Group rules saved ✅",
    approvedUser: (num) => `Approved @${num} ✅`,
    noRequests: "No pending join requests.",
    approvedAll: (n) => `Approved ${n} join requests ✅`,
    inviteMsg: (name, code) => `Invitation to *${name}*:\nhttps://chat.whatsapp.com/${code}`,
    inviteSent: (num) => `Invite sent to ${num} ✅`,
    modAdded: (num) => `Mod added: @${num} ✅`,
    modRemoved: (num) => `Mod removed: @${num} ✅`,
    noMods: "No mods added (.addmod @user)",
    vipAdded: (num) => `VIP added: @${num} ✅`,
    noVips: "No VIPs added (.addvip @user)",
    announceSaved: "Announcement saved ✅",
    announceHeader: "📢 *ANNOUNCEMENT*",
    pinned: "Message pinned ✅",
    unpinned: "Message unpinned ✅",
    noNonAdmins: "No non-admins found.",
    ephemeralOk: (label) => `Disappearing messages: ${label} ✅`,
    groupReset: "Group settings reset ✅",

    // Moderation & Security
    toggleOk: (name, on) => `${name}: ${on ? "ON ✅" : "OFF ❌"}`,
    slowmodeSet: (sec) => `SLOWMODE: ${sec}s ✅`,
    warnAdded: (num, n, limit) => `Warn ${n}/${limit} for @${num} ⚠️`,
    warnKick: (num, n) => `@${num} reached ${n} warns — removed from group ✅`,
    warnRemoved: (num, n) => `Removed 1 warn for @${num} (${n} left) ✅`,
    warnReset: "All warns reset to 0 ✅",
    warnLimitOk: (n) => `Warn limit set to: ${n} ✅`,
    warnEmpty: "No warns in this group.",
    muted: (num) => `@${num} muted ✅`,
    unmuted: (num) => `@${num} unmuted ✅`,
    banned: (num) => `@${num} banned from group ✅`,
    unbanned: (num) => `@${num} unbanned ✅`,
    badwordAdded: (w) => `Banned word added: ${w} ✅`,
    badwordRemoved: (w) => `Banned word removed: ${w} ✅`,
    badwordEmpty: "Banned words list is empty.",
    deletedMsg: "Message deleted ✅",
    antilinkWarn: "Links are not allowed in this group ❌",
    badwordWarn: "That word is not allowed in this group ❌",
    spamWarn: "Stop spamming in this group ❌",
    lockdownOn: "LOCKDOWN ON ✅ (group closed + antilink + antispam)",
    lockdownOff: "LOCKDOWN OFF ✅",
    welcomeSaved: "Welcome message saved ✅",
    goodbyeSaved: "Goodbye message saved ✅",
    defaultWelcome: "Welcome @user to @group!",
    defaultGoodbye: "Goodbye @user!",
    promoteNotice: (list) => `👑 Promoted: ${list}`,
    demoteNotice: (list) => `⬇️ Demoted: ${list}`,

    // Reminders / Votes / Games
    reminderSet: (t, msg) => `Reminder set in ${t}: ${msg} ✅`,
    reminderFire: (msg) => `⏰ REMINDER: ${msg}`,
    yesLabel: "Yes ✅",
    noLabel: "No ❌",
    guessCorrect: (n) => `🎉 Correct! (${n}) ✅`,
    guessHigher: "⬆️ Higher!",
    guessLower: "⬇️ Lower!",
    wyrList: [
      "Always tell the truth / Always lie?",
      "Live without a phone for 1 month / Live without music for 1 year?",
      "Fly in the sky / Breathe underwater?",
      "Know the future / Change the past?",
      "Have $1M today / Have $10M in 10 years?",
    ],
    truths: [
      "What is the last lie you told?",
      "Who do you admire most in this group?",
      "Have you ever had a crush on someone here?",
      "What is the craziest thing you have ever done?",
      "What is your biggest secret?",
    ],
    dares: [
      "Send a voice note singing for 10 seconds!",
      "Give a genuine compliment to the person above you.",
      "Send your funniest sticker right now.",
      "Say something nice about 3 members in the group.",
    ],

    // Owner / System
    pingReply: (ms, up) => `Pong! ${ms}ms\nUptime: ${up}`,
    statusText: (s, lang, ac, up, mem) => `Bot: ${s.botName}\nMode: ${s.mode}\nPrefix: ${s.prefix}\nLang: ${lang}\nAnticall: ${ac ? "ON" : "OFF"}\nUptime: ${up}\nRAM: ${mem} MB`,
    ownerInfo: (name, num) => `Owner: ${name}\nWhatsApp: +${num}`,
    prefixChanged: (p) => `Prefix changed to: ${p} ✅`,
    modeChanged: (m) => `Bot mode changed to: ${m} ✅`,
    nameChanged: (n) => `Bot name changed to: ${n} ✅`,
    bioChanged: "Bot bio updated ✅",
    ppChanged: "Bot profile picture updated ✅",
    ppDeleted: "Bot profile picture removed ✅",
    sudoAdded: (num) => `Sudo added: ${num} ✅`,
    sudoRemoved: (num) => `Sudo removed: ${num} ✅`,
    blocked: (num) => `User ${num} blocked ✅`,
    unblocked: (num) => `User ${num} unblocked ✅`,
    bannedUser: (num) => `Banned user: ${num} ✅`,
    unbannedUser: (num) => `Unbanned user: ${num} ✅`,
    chatBanned: "Chat muted for bot ✅",
    chatUnbanned: "Chat unmuted for bot ✅",
    premAdded: (num) => `Premium added: ${num} ✅`,
    premRemoved: (num) => `Premium removed: ${num} ✅`,
    broadcastSent: (sent, total) => `Broadcast sent to ${sent}/${total} groups ✅`,
    cacheCleared: (n) => `Cache cleared (${n} temp files removed) ✅`,
    dbReset: "Session database reset ✅",
    noLogs: "No logs yet.",

    // Media / Download
    stickerInfo: (info) => `Format: ${info.format}\nSize: ${info.width}x${info.height}\nFile: ${info.sizeKB} KB\nPages: ${info.pages}\nAlpha: ${info.hasAlpha ? "Yes" : "No"}`,
    videoNotFound: "Video not found",
    playlistEmpty: "Playlist empty",
    dlFailed: "Download failed",
    invalidLink: "Invalid link or private account",
    downloadedBy: "Downloaded by DARKLORD",
    playstoreLabel: (url) => `Play Store:\n${url}`,

    // Fun (crush, roast, compliment, fortune, ship, etc.)
    crush: "Someone who always views your status 👀",
    coupleNeed2: "The couple command only works in a group with at least 2 members.",
    shipText: (a, b, pct) => `${a} + ${b} = ${pct}% compatibility`,
    luckText: (pct) => `🍀 Your luck today: ${pct}%`,
    iqText: (n) => `🧠 IQ: ${n}`,
    rateText: (label, n) => `${label}: ${n}/10 ⭐`,
    hugPair: (a, b) => `🤗 @${a} hugged @${b}`,
    hugSolo: "🤗 *hugs*",
    slapPair: (a, b) => `👋 @${a} slapped @${b}`,
    slapSolo: "👋 *slap!*",
    roasts: [
      "Your Wi-Fi has more patience than you 😂",
      "If laziness were a sport, you'd win gold 🥇",
      "You're so slow you're late even to sleep 😴",
    ],
    compliments: [
      "You have awesome energy 🌟",
      "You're smarter than you think 💡",
      "Your presence makes this group better ✨",
    ],
    fortunes: [
      "A great surprise is waiting for you this week 🍀",
      "Stay focused — success is close 🎯",
      "Good news is coming soon 📩",
    ],
    youWord: "You",
    themWord: "Them",
    thisWord: "This",
    topLabel: "TOP",
    menuHeader: "Menu",
  },
};

function normalizeLang(code) {
  const c = String(code || "").trim().toLowerCase();
  if (["fr", "fra", "french", "francais", "français"].includes(c)) return "fr";
  if (["en", "eng", "english", "anglais", "angle"].includes(c)) return "en";
  if (["ht", "kr", "kreyol", "kreyòl", "creole", "haitian", "ayisyen"].includes(c)) return "ht";
  return null;
}

function t(lang, key, ...args) {
  const table = TRANSLATIONS[lang] || TRANSLATIONS.ht;
  const val = table[key] ?? TRANSLATIONS.ht[key];
  if (typeof val === "function") return val(...args);
  return val;
}

// Standalone per-group/per-chat lang.json helpers (compatible with flat { "groupJid": "fr" })
const DEFAULT_LANG_FILE = path.join(__dirname, "data", "lang.json");

function loadLangMap(filePath = DEFAULT_LANG_FILE) {
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!parsed || typeof parsed !== "object") return {};
    // Migrate legacy { global, chats } structure transparently
    if (parsed.chats && typeof parsed.chats === "object") {
      return { ...parsed.chats };
    }
    return parsed;
  } catch (err) {
    console.log("CMD ERROR:", err);
    return {};
  }
}

function saveLangMap(map, filePath = DEFAULT_LANG_FILE) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(map, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
    return true;
  } catch (err) {
    console.log("CMD ERROR:", err);
    return false;
  }
}

function getLang(from, filePath = DEFAULT_LANG_FILE) {
  const map = loadLangMap(filePath);
  const raw = from && typeof map[from] === "string" ? map[from] : "ht";
  const lang = normalizeLang(raw) || "ht";
  console.log("LANG:", from, lang);
  return lang;
}

function setLang(from, code, filePath = DEFAULT_LANG_FILE) {
  const norm = normalizeLang(code);
  if (!norm || !from) return null;
  const map = loadLangMap(filePath);
  map[from] = norm;
  saveLangMap(map, filePath);
  console.log("LANG:", from, norm);
  return norm;
}

module.exports = {
  LANG_LABELS,
  TRANSLATIONS,
  normalizeLang,
  t,
  getLang,
  setLang,
  loadLangMap,
  saveLangMap,
};
