'use strict';

const axios = require('axios');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile } = require('child_process');

const stateStore = {
  balances: new Map(),
  xp: new Map(),
  warns: new Map()
};

function runCmd(bin, args, timeout = 120000) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { timeout }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

function safeMath(expr) {
  const clean = (expr || '').replace(/[^0-9+\-*/().%\s]/g, '');
  if (!clean.trim()) return null;
  const val = Function(`"use strict"; return (${clean});`)();
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  return val;
}

async function fetchJson(url, timeout = 10000) {
  const res = await axios.get(url, { timeout });
  return res.data;
}

async function downloadWithYtDlp(url, isAudio) {
  const ext = isAudio ? 'mp3' : 'mp4';
  const outPath = path.join(os.tmpdir(), `kryptix_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`);
  const args = [
    '--extractor-args', 'youtube:player_client=android,ios,web',
    '--no-playlist',
    '-o', outPath
  ];
  if (isAudio) {
    args.push('-x', '--audio-format', 'mp3');
  } else {
    args.push('-f', 'mp4[ext=mp4]/best[ext=mp4]/best');
  }
  args.push(url);
  await runCmd('yt-dlp', args, 180000);
  if (!fs.existsSync(outPath)) {
    const base = path.basename(outPath).replace(/\.(mp3|mp4)$/, '');
    const found = fs.readdirSync(os.tmpdir()).find((f) => f.startsWith(base));
    if (!found) throw new Error('Échec, réessayez');
    return path.join(os.tmpdir(), found);
  }
  return outPath;
}

function getBalance(user) {
  return stateStore.balances.get(user) ?? 500;
}

function setBalance(user, val) {
  stateStore.balances.set(user, Math.max(0, Math.floor(val)));
}

function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

const NEEDS_ARGS_CMDS = new Set([
  'video', 'youtube', 'ytmp4', 'tiktok', 'instagram', 'facebook',
  'audio', 'ytmp3', 'spotify', 'ai', 'imagine', 'traduire', 'resume',
  'corriger', 'ecrire', 'kick', 'add', 'promote', 'demote', 'calcul',
  'qr', 'shorten', 'ssweb', 'meteo', 'wiki', 'definition', 'play', 'lyrics'
]);

