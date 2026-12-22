'use strict';

const { register } = require('../lib/registry');
const { pick, cleanNum, getTargetJid, reply, seededIndex } = require('../lib/i18n_cmd');

function reg(name, desc, run) {
  register({ name, category: 'FUN', desc, run });
}

const choose = (arr) => arr[Math.floor(Math.random() * arr.length)];
const pct = (seed) => (seed ? (seededIndex(seed + new Date().toISOString().slice(0, 10), 101)) : Math.floor(Math.random() * 101));

// ─── Classic Interactive Games ───
reg('8ball', 'Poze boul majik la yon kesyon', async (sock, jid, msg, args) => {
  const ans = pick(jid,
    ['✅ Wi, san dout!', '🔥 Trè pwobab!', '🤔 Petèt pita.', '❌ Pa konte sou sa.', '✨ Tout siy yo di WI!', '⏳ Mande ankò pita.'],
    ['✅ Oui, sans doute !', '🔥 Très probable !', '🤔 Peut-être plus tard.', '❌ Ne compte pas dessus.', '✨ Tous les signes disent OUI !', '⏳ Redemande plus tard.'],
    ['✅ Yes, definitely!', '🔥 Very likely!', '🤔 Ask again later.', '❌ Don\'t count on it.', '✨ All signs say YES!', '⏳ Outlook hazy.']
  );
  await reply(sock, jid, msg, '8BALL', `${args.length ? `❓ ${args.join(' ')}\n` : ''}🎱 ${choose(ans)}`);
});

reg('coin', 'Lanse yon pyès monnen (pil / fas)', async (sock, jid, msg) => {
  const r = Math.random() < 0.5;
  await reply(sock, jid, msg, 'COIN', pick(jid, r ? '🪙 *PIL*!' : '🪙 *FAS*!', r ? '🪙 *PILE* !' : '🪙 *FACE* !', r ? '🪙 *HEADS*!' : '🪙 *TAILS*!'));
});

reg('dice', 'Woule yon de (1-6)', async (sock, jid, msg) => {
  const n = 1 + Math.floor(Math.random() * 6);
  await reply(sock, jid, msg, 'DICE', `🎲 *${n}*`);
});

reg('rps', 'Jwèt Wòch / Papye / Sizo', async (sock, jid, msg, args) => {
  const raw = (args[0] || '').toLowerCase();
  const map = { woch: 'rock', rock: 'rock', pierre: 'rock', papye: 'paper', paper: 'paper', papier: 'paper', sizo: 'scissors', scissors: 'scissors', ciseaux: 'scissors' };
  const user = map[raw];
  if (!user) return reply(sock, jid, msg, 'RPS', pick(jid, 'Itilize : .rps woch | papye | sizo', 'Usage : .rps pierre | papier | ciseaux', 'Usage : .rps rock | paper | scissors'));
  const bot = choose(['rock', 'paper', 'scissors']);
  const icon = { rock: '🪨', paper: '📄', scissors: '✂️' };
  const win = (user === 'rock' && bot === 'scissors') || (user === 'paper' && bot === 'rock') || (user === 'scissors' && bot === 'paper');
  const res = user === bot ? pick(jid, '🤝 Egalite!', '🤝 Égalité !', '🤝 Draw!') : win ? pick(jid, '🏆 Ou GENYEN!', '🏆 Tu GAGNES !', '🏆 You WIN!') : pick(jid, '😢 Bot la genyen!', '😢 Le bot gagne !', '😢 Bot wins!');
  await reply(sock, jid, msg, 'RPS', `${icon[user]} vs ${icon[bot]}\n${res}`);
});

reg('slot', 'Machin a sou (jackpot!)', async (sock, jid, msg) => {
  const syms = ['💎', '🍒', '🍋', '👑', '🔥', '7️⃣'];
  const a = choose(syms), b = choose(syms), c = choose(syms);
  const win = a === b && b === c;
  const pair = a === b || b === c || a === c;
  const txt = win ? pick(jid, '🎉 JACKPOT!!', '🎉 JACKPOT !!', '🎉 JACKPOT!!') : pair ? pick(jid, '✨ Prèske! 2 menm!', '✨ Presque ! 2 identiques !', '✨ Close! 2 matched!') : pick(jid, '🔄 Eseye ankò!', '🔄 Réessaie !', '🔄 Try again!');
  await reply(sock, jid, msg, 'SLOT', `[ ${a} | ${b} | ${c} ]\n${txt}`);
});

