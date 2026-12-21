const fs = require('fs');
const path = require('path');

const IMAGES = ['small_menu1.jpg', 'small_menu2.jpg', 'small_menu3.jpg', 'small_menu4.jpg', 'small_menu5.jpg'];
let lastImageIndex = -1;

const GROUPES = {
  dl: {
    titre: 'TÉLÉCHARGEMENT',
    cmds: ['dlvideo','dlaudio','dlimage','dltiktok','dlyt','dlfb','dlig','dltwitter','dlspotify','dlsoundcloud','dlmediafire','dlmega','dlgoogledrive','dldropbox','dlreddit','dlpinterest','dllinkedin','dlsnapchat','dltelegram','dldiscord','dltwitch','dlkick','dlyoutube','dlytmusic','dlytshort','dlfbvideo','dlfbimage','dligvideo','dltiktokaudio','dltiktokimage','dltwittervideo','dltwitterimage','dlspotifytrack','dlsoundcloudtrack','dlmediafirefile','dlmegafile','dlgdrivefile','dldropboxfile','dlredditvideo','dlpinterestimage']
  },
  ia: {
    titre: 'IA',
    cmds: ['ia','chatgpt','imagine','dalle','gpt','ask','question','repond','traduis','resume','explique','code','debug','corrige','ameliorer','generer','story','poeme','chanson','blague','citation','conseil','recette','itineraire','plan','strategie','analyse','compare','recommande','suggest']
  },
  jeux: {
    titre: 'JEUX',
    cmds: ['de','pile','morpion','pfc','guess','nombre','mot','pendu','quiz','trivia','devinette','enigme','charade','blaguejeu','action','verite','defi','roulette','des','cartes','blackjack','poker','machine','loterie','grattage','course','combat','duel','tournoi','classement']
  },
  groupe: {
    titre: 'GROUPE',
    cmds: ['purgeall','kick','add','promote','demote','tagall','hidetag','linkgroup','revoke','setdesc','setname','setphoto','pin','unpin','mute','unmute','warn','unwarn','warnings','antilink','antispam','antitoxic','welcome','goodbye','rules','setrules','info','admin','listadmin','listmember']
  },
  outils: {
    titre: 'OUTILS',
    cmds: ['ping','uptime','speed','info','id','profile','pp','sticker','toimg','tomp3','tovn','toaudio','totext','ocr','qrcode','barcode','calc','convert','base64','hex','md5','sha256','random','timestamp','date','heure','fuseau','meteo','traduire']
  },
  infos: {
    titre: 'INFOS',
    cmds: ['wiki','definition','synonyme','antonyme','conjugaison','orthographe','grammaire','citation','proverbe','histoire','geographie','science','maths','physique','chimie','biologie','informatique','economie','politique','culture']
  },
  musique: {
    titre: 'MUSIQUE',
    cmds: ['play','pause','skip','stop','queue','volume','paroles','lyrics','chanson','artiste','album','playlist','radio','top','nouveaute','genre','instrumental','karaoke','remix','cover']
  },
  economie: {
    titre: 'ÉCONOMIE',
    cmds: ['balance','solde','daily','work','travail','bank','banque','deposit','deposer','withdraw','retirer','transfer','transferer','riche','classement','shop','boutique','buy','acheter','inventory','inventaire']
  },
  proprietaire: {
    titre: 'PROPRIÉTAIRE',
    cmds: ['owner','proprietaire','admin','broadcast','ban','unban','restart','shutdown','eval','exec','setprefix','setnamebot','setppbot','autoread','autotyping','public','private','maintenance','backup','restore']
  },
  divers: {
    titre: 'DIVERS',
    cmds: ['help','aide','about','version','contact','don','support','feedback','bug','report','changelog','update','news','status','health','debug','profil','info','ping2']
  },
  anime: {
    titre: 'ANIMÉ',
    cmds: ['picanime','waifu','anime','neko','shinobu','megumin','bully','cuddle','hug','kiss','pat','smug','bonk']
  },
  religion: {
    titre: 'RELIGION',
    cmds: ['bible','verset','coran','hadith','priere','jeune','aumone','saint','evangile','psaume']
  },
  sport: {
    titre: 'SPORT',
    cmds: ['foot','basket','tennis','rugby','boxe','mma','cyclisme','natation','athletisme','score']
  },
  sante: {
    titre: 'SANTÉ',
    cmds: ['sante','medecin','symptome','remede','vitamine','calorie','imc','sommeil','stress','hydratation']
  },
  ecole: {
    titre: 'ÉCOLE',
    cmds: ['cours','exercice','devoir','examen','math','francais','anglais','histoire','geo','philo']
  },
  cuisine: {
    titre: 'CUISINE',
    cmds: ['recette','cuisine','plat','dessert','boisson','ingredient','cuisson','epice','sauce','gouter']
  },
  voyage: {
    titre: 'VOYAGE',
    cmds: ['voyage','hotel','vol','train','bus','taxi','itineraire','bagage','visa','passeport']
  }
};