async function executeCommand({ entry, argsText, sender, jid, sock, m, isOwner, prefix }) {
  const cmd = entry.name;
  const cat = entry.category;
  const cleanArgs = (argsText || '').trim();

  if (entry.category === 'owner' && !isOwner) {
    return 'Cette commande est réservée au Propriétaire : Darlens';
  }

  if (NEEDS_ARGS_CMDS.has(cmd) && !cleanArgs) {
    if (cmd === 'video') {
      return 'Utilisez : .video [nom de la vidéo]\nExemple : .video Me at the zoo';
    }
    return `Utilisez : ${prefix}${cmd} [texte]\nExemple : ${prefix}${cmd} bonjour`;
  }

  try {
    if (cat === 'download') {
      const isAudio = /audio|mp3|sound|flac|spotify|radio|music/i.test(cmd);
      if (!/^https?:\/\//i.test(cleanArgs)) {
        return `Utilisez : ${prefix}${cmd} [lien]`;
      }
      try {
        const filePath = await downloadWithYtDlp(cleanArgs, isAudio);
        if (isAudio) {
          await sock.sendMessage(jid, { audio: { url: filePath }, mimetype: 'audio/mpeg' }, { quoted: m });
          return 'Audio téléchargé, envoi en cours...';
        }
        await sock.sendMessage(jid, { video: { url: filePath }, mimetype: 'video/mp4' }, { quoted: m });
        return 'Vidéo téléchargée, envoi en cours...';
      } catch {
        return 'Vidéo introuvable, réessayez';
      }
    }

    if (cat === 'ai') {
      if (/math|calcul/i.test(cmd)) {
        const r = safeMath(cleanArgs);
        return r === null ? 'Échec, réessayez' : `${cleanArgs} = ${r}`;
      }
      if (/traduire|translate/i.test(cmd)) {
        try {
          const data = await fetchJson(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(cleanArgs)}&langpair=en|fr`);
          return data?.responseData?.translatedText || cleanArgs;
        } catch {
          return 'Échec, réessayez';
        }
      }
      if (/imagine/i.test(cmd)) {
        const imgUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanArgs)}?nologo=true`;
        try {
          await sock.sendMessage(jid, { image: { url: imgUrl }, caption: cleanArgs }, { quoted: m });
          return 'Image IA envoyée';
        } catch {
          return 'Échec, réessayez';
        }
      }
      const { askAI } = require('../../../lib/aiFallback');
      const aiRes = await askAI(`Command: .${cmd}. Respond clearly and concisely in French to: ${cleanArgs}`, { botName: 'KRYPTIX' });
      if (aiRes.text) return aiRes.text;
      return '⏳ Le service IA est indisponible pour le moment, réessayez plus tard.';
    }

    if (cat === 'jeu') {
      const seed = hashSeed(`${sender}:${cmd}:${cleanArgs}:${Date.now()}`);
      if (/dice/i.test(cmd)) return `Dé : ${(seed % 6) + 1}`;
      if (/coin/i.test(cmd)) return `Résultat : ${seed % 2 === 0 ? 'PILE' : 'FACE'}`;
      if (/slot/i.test(cmd)) {
        const syms = ['🍒', '🍋', '💎', '7️⃣', '🔔'];
        const r = [syms[seed % 5], syms[(seed >> 3) % 5], syms[(seed >> 6) % 5]];
        const win = r[0] === r[1] && r[1] === r[2];
        if (win) setBalance(sender, getBalance(sender) + 500);
        return `${r.join(' | ')} — ${win ? '+500' : 'Réessayez'}`;
      }
      if (/pari/i.test(cmd)) {
        const mise = Math.max(10, Math.min(getBalance(sender), parseInt(cleanArgs, 10) || 50));
        const win = seed % 2 === 0;
        setBalance(sender, win ? getBalance(sender) + mise : getBalance(sender) - mise);
        return `${win ? 'Gagné' : 'Perdu'} ${mise} | Solde : ${getBalance(sender)}`;
      }
      return `Jeu (${cmd}) : OK`;
    }

    if (cat === 'groupe') {
      if (!jid.endsWith('@g.us')) return 'Commande réservée aux groupes';
      const meta = await sock.groupMetadata(jid).catch(() => null);
      const participants = meta?.participants || [];
      if (/tagall|hidetag/i.test(cmd)) {
        const mentions = participants.map((p) => p.id);
        await sock.sendMessage(jid, { text: cleanArgs || `Mention (${participants.length})`, mentions }, { quoted: m });
        return `Mention envoyée (${participants.length})`;
      }
      if (/warn/i.test(cmd)) {
        const count = (stateStore.warns.get(cleanArgs) || 0) + 1;
        stateStore.warns.set(cleanArgs, count);
        return `Avertissement ${cleanArgs} : ${count}`;
      }
      return `Groupe (${cmd}) : OK`;
    }

    if (cat === 'outils') {
      if (/calcul/i.test(cmd)) {
        const r = safeMath(cleanArgs);
        return r === null ? 'Échec, réessayez' : `${cleanArgs} = ${r}`;
      }
      if (/base64/i.test(cmd)) return Buffer.from(cleanArgs || 'KRYPTIX-MD').toString('base64');
      if (/qr/i.test(cmd)) return `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(cleanArgs)}`;
      if (/shorten/i.test(cmd)) {
        try {
          const res = await axios.get(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(cleanArgs)}`, { timeout: 10000 });
          return String(res.data);
        } catch {
          return 'Échec, réessayez';
        }
      }
      return `Outil (${cmd}) : OK`;
    }

    if (cat === 'info') {
      if (/meteo/i.test(cmd)) {
        try {
          const data = await fetchJson(`https://wttr.in/${encodeURIComponent(cleanArgs)}?format=j1`, 10000);
          const cur = data?.current_condition?.[0];
          return `${cleanArgs} : ${cur?.temp_C}°C | ${cur?.weatherDesc?.[0]?.value || 'OK'}`;
        } catch {
          return 'Échec, réessayez';
        }
      }
      if (/wiki|definition/i.test(cmd)) {
        try {
          const data = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanArgs)}`, 10000);
          return (data?.extract || 'Aucun résumé').slice(0, 300);
        } catch {
          return 'Échec, réessayez';
        }
      }
      return `Info (${cmd}) : OK`;
    }

    if (cat === 'musique') {
      if (/^https?:\/\//i.test(cleanArgs)) {
        try {
          const filePath = await downloadWithYtDlp(cleanArgs, true);
          await sock.sendMessage(jid, { audio: { url: filePath }, mimetype: 'audio/mpeg' }, { quoted: m });
          return 'Audio téléchargé, envoi en cours...';
        } catch {
          return 'Échec, réessayez';
        }
      }
      return `Musique (${cmd}) : ${cleanArgs || 'OK'}`;
    }

    if (cat === 'economie') {
      if (/balance/i.test(cmd)) return `Solde : ${getBalance(sender)}`;
      if (/daily|claim/i.test(cmd)) {
        setBalance(sender, getBalance(sender) + 250);
        return `+250 | Solde : ${getBalance(sender)}`;
      }
      if (/work/i.test(cmd)) {
        const gain = 100 + (hashSeed(`${sender}:${Date.now()}`) % 150);
        setBalance(sender, getBalance(sender) + gain);
        return `+${gain} | Solde : ${getBalance(sender)}`;
      }
      const xp = (stateStore.xp.get(sender) || 0) + 10;
      stateStore.xp.set(sender, xp);
      return `XP : ${xp} | Solde : ${getBalance(sender)}`;
    }

    if (cat === 'owner') {
      if (/eval/i.test(cmd)) {
        try {
          return String(eval(cleanArgs || '1+1')).slice(0, 400);
        } catch {
          return 'Échec, réessayez';
        }
      }
      if (/restart/i.test(cmd)) {
        setTimeout(() => process.exit(0), 1000);
        return 'Redémarrage en cours...';
      }
      if (/cleartmp/i.test(cmd)) {
        const files = fs.readdirSync(os.tmpdir()).filter((f) => f.startsWith('kryptix_'));
        for (const f of files) {
          try { fs.unlinkSync(path.join(os.tmpdir(), f)); } catch {}
        }
        return `Nettoyage : ${files.length} fichiers`;
      }
      return `Propriétaire (${cmd}) : OK`;
    }

    if (/waifu|neko|anime/i.test(cmd)) {
      try {
        const data = await fetchJson('https://api.waifu.pics/sfw/waifu', 10000);
        if (data?.url) {
          await sock.sendMessage(jid, { image: { url: data.url }, caption: cmd }, { quoted: m });
          return 'Image animé envoyée';
        }
      } catch {}
    }
    return 'La discipline bat la motivation.';
  } catch {
    return 'Échec, réessayez';
  }
}

module.exports = { executeCommand };

