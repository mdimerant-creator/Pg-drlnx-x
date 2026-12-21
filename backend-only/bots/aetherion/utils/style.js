// utils/style.js — Style DRLNX - X (font futuriste 𝕯𝕽𝕷𝕹𝖃 - 𝖃)
const FRAKTUR_MAP = {
  'A':'𝕬','B':'𝕭','C':'𝕮','D':'𝕯','E':'𝕰','F':'𝕱','G':'𝕲','H':'𝕳','I':'𝕴','J':'𝕵',
  'K':'𝕶','L':'𝕷','M':'𝕸','N':'𝕹','O':'𝕺','P':'𝕻','Q':'𝕼','R':'𝕽','S':'𝕾','T':'𝕿',
  'U':'𝖀','V':'𝖁','W':'𝖂','X':'𝖃','Y':'𝖄','Z':'𝖅',
  'a':'𝖆','b':'𝖇','c':'𝖈','d':'𝖉','e':'𝖊','f':'𝖋','g':'𝖌','h':'𝖍','i':'𝖎','j':'𝖏',
  'k':'𝖐','l':'𝖑','m':'𝖒','n':'𝖓','o':'𝖔','p':'𝖕','q':'𝖖','r':'𝖗','s':'𝖘','t':'𝖙',
  'u':'𝖚','v':'𝖛','w':'𝖜','x':'𝖝','y':'𝖞','z':'𝖟',
  '0':'𝟬','1':'𝟭','2':'𝟮','3':'𝟯','4':'𝟰','5':'𝟱','6':'𝟲','7':'𝟳','8':'𝟴','9':'𝟵',
  'é':'é','è':'è','ê':'ê','à':'à','ç':'ç','ù':'ù','ô':'ô','î':'î','ï':'ï','É':'É','È':'È'
};

const NOM_BOT = '𝕯𝕽𝕷𝕹𝖃 - 𝖃';

// Konvèti tout tèks an font stilize 𝕯𝕽𝕷𝕹𝖃 - 𝖃
function styleText(texte) {
  return String(texte || '').split('').map(c => FRAKTUR_MAP[c] || c).join('');
}

// Kad inik la — tout mesaj bot la soti isit la
function formatReply(texte) {
  const NL = String.fromCharCode(10);
  const lignes = String(texte || '').split(NL);
  let corps = '';
  for (let i = 0; i < lignes.length; i++) {
    if (lignes[i].trim() === '') continue;
    const ligneStyle = styleText(lignes[i]);
    corps += '║ ⌬ ' + ligneStyle + NL;
  }
  return (
    '▰▰▰▰▰▰▰▰▰▰▰▰▰▰▰' + NL +
    '            〔 ' + NOM_BOT + ' 〕' + NL +
    '▱▱▱▱▱▱▱▱▱▱▱▱▱▱▱' + NL +
    corps +
    '⊰━━━━   ' + NOM_BOT + '    ━━━━⊱'
  );
}

function reply(sock, jid, texte) {
  return sock.sendMessage(jid, { text: formatReply(texte) });
}

// Fonksyon ansyen yo (pou lòt fichye ki poko modifye yo pa kraze)
function fraktur(t){ return styleText(t); }
function cadre(titre, contenu){ return formatReply(titre + String.fromCharCode(10) + contenu); }
function succes(t){ return formatReply(t + ' ✅'); }
function erreur(t){ return formatReply(t + ' ❌'); }
function recherche(t){ return formatReply(t); }
function trouve(t){ return formatReply(t); }

module.exports = { NOM_BOT, styleText, formatReply, reply, fraktur, cadre, succes, erreur, recherche, trouve };