reg('roulette', 'Woulèt ris (chans oswa boom!)', async (sock, jid, msg) => {
  const boom = Math.random() < 0.25;
  await reply(sock, jid, msg, 'ROULETTE', boom ? pick(jid, '💥 BOOM! Ou pèdi tou sa a!', '💥 BOOM ! Perdu !', '💥 BOOM! You got hit!') : pick(jid, '😅 *CLIC!* Ou sove!', '😅 *CLIC !* Sauvé !', '😅 *CLICK!* You survived!'));
});

reg('guess', 'Devine yon chif ant 1 ak 10', async (sock, jid, msg, args) => {
  const g = Number(args[0]);
  if (!g || g < 1 || g > 10) return reply(sock, jid, msg, 'GUESS', pick(jid, 'Itilize : .guess <1-10>', 'Usage : .guess <1-10>', 'Usage : .guess <1-10>'));
  const target = 1 + Math.floor(Math.random() * 10);
  await reply(sock, jid, msg, 'GUESS', g === target ? pick(jid, `🎯 BRAVO! Chif la te *${target}*!`, `🎯 BRAVO ! C'était *${target}* !`, `🎯 SPOT ON! It was *${target}*!`) : pick(jid, `❌ Chif ou : ${g} | Repons : *${target}*`, `❌ Ton choix : ${g} | Réponse : *${target}*`, `❌ Your guess: ${g} | Answer: *${target}*`));
});

reg('gamefun', 'Mini-jwèt / defi rapid', async (sock, jid, msg) => {
  const list = pick(jid,
    ['🎯 Ekri 5 fwi ak lèt M nan 15 segond!', '⚡ Voye dènye emoji ou te itilize a!', '🧠 Ki kapital Japon? (Reponn vit!)'],
    ['🎯 Cite 5 fruits commençant par M en 15s !', '⚡ Envoie ton dernier emoji utilisé !', '🧠 Quelle est la capitale du Japon ?'],
    ['🎯 Name 5 fruits starting with M in 15s!', '⚡ Send your most recent emoji!', '🧠 What is the capital of Japan?']
  );
  await reply(sock, jid, msg, 'GAMEFUN', choose(list));
});

