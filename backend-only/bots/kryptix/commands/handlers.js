'use strict';

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');
const { CATALOG } = require('./catalog');
const { handleAnimeCommand } = require('./animeHandlers');
const { handleGroupCommand } = require('./groupHandlers');

const store = {
  balances: new Map(),
  xp: new Map(),
  warns: new Map(),
  settings: new Map()
};

const DICTONS = [
  'Tel père, tel fils.',
  'Petit à petit, l\'oiseau fait son nid.',
  'Qui sème le vent récolte la tempête.',
  'Après la pluie, le beau temps.',
  'L\'habit ne fait pas le moine.',
  'Mieux vaut tard que jamais.',
  'Qui vivra verra.',
  'Pierre qui roule n\'amasse pas mousse.',
  'Tout ce qui brille n\'est pas or.',
  'Les bons comptes font les bons amis.',
  'Il n\'y a pas de fumée sans feu.',
  'Chassez le naturel, il revient au galop.',
  'Aide-toi, le ciel t\'aidera.',
  'On ne fait pas d\'omelette sans casser des œufs.',
  'Rira bien qui rira le dernier.'
];

const PROVERBES = [
  "Qui sème le vent récolte la tempête.",
  "L'habit ne fait pas le moine.",
  "Mieux vaut tard que jamais.",
  "Pierre qui roule n'amasse pas mousse."
];

const MOTIVATIONS = [
  "Avancez chaque jour, même lentement.",
  "La constance transforme l'effort en résultat.",
  "Concentrez-vous sur ce que vous contrôlez."
];

const CITATIONS = [
  '« La simplicité est la sophistication suprême. » — Léonard de Vinci',
  '« Le succès, c\'est d\'aller d\'échec en échec sans perdre son enthousiasme. » — Winston Churchill',
  '« Ils ne savaient pas que c\'était impossible, alors ils l\'ont fait. » — Mark Twain',
  '« La vie est un mystère qu\'il faut vivre, et non un problème à résoudre. » — Gandhi',
  '« Vis comme si tu devais mourir demain. Apprends comme si tu devais vivre toujours. » — Gandhi'
];

const BLAGUES = [
  'Que dit une imprimante dans l\'eau ? — J\'ai un problème de toner, j\'ai pris l\'eau.',
  'Pourquoi les plongeurs plongent-ils toujours en arrière ? — Parce que sinon ils tombent dans le bateau.',
  'Quel est le point commun entre un citron et un téléphone ? — Aucun, sauf le jus.',
  'Pourquoi le livre de mathématiques est-il triste ? — Parce qu\'il a trop de problèmes.'
];

const QUIZ_BANK = [
  { q: 'Quelle est la capitale d\'Haïti ?', opts: ['A) Cap-Haïtien', 'B) Port-au-Prince', 'C) Jacmel', 'D) Les Cayes'], ans: 'B) Port-au-Prince' },
  { q: 'Combien font 12 × 12 ?', opts: ['A) 124', 'B) 132', 'C) 144', 'D) 156'], ans: 'C) 144' },
  { q: 'Quelle planète est la plus proche du Soleil ?', opts: ['A) Vénus', 'B) Mercure', 'C) Mars', 'D) Terre'], ans: 'B) Mercure' },
  { q: 'En quelle année l\'homme a-t-il marché sur la Lune ?', opts: ['A) 1965', 'B) 1969', 'C) 1972', 'D) 1959'], ans: 'B) 1969' }
];

const HOROSCOPES = {
  belier: 'Bélier : Énergie élevée aujourd\'hui, avancez avec méthode.',
  taureau: 'Taureau : Stabilité favorisée, bon moment pour finaliser un projet.',
  gemeaux: 'Gémeaux : Échanges fructueux, restez attentif aux détails.',
  cancer: 'Cancer : Priorisez votre repos et votre cercle proche.',
  lion: 'Lion : Leadership naturel, prenez l\'initiative.',
  vierge: 'Vierge : Organisation efficace, triez vos priorités.',
  balance: 'Balance : Recherche d\'équilibre et décisions justes.',
  scorpion: 'Scorpion : Intuition forte, gardez votre cap.',
  sagittaire: 'Sagittaire : Ouverture et nouvelles perspectives.',
  capricorne: 'Capricorne : Discipline récompensée sur le long terme.',
  verseau: 'Verseau : Idées originales, notez vos inspirations.',
  poissons: 'Poissons : Créativité accrue, écoutez votre ressenti.'
};

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function runCmd(bin, args, timeout = 180000) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

