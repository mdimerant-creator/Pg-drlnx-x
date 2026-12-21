const { reply } = require('../utils/style');

const mod = {
  de: async (sock, msg) => {
    const r = Math.floor(Math.random() * 6) + 1;
    return reply(sock, msg.key.remoteJid, `Résultat du dé : ${r} 🎲`);
  },
  des: async (sock, msg) => mod.de(sock, msg),
  pile: async (sock, msg) => {
    const r = Math.random() < 0.5 ? 'PILE' : 'FACE';
    return reply(sock, msg.key.remoteJid, `Résultat : ${r}`);
  },
  pfc: async (sock, msg, args) => {
    const c = ['pierre','feuille','ciseaux'];
    const bot = c[Math.floor(Math.random() * 3)];
    const joueur = (args[0] || 'pierre').toLowerCase();
    let g = 'Égalité';
    if (joueur === 'pierre' && bot === 'ciseaux') g = 'Tu gagnes';
    if (joueur === 'feuille' && bot === 'pierre') g = 'Tu gagnes';
    if (joueur === 'ciseaux' && bot === 'feuille') g = 'Tu gagnes';
    if (joueur !== bot && g === 'Égalité') g = 'Tu perds';
    return reply(sock, msg.key.remoteJid, `Toi : ${joueur}\nBot : ${bot}\n${g}`);
  },
  roulette: async (sock, msg) => {
    const b = Math.floor(Math.random() * 6) + 1;
    return reply(sock, msg.key.remoteJid, b === 1 ? 'BANG ! Tu es mort' : 'Clic. Tu survis');
  },
  machine: async (sock, msg) => {
    const s = ['🍒','🍋','🍊','🍇','💎','7️⃣'];
    const r = [0,1,2].map(() => s[Math.floor(Math.random() * 6)]);
    const gain = r[0] === r[1] && r[1] === r[2] ? 100 : 0;
    return reply(sock, msg.key.remoteJid, `${r.join(' | ')}\n${gain ? 'Gain : 100' : 'Perdu'}`);
  },
  loterie: async (sock, msg) => {
    const n = Math.floor(Math.random() * 100) + 1;
    return reply(sock, msg.key.remoteJid, `Numéro : ${n}`);
  },
  nombre: async (sock, msg) => {
    const n = Math.floor(Math.random() * 100) + 1;
    return reply(sock, msg.key.remoteJid, `Devine un nombre entre 1 et 100 (réponds .guess <nombre>)`);
  },
  guess: async (sock, msg, args) => {
    const g = parseInt(args[0]);
    if (!g) return reply(sock, msg.key.remoteJid, 'Usage : .guess <nombre> ❌');
    return reply(sock, msg.key.remoteJid, `Tu as proposé ${g}`);
  },
  classement: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Aucun joueur pour le moment'),
  quiz: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Question : Quelle est la capitale de la France ? Réponds .quiz Paris'),
  trivia: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Trivia : 2 + 2 = ?'),
  devinette: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Devinette : Plus on en prend, plus on en laisse. Qui suis-je ? (réponse : les pas)'),
  enigme: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Énigme : Je parle sans bouche...'),
  pendu: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Partie de pendu non implémentée en détail'),
  morpion: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Morpion : tape .morpion pour commencer'),
  mot: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Jeu de mot : devine le mot'),
  charade: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Charade : mon premier est...'),
  blaguejeu: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Blague : Pourquoi les plongeurs plongent-ils toujours en arrière ?'),
  action: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Action : fais 10 pompes'),
  verite: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Vérité : ton plus grand secret ?'),
  defi: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Défi : envoie un emoji au hasard'),
  cartes: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Jeu de cartes non implémenté'),
  blackjack: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Blackjack non implémenté'),
  poker: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Poker non implémenté'),
  grattage: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Grattage : tu as gagné 0€'),
  course: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Course : tape .course pour participer'),
  combat: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Combat : mentionne un adversaire'),
  duel: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Duel : mentionne un adversaire'),
  tournoi: async (sock, msg) => reply(sock, msg.key.remoteJid, 'Tournoi : en attente de participants')
};

module.exports = mod;