function cadreSimple(titre, lignes) {
  const NL = String.fromCharCode(10);
  const haut = '*╔▬▬▭▬▬▭▬▭▬▬▬❉*';
  const basLong = '*╚▬▬▭▬▬▭▬▬▭▬▭▬▬▬❉*';
  const sep = '*╠▬▬▭▬▬▭▬▭▬▬▬❉*';
  let t = haut + NL + '*║       ✦' + titre + '✦*' + NL + sep + NL;
  for (let i = 0; i < lignes.length; i++) {
    t += '*║ ❖ ' + lignes[i] + '*' + NL;
  }
  t += basLong;
  return t;
}

function construireMenuPrincipal() {
  const NL = String.fromCharCode(10);
  const haut = '*╔▬▬▭▬▬▭▬▭▬▬▬❉*';
  const bas = '*╚▬▬▭▬▬▭▬▭▬▬▬❉*';
  const basLong = '*╚▬▬▭▬▬▭▬▬▭▬▭▬▬▬❉*';
  const sep = '*╠▬▬▭▬▬▭▬▭▬▬▬❉*';
  const pied = '*━━━    DRLNX - X    ━━❉*';

  let t = haut + NL + '*║*  𝕸𝕰𝕹𝖀 𝕻𝕽𝕴𝕹𝕮𝕴𝕻𝕬𝕷  ' + NL + bas + NL;

  t += NL + haut + NL + '*║       ✦ DRLNX - X ✦*' + NL + sep + NL;
  t += '*║ ❖ VERSION : V2.0*' + NL;
  t += '*║ ❖ STATUS : ONLINE*' + NL;
  t += '*║ ❖ COMMANDS : 300*' + NL;
  t += '*║ ❖ PREFIX : .*' + NL;
  t += basLong + NL;

  t += NL + haut + NL + '*║       ✦ GROUPES ✦*' + NL + sep + NL;
  const cles = Object.keys(GROUPES);
  for (let i = 0; i < cles.length; i++) {
    t += '*║ ❖ .' + cles[i] + '*' + NL;
  }
  t += basLong + NL;

  t += NL + pied;
  return t;
}

async function envoyerAvecPhoto(sock, jid, texte, logPrefix) {
  let idx = Math.floor(Math.random() * IMAGES.length);
  if (IMAGES.length > 1 && idx === lastImageIndex) {
    idx = (idx + 1 + Math.floor(Math.random() * (IMAGES.length - 1))) % IMAGES.length;
  }
  lastImageIndex = idx;
  const random = IMAGES[idx];
  const cheminPhoto = path.join(__dirname, '..', 'assets', 'aetherion', random);
  console.log('>>> [' + logPrefix + '] Foto:', cheminPhoto, 'Existe:', fs.existsSync(cheminPhoto));

  try {
    if (fs.existsSync(cheminPhoto)) {
      const buf = fs.readFileSync(cheminPhoto);
      console.log('>>> [' + logPrefix + '] Buffer:', buf.length, 'bytes — voye kounye a...');
      await sock.sendMessage(jid, {
        image: buf,
        caption: texte
      });
      console.log('>>> [' + logPrefix + '] ✅ Image+caption REUSSI');
      return;
    }
  } catch (e) {
    console.log('>>> [' + logPrefix + '] ❌ ERÈ:', e.message);
  }
  await sock.sendMessage(jid, { text: texte });
  console.log('>>> [' + logPrefix + '] Voye tèks sèlman');
}

const mod = {
  menu: async (sock, msg) => {
    await envoyerAvecPhoto(sock, msg.key.remoteJid, construireMenuPrincipal(), 'MENU');
  },
  help: async (sock, msg) => {
    await envoyerAvecPhoto(sock, msg.key.remoteJid, construireMenuPrincipal(), 'HELP');
  },
  aide: async (sock, msg) => {
    await envoyerAvecPhoto(sock, msg.key.remoteJid, construireMenuPrincipal(), 'AIDE');
  }
};

for (const cle of Object.keys(GROUPES)) {
  mod[cle] = async (sock, msg) => {
    const g = GROUPES[cle];
    const lignes = g.cmds.map(c => '.' + c);
    const texte = cadreSimple(g.titre, lignes) + String.fromCharCode(10) + String.fromCharCode(10) + '*━━━    DRLNX - X    ━━❉*';
    await envoyerAvecPhoto(sock, msg.key.remoteJid, texte, 'GROUPE ' + cle.toUpperCase());
  };
}

module.exports = mod;