// ─── Jokes / Quotes / Truth & Dare / Roasts ───
const LIST_CMDS = {
  joke: {
    ht: ['😂 Poukisa poul la travèse lari a? Pou l al lòt bò a!', '😂 Tèt mwen cho jodi a — m bliye modpas WiFi mwen menm!'],
    fr: ['😂 Que dit une imprimante dans l\'eau ? J\'ai papier !', '😂 Pourquoi les plongeurs plongent en arrière ? Sinon ils tombent dans le bateau !'],
    en: ['😂 Why don\'t skeletons fight? They don\'t have the guts!', '😂 I told my WiFi I loved it — it disconnected.']
  },
  joker: {
    ht: ['🃏 "Poukisa ou serye konsa?" — Ou ka sèlman souri lè lavi fè ou sezi!'],
    fr: ['🃏 "Pourquoi tant de sérieux ?" — Souris, le chaos a du style !'],
    en: ['🃏 "Why so serious?" — Smile, chaos has style!']
  },
  truth: {
    ht: ['🎭 *VERITE :* Ki pi gwo sekrè ou poko janm di nan gwoup la?', '🎭 *VERITE :* Ki dènye moun ou te panse a jodi a?'],
    fr: ['🎭 *VÉRITÉ :* Quel est ton plus grand secret ?', '🎭 *VÉRITÉ :* À qui as-tu pensé en dernier aujourd\'hui ?'],
    en: ['🎭 *TRUTH:* What is your biggest secret?', '🎭 *TRUTH:* Who was the last person on your mind today?']
  },
  dare: {
    ht: ['🔥 *DEFI :* Mete yon nòt vwa k ap chante pandan 10 segond!', '🔥 *DEFI :* Di yon bagay janti pou 3yèm moun nan lis kontak ou!'],
    fr: ['🔥 *ACTION :* Envoie un vocal en chantant 10 secondes !', '🔥 *ACTION :* Fais un compliment à la 3e personne du groupe !'],
    en: ['🔥 *DARE:* Send a 10-second singing voice note!', '🔥 *DARE:* Compliment the 3rd person in this chat!']
  },
  roast: {
    ht: ['🔥 Ou tèlman dousman, menm lè w ap tape "hi", batri a desann 5%!'],
    fr: ['🔥 T\'es tellement lent que même ton WiFi te double !'],
    en: ['🔥 You\'re so slow even autocorrect gave up waiting!']
  },
  compliment: {
    ht: ['💖 Enèji ou bèl anpil, ou pote limyè kote w pase!'],
    fr: ['💖 Ton énergie est incroyable, tu illumines ce groupe !'],
    en: ['💖 Your energy is awesome — you brighten every chat!']
  },
  pickup: {
    ht: ['😉 Èske ou se WiFi? Paske m santi yon koneksyon fò ant nou de!'],
    fr: ['😉 Tu es le WiFi ? Parce que je sens une vraie connexion !'],
    en: ['😉 Are you WiFi? Because I feel a strong connection!']
  },
  confession: {
    ht: ['🤫 *Konfesyon :* Gen yon moun nan gwoup sa a k ap admire ou an silans.'],
    fr: ['🤫 *Confession :* Quelqu\'un dans ce groupe t\'admire en silence.'],
    en: ['🤫 *Confession:* Someone in this chat secretly admires you.']
  },
  secret: {
    ht: ['🔐 Sekrè jodi a : yon bèl sipriz ap tann ou semèn sa a!'],
    fr: ['🔐 Secret du jour : une belle surprise t\'attend cette semaine !'],
    en: ['🔐 Today\'s secret: a pleasant surprise is coming this week!']
  },
  fortune: {
    ht: ['🥠 Yon gwo chans ap louvri yon pòt ou pat atann.'],
    fr: ['🥠 Une belle opportunité ouvrira une porte inattendue.'],
    en: ['🥠 A lucky break will open an unexpected door.']
  },
  future: {
    ht: ['🔮 Nan 6 mwa k ap vini yo, efò ou yo ap pote gwo fwi!'],
    fr: ['🔮 Dans 6 mois, tes efforts porteront de grands fruits !'],
    en: ['🔮 Within 6 months, your efforts will pay off big!']
  },
  past: {
    ht: ['📜 Nan yon lavi anvan, ou te yon wa / rèn k ap gouvène ak sajès!'],
    fr: ['📜 Dans une vie passée, tu étais stratège royal !'],
    en: ['📜 In a past life, you were a fearless royal explorer!']
  },
  destiny: {
    ht: ['✨ Desten ou makonnen ak siksè, libète ak kreyativite.'],
    fr: ['✨ Ton destin rime avec réussite, liberté et créativité.'],
    en: ['✨ Your destiny shines with success, freedom, and creativity.']
  },
  dreamfun: {
    ht: ['💭 Rèv ou montre yon nouvo chapit ki plen enèji!'],
    fr: ['💭 Ton rêve annonce un nouveau chapitre plein d\'énergie !'],
    en: ['💭 Your dream signals an energizing new chapter!']
  },
  nightmare: {
    ht: ['👻 Kochma sa a jis di w pou repoze tèt ou epi lage estrès!'],
    fr: ['👻 Ce cauchemar te dit juste de décompresser !'],
    en: ['👻 That nightmare just means it\'s time to unwind!']
  },
  wish: {
    ht: ['🌠 Vòt ou monte nan syèl — kontinye kwè ladan l!'],
    fr: ['🌠 Ton vœu est lancé vers les étoiles — continue d\'y croire !'],
    en: ['🌠 Your wish has been sent to the stars — believe in it!']
  },
  meme: {
    ht: ['😹 *POV :* Ou di "5 minit sèlman" sou WhatsApp epi 2 èdtan pase!'],
    fr: ['😹 *POV :* Tu dis "5 min sur WhatsApp" et 2h disparaissent !'],
    en: ['😹 *POV:* You check WhatsApp for "5 minutes" and 2 hours vanish!']
  },
  funny: {
    ht: ['🤣 Lè telefòn nan tonbe sou figi w nan kabann lan — doulè nasyonal!'],
    fr: ['🤣 Quand le téléphone tombe sur ton nez dans le lit — douleur universelle !'],
    en: ['🤣 Dropping your phone on your face in bed — instant regret!']
  },
  song: {
    ht: ['🎵 Chante jodi a : "Never Gonna Give You Up" — enèji klasik!'],
    fr: ['🎵 Titre du jour : un son plein de bonnes vibes pour ta journée !'],
    en: ['🎵 Today\'s vibe song: turn up the speakers and enjoy the rhythm!']
  },
  moviefun: {
    ht: ['🎬 Fim rekòmande : *Inception* • *Interstellar* • *Spider-Verse*'],
    fr: ['🎬 Films conseillés : *Inception* • *Interstellar* • *Spider-Verse*'],
    en: ['🎬 Movie picks: *Inception* • *Interstellar* • *Spider-Verse*']
  },
  food: {
    ht: ['🍽️ Manje jodi a : diri djon-djon ak poul fri + bannan peze!'],
    fr: ['🍽️ Plat du jour : riz djon-djon, poulet frit et bananes pesées !'],
    en: ['🍽️ Dish of the day: savory rice, crispy chicken, and plantains!']
  },
  car: {
    ht: ['🏎️ Machin ou merite : *Lamborghini Revuelto* ble elektrik!'],
    fr: ['🏎️ Voiture idéale : *Lamborghini Revuelto* bleu néon !'],
    en: ['🏎️ Dream ride: electric-blue *Lamborghini Revuelto*!']
  },
  pet: {
    ht: ['🐾 Bèt ideyal pou ou : yon lou blan fidel!'],
    fr: ['🐾 Animal idéal : un loup blanc loyal !'],
    en: ['🐾 Ideal companion: a loyal white wolf!']
  },
  sport: {
    ht: ['⚽ Espò ki ale ak enèji w : Foutbòl / Baskèt / Kous vitès!'],
    fr: ['⚽ Sport fait pour toi : Football / Basket / Sprint !'],
    en: ['⚽ Best sport for your energy: Soccer / Basketball / Sprint!']
  },
  color: {
    ht: ['🎨 Koulè aura ou jodi a : *Ble Dyaman #00E5FF*!'],
    fr: ['🎨 Ta couleur aura du jour : *Bleu Diamant #00E5FF* !'],
    en: ['🎨 Your aura color today: *Diamond Blue #00E5FF*!']
  },
  animal: {
    ht: ['🦁 Bèt totem ou : *Lyon / Èg* — lidè ak vizyon!'],
    fr: ['🦁 Ton animal totem : *Lion / Aigle* — leader né !'],
    en: ['🦁 Your spirit animal: *Lion / Eagle* — born leader!']
  },
  babyname: {
    ht: ['👶 Non bèl : *Aria, Liam, Nova, Eden, Mila, Kael*'],
    fr: ['👶 Idées prénoms : *Aria, Liam, Nova, Eden, Mila, Kael*'],
    en: ['👶 Cute names: *Aria, Liam, Nova, Eden, Mila, Kael*']
  },
  namefun: {
    ht: ['✨ Surnon NEXUS ou : *ShadowBlade • CyberPulse • StarViper*'],
    fr: ['✨ Ton surnom NEXUS : *ShadowBlade • CyberPulse • StarViper*'],
    en: ['✨ Your NEXUS alias: *ShadowBlade • CyberPulse • StarViper*']
  },
  team: {
    ht: ['🏆 Ekip ou : *TEAM NEXUS ALPHA* — 100% viktwa!'],
    fr: ['🏆 Ton équipe : *TEAM NEXUS ALPHA* — victoire assurée !'],
    en: ['🏆 Your squad: *TEAM NEXUS ALPHA* — built to win!']
  },
  superpower: {
    ht: ['⚡ Sipèpouvwa ou : *Kontwòl tan ak vitès zèklè!*'],
    fr: ['⚡ Ton super-pouvoir : *Maîtrise du temps et vitesse éclair !*'],
    en: ['⚡ Your superpower: *Time control and lightning speed!*']
  },
  storm: {
    ht: ['⛈️ Tanpèt la pase — solèy la toujou klere apre lapli!'],
    fr: ['⛈️ La tempête passe — le soleil brille toujours après !'],
    en: ['⛈️ Every storm passes — clear skies always follow!']
  }
};