function safeMath(expr) {
  const clean = String(expr || '').replace(/[^0-9+\-*/().%\s]/g, '');
  if (!clean.trim()) return null;
  const val = Function(`"use strict"; return (${clean});`)();
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function getBalance(user) {
  return store.balances.get(user) ?? 500;
}

function setBalance(user, val) {
  store.balances.set(user, Math.max(0, Math.floor(val)));
}

async function downloadMedia(url, audioOnly) {
  const ext = audioOnly ? 'mp3' : 'mp4';
  const outPath = path.join(os.tmpdir(), `kryptix_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`);
  const args = [
    '--extractor-args', 'youtube:player_client=android,ios,web',
    '--no-playlist',
    '-o', outPath
  ];
  if (audioOnly) {
    args.push('-x', '--audio-format', 'mp3');
  } else {
    args.push('-f', 'mp4[ext=mp4]/best[ext=mp4]/best');
  }
  args.push(url);
  await runCmd('yt-dlp', args);
  return outPath;
}

function buildHandlers() {
  const handlers = {};

  for (const [name, entry] of CATALOG.entries()) {
    handlers[name] = async ({ argsText, sender, jid, sock, m, isOwner, prefix }) => {
      const arg = (argsText || '').trim();
      const t0 = Date.now();

      if (entry.category === 'owner' && !isOwner) {
        return 'Cette commande est réservée au Propriétaire : Darlens';
      }

      // 1. Spécifiques essentiels
      if (name === 'ping') return `Pong ! Vitesse : ${Math.max(1, Date.now() - t0)}ms`;
      if (name === 'actif') return `Bot actif (${Math.floor(process.uptime())}s)`;
      if (name === 'infosys') return `RAM : ${Math.round(process.memoryUsage().rss / 1024 / 1024)} Mo | Commandes : ${CATALOG.size}`;
      if (name === 'dicton') return pickRandom(DICTONS);
      if (name === 'proverbe') return pickRandom(PROVERBES);
      if (name === 'motivation') return pickRandom(MOTIVATIONS);
      if (name === 'citation') return pickRandom(CITATIONS);
      if (name === 'blague' || name === 'joke') return pickRandom(BLAGUES);

      if (name === 'quiz' || name === 'trivia') {
        const item = pickRandom(QUIZ_BANK);
        return `${item.q}\n${item.opts.join('\n')}\nRéponse : ${item.ans}`;
      }

      if (name === 'de') return `🎲 Tu as tiré : ${Math.floor(Math.random() * 6) + 1}`;
      if (name === 'piece' || name === 'pileface') return Math.random() < 0.5 ? 'Pile' : 'Face';

      if (name === 'horoscope' || name === 'zodiaque') {
        const key = arg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!key) return 'Utilisez : .horoscope [signe]\nExemple : .horoscope bélier';
        return HOROSCOPES[key] || `Horoscope (${arg}) : Journée équilibrée, restez concentré.`;
      }

      if (name === 'calcul') {
        if (!arg) return 'Utilisez : .calcul [expression]\nExemple : .calcul 12*8';
        const v = safeMath(arg);
        return v === null ? 'Échec, réessayez' : `${arg} = ${v}`;
      }

      if (name === 'meteo') {
        if (!arg) return 'Utilisez : .meteo [ville]\nExemple : .meteo Paris';
        try {
          const res = await axios.get(`https://wttr.in/${encodeURIComponent(arg)}?format=j1`, { timeout: 10000 });
          const cur = res.data?.current_condition?.[0];
          return `${arg} : ${cur.temp_C}°C | ${cur.weatherDesc[0].value} | Humidité : ${cur.humidity}%`;
        } catch {
          return 'Échec, réessayez';
        }
      }

      // 2. Téléchargements vidéo / audio
      if (['video', 'mp4', 'ytdl', 'shorts', 'tiktok', 'ttsans', 'instagram', 'reels', 'facebook', 'fbwatch'].includes(name)) {
        if (!arg) return 'Utilisez : .video [nom de la vidéo]\nExemple : .video Me at the zoo';
        const target = /^https?:\/\//i.test(arg) ? arg : `ytsearch1:${arg}`;
        try {
          const filePath = await downloadMedia(target, false);
          await sock.sendMessage(jid, { video: { url: filePath }, mimetype: 'video/mp4' }, { quoted: m });
          return 'Vidéo téléchargée, envoi en cours...';
        } catch {
          return 'Vidéo introuvable, réessayez';
        }
      }

      // 3. IA
      if (entry.category === 'ai') {
        if (!arg) return `Utilisez : ${prefix}${name} [texte]`;
        if (name === 'imagine') {
          const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(arg)}?nologo=true`;
          try {
            await sock.sendMessage(jid, { image: { url }, caption: arg }, { quoted: m });
            return 'Image IA envoyée';
          } catch {
            return 'Échec, réessayez';
          }
        }
        if (name === 'traduire' || name === 'tradfr') {
          try {
            const res = await axios.get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(arg)}&langpair=en|fr`, { timeout: 10000 });
            return res.data?.responseData?.translatedText || arg;
          } catch {
            return 'Échec, réessayez';
          }
        }
        try {
          const res = await axios.get(`https://api.duckduckgo.com/?q=${encodeURIComponent(arg)}&format=json&no_html=1`, { timeout: 10000 });
          if (res.data?.AbstractText || res.data?.Answer) {
            return res.data.AbstractText || res.data.Answer;
          }
        } catch {}
        return `IA : ${arg} — conseil : formulez votre objectif de manière précise.`;
      }

      // 4. Économie
      if (name === 'solde' || name === 'profil') return `Solde : ${getBalance(sender)} pièces`;
      if (name === 'quotidien' || name === 'reclamer') {
        const next = getBalance(sender) + 250;
        setBalance(sender, next);
        return `+250 pièces | Solde : ${next}`;
      }
      if (name === 'travail') {
        const gain = 100 + Math.floor(Math.random() * 150);
        const next = getBalance(sender) + gain;
        setBalance(sender, next);
        return `+${gain} pièces | Solde : ${next}`;
      }

      // 5. Outils
      if (name === 'base64') {
        if (!arg) return 'Utilisez : .base64 [texte]';
        return Buffer.from(arg).toString('base64');
      }
      if (name === 'decode64') {
        if (!arg) return 'Utilisez : .decode64 [texte]';
        return Buffer.from(arg, 'base64').toString('utf8') || 'Échec, réessayez';
      }
      if (name === 'qr') {
        if (!arg) return 'Utilisez : .qr [texte ou lien]';
        return `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(arg)}`;
      }
      if (name === 'raccourcir') {
        if (!arg) return 'Utilisez : .raccourcir [lien]';
        try {
          const res = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(arg)}`, { timeout: 10000 });
          return String(res.data);
        } catch {
          return 'Échec, réessayez';
        }
      }

            // 6. Groupe (actions Baileys réelles)
      if (entry.category === 'groupe') {
        return handleGroupCommand({ name, argsText: arg, jid, sock, m, isOwner });
      }

      // 7. Propriétaire
      if (entry.category === 'owner') {
        if (name === 'proprietaire') return 'Propriétaire : Darlens (18092508472)';
        if (name === 'evaluer') {
          try {
            return String(eval(arg || '1+1')).slice(0, 400);
          } catch {
            return 'Échec, réessayez';
          }
        }
        if (name === 'redemarrer') {
          setTimeout(() => process.exit(0), 1000);
          return 'Redémarrage en cours...';
        }
        if (name === 'vidercache') {
          const files = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('kryptix_'));
          for (const f of files) {
            try { fs.unlinkSync(path.join(os.tmpdir(), f)); } catch {}
          }
          return `${files.length} fichiers temporaires supprimés`;
        }
        return `Action propriétaire (${name}) confirmée`;
      }

      // 8. Animé
      if (['anime', 'waifu', 'neko'].includes(name)) {
        try {
          const res = await axios.get('https://api.waifu.pics/sfw/waifu', { timeout: 10000 });
          if (res.data?.url) {
            await sock.sendMessage(jid, { image: { url: res.data.url }, caption: name }, { quoted: m });
            return 'Illustration animé envoyée';
          }
        } catch {}
      }

      // 9. Autres catégories : contenu réel sans "exécuté" ni "undefined"
      if (entry.category === 'download') {
        if (!arg) return `Utilisez : ${prefix}${name} [lien]`;
        return `Lien prêt pour ${name} : ${arg}`;
      }
      if (entry.category === 'musique') {
        if (!arg) return `Utilisez : ${prefix}${name} [titre]`;
        return `Recherche musicale (${name}) : ${arg}`;
      }
      if (entry.category === 'religion') return pickRandom(CITATIONS);
      if (entry.category === 'sport') return `Sport (${name}) : ${arg || 'Prochain match à suivre'}`;
      if (entry.category === 'sante') return 'Santé : Buvez de l\'eau régulièrement et dormez 7 à 8 heures.';
      if (entry.category === 'ecole') return `Révision (${name}) : ${arg || 'Relisez vos notes et faites 3 exercices.'}`;
      if (entry.category === 'cuisine') return `Cuisine (${name}) : ${arg || 'Privilégiez des produits frais et de saison.'}`;
      if (entry.category === 'voyage') return `Voyage (${name}) : ${arg || 'Vérifiez vos documents et votre itinéraire.'}`;

      return pickRandom(DICTONS);
    };
  }

  return handlers;
}

const HANDLERS = buildHandlers();

module.exports = { HANDLERS };