for (const [cmd, langs] of Object.entries(LIST_CMDS)) {
  reg(cmd, `Fun (${cmd})`, async (sock, jid, msg, args) => {
    const target = getTargetJid(msg, args);
    const list = pick(jid, langs.ht, langs.fr, langs.en);
    const line = choose(list);
    await reply(sock, jid, msg, cmd.toUpperCase(), target ? `@${cleanNum(target)}\n${line}` : line, target ? [target] : undefined);
  });
}

// ─── Percentage / Rating Commands ───
const PERCENT_CMDS = [
  ['love', '❤️'], ['ship', '💞'], ['crush', '💘'], ['bestie', '👯'], ['enemy', '⚔️'],
  ['iq', '🧠'], ['smart', '🎓'], ['rich', '💰'], ['lucky', '🍀'], ['karma', '☯️'],
  ['aura', '✨'], ['vibe', '🌊'], ['energy', '⚡'], ['mood', '😌'], ['beauty', '💎'],
  ['brave', '🦁'], ['kind', '😇'], ['lazy', '😴'], ['crazy', '🤪'], ['shy', '🙈'],
  ['famous', '🌟'], ['fear', '😱'], ['panic', '🚨'], ['chaos', '🌀'], ['evil', '😈'],
  ['magic', '🪄'], ['agefun', '🎂']
];

for (const [cmd, emoji] of PERCENT_CMDS) {
  reg(cmd, `Nòt ${cmd} (%)`, async (sock, jid, msg, args, ctx) => {
    const target = getTargetJid(msg, args) || ctx?.sender || jid;
    const score = cmd === 'iq' ? (75 + (seededIndex(target + cmd, 86))) : cmd === 'agefun' ? (16 + seededIndex(target, 45)) : pct(target + cmd);
    const unit = cmd === 'iq' ? 'IQ' : cmd === 'agefun' ? 'ans' : '%';
    const filled = Math.min(10, Math.max(1, Math.round((cmd === 'iq' ? score / 16 : cmd === 'agefun' ? score / 6 : score / 10))));
    const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
    await reply(sock, jid, msg, cmd.toUpperCase(), `${emoji} @${cleanNum(target)}\n[${bar}] *${score} ${unit}*`, [target]);
  });
}

// ─── Heroes / Mythical / Archetype Cards ───
const PERSONA_CMDS = [
  ['alien', '👽', 'Cosmic Scout'],
  ['angel', '👼', 'Sky Guardian'],
  ['aquaman', '🔱', 'King of Atlantis'],
  ['batman', '🦇', 'Dark Knight'],
  ['captain', '🛡️', 'First Sentinel'],
  ['clown', '🤡', 'Chaos Jester'],
  ['deadpool', '⚔️', 'Merc with a Mouth'],
  ['demon', '👹', 'Infernal Lord'],
  ['dragon', '🐉', 'Storm Wyrm'],
  ['fairy', '🧚', 'Starlight Sprite'],
  ['flash', '⚡', 'Speedster'],
  ['ghost', '👻', 'Phantom'],
  ['heaven', '☁️', 'Celestial Realm'],
  ['hell', '🔥', 'Ember Abyss'],
  ['hero', '🦸', 'Champion'],
  ['hulk', '💚', 'Titan Smash'],
  ['ironman', '🤖', 'Armored Genius'],
  ['king', '👑', 'Sovereign'],
  ['mermaid', '🧜‍♀️', 'Ocean Siren'],
  ['monster', '👾', 'Shadow Beast'],
  ['ninja', '🥷', 'Silent Blade'],
  ['paradise', '🏝️', 'Golden Horizon'],
  ['pirate', '🏴‍☠️', 'Sea Raider'],
  ['prince', '🤴', 'Royal Heir'],
  ['princess', '👸', 'Crown Jewel'],
  ['queen', '👑', 'Empress'],
  ['robot', '🤖', 'Cyber Unit'],
  ['spiderman', '🕷️', 'Web-Slinger'],
  ['superman', '🦸‍♂️', 'Man of Steel'],
  ['thor', '⚡', 'God of Thunder'],
  ['unicorn', '🦄', 'Prism Legend'],
  ['vampire', '🧛', 'Night Noble'],
  ['villain', '🦹', 'Mastermind'],
  ['witch', '🧙‍♀️', 'Arcane Mystic'],
  ['wizard', '🧙', 'Grand Sage'],
  ['wolverine', '🐺', 'Claw Warrior'],
  ['wonder', '🌟', 'Amazon Hero'],
  ['zombie', '🧟', 'Undead Walker']
];

for (const [cmd, emoji, title] of PERSONA_CMDS) {
  reg(cmd, `Profil fun ${title}`, async (sock, jid, msg, args, ctx) => {
    const target = getTargetJid(msg, args) || ctx?.sender || jid;
    const pwr = 55 + seededIndex(target + cmd, 46);
    const spd = 45 + seededIndex(cmd + target, 56);
    await reply(
      sock,
      jid,
      msg,
      cmd.toUpperCase(),
      `${emoji} *@${cleanNum(target)}* → *${title}*\n⚡ Force : *${pwr}/100*\n🚀 Vitesse : *${spd}/100*`,
      [target]
    );
  });
}
