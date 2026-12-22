'use strict';

const axios = require('axios');
const config = require('../config');
const { register } = require('../lib/registry');
const { pick, getLang, reply, getSafeText } = require('../lib/i18n_cmd');

function reg(name, desc, run) {
  register({ name, category: 'AI', desc, run });
}

const AI_TOPICS = {
  ad: 'Write a short, persuasive advertisement',
  advice: 'Give clear, practical advice',
  affirmation: 'Write 3 uplifting daily affirmations',
  ai: 'Answer helpfully and concisely',
  analyse: 'Provide a structured analysis with pros, risks, and takeaway',
  ask: 'Answer clearly and directly',
  bio: 'Write a catchy social media bio',
  biology: 'Explain clearly in biology',
  blog: 'Write a concise blog post outline and intro',
  brainstorm: 'Brainstorm 5 creative ideas',
  business: 'Give actionable business guidance',
  caption: 'Write 3 engaging social media captions',
  chat: 'Chat warmly and naturally',
  chemistry: 'Explain clearly in chemistry',
  code: 'Provide clean, well-commented code',
  compare: 'Compare the items with key differences and a verdict',
  correct: 'Correct grammar/spelling and explain briefly',
  coverletter: 'Draft a sharp, short cover letter',
  crypto: 'Give neutral, educational crypto info (not financial advice)',
  culture: 'Share rich cultural insight',
  customer: 'Draft a polite customer-support response',
  cv: 'Outline strong CV bullet points',
  dating: 'Give respectful dating advice',
  debate: 'Present strong arguments for both sides',
  diet: 'Suggest a balanced meal outline',
  dream: 'Offer a reflective symbolic dream interpretation',
  email: 'Write a clear professional email',
  essay: 'Write a short structured essay',
  exam: 'Create 3 study exam questions with brief answers',
  expand: 'Expand this idea with richer detail',
  explain: 'Explain simply step by step',
  finance: 'Give practical personal finance tips (educational)',
  fitness: 'Suggest a safe beginner workout plan',
  friendship: 'Give warm, thoughtful friendship advice',
  game: 'Suggest a fun game idea or strategy',
  geography: 'Explain accurately in geography',
  goal: 'Break this into 4 SMART action steps',
  grammar: 'Check and fix grammar clearly',
  habit: 'Design a 21-day habit building plan',
  hashtag: 'Suggest 12 relevant hashtags',
  health: 'Give general wellness guidance (not medical diagnosis)',
  history: 'Summarize the historical context clearly',
  homework: 'Walk through the homework step by step',
  horoscope: 'Write a lighthearted positive horoscope',
  idea: 'Propose 5 innovative ideas',
  imagine: 'Paint a vivid creative scene description',
  instagram: 'Write an Instagram caption + 6 hashtags',
  interview: 'Give 3 interview questions with strong sample answers',
  invest: 'Give balanced investing basics (not financial advice)',
  jokeai: 'Tell a clever, clean joke',
  law: 'Explain general legal concepts (not legal advice)',
  leadership: 'Share practical leadership principles',
  linkedin: 'Write a sharp LinkedIn post',
  lyrics: 'Write an original short song verse + chorus',
  marketing: 'Give a practical marketing plan',
  math: 'Solve step by step and show final answer',
  motivate: 'Write an energizing motivational message',
  movie: 'Recommend movies or summarize plot cleanly',
  music: 'Share music insight or recommendations',
  negotiation: 'Provide smart negotiation tactics',
  news: 'Summarize key points neutrally',
  paraphrase: 'Paraphrase clearly in fresh wording',
  parenting: 'Share supportive parenting tips',
  philosophy: 'Explore the philosophical perspective concisely',
  physics: 'Explain clearly in physics',
  plan: 'Create a realistic step-by-step action plan',
  poem: 'Write a short expressive poem',
  presentation: 'Outline a 5-slide presentation',
  product: 'Write a compelling product description',
  productivity: 'Give 5 high-impact productivity tips',
  proscons: 'List clear Pros and Cons',
  psychology: 'Explain thoughtfully from psychology',
  quiz: 'Create 3 quiz questions with answers at the bottom',
  rap: 'Write a rhythmic 8-bar rap verse',
  recipe: 'Give a simple recipe with ingredients and steps',
  relationship: 'Give healthy, empathetic relationship advice',
  religion: 'Respond respectfully and objectively',
  resume: 'Improve resume highlights',
  rewrite: 'Rewrite cleanly with better flow',
  riddle: 'Create a clever riddle and include the answer',
  sales: 'Write a concise sales pitch',
  shorten: 'Summarize briefly into key lines',
  slogan: 'Generate 5 punchy slogans',
  speech: 'Write a short inspiring speech',
  spelling: 'Check and fix spelling mistakes',
  startup: 'Outline a lean startup blueprint',
  story: 'Write an engaging short story',
  study: 'Give an effective study strategy',
  summarize: 'Summarize the main points clearly',
  teacher: 'Teach this concept like a patient teacher',
  time: 'Give time-management guidance',
  title: 'Suggest 6 catchy titles',
  translate: 'Translate accurately (detect source language and translate to requested or HT/FR/EN)',
  travel: 'Suggest a mini travel itinerary & tips',
  tutor: 'Tutor step by step with an example',
  write: 'Write cleanly and creatively',
  youtube: 'Suggest a YouTube title, hook, and tags'
};

function langInstruction(jid) {
  const l = getLang(jid);
  if (l === 'fr') return 'Reply in natural French.';
  if (l === 'en') return 'Reply in natural English.';
  return 'Reply in natural Haitian Creole (Kreyòl Ayisyen).';
}

async function askExternalAI(prompt, jid) {
  const full = `${prompt}\n${langInstruction(jid)}\nKeep it concise (under 1100 characters).`;

  // 1) Optional Gemini key from env (no hardcoded key)
  if (config.geminiKey) {
    try {
      const r = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(config.geminiKey)}`,
        { contents: [{ parts: [{ text: full }] }] },
        { timeout: 10000 }
      );
      const out = r.data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (out && out.trim()) return out.trim();
    } catch {}
  }

  // 2) Free Pollinations text endpoint
  try {
    const r = await axios.get(`https://text.pollinations.ai/${encodeURIComponent(full)}`, { timeout: 12000 });
    if (typeof r.data === 'string' && r.data.trim().length > 2) return r.data.trim().slice(0, 1500);
  } catch {}

  return null;
}

function buildFallback(topic, input, jid) {
  const q = input || pick(jid, 'sijè jeneral', 'sujet général', 'general topic');
  if (topic === 'math') {
    const { safeMathEval } = require('../lib/i18n_cmd');
    const val = safeMathEval(input);
    if (val !== null) return `🧮 ${input} = *${val}*`;
  }
  if (topic === 'hashtag') {
    const slug = q.toLowerCase().replace(/[^a-z0-9]/g, '') || 'nexus';
    return `#${slug} #${slug}2026 #viral #trending #nexus #explore #haiti #daily #pro #tips #fire #top`;
  }
  if (topic === 'riddle') {
    return pick(
      jid,
      '🧩 *Devinèt :* Plis ou pran ladan l, plis li vin gwo. Kisa li ye?\n💡 *Repons :* Yon twou!',
      '🧩 *Énigme :* Plus on en enlève, plus ça devient grand. Qu\'est-ce que c\'est ?\n💡 *Réponse :* Un trou !',
      '🧩 *Riddle:* The more you take away, the bigger it gets. What is it?\n💡 *Answer:* A hole!'
    );
  }
  if (topic === 'jokeai') {
    return pick(
      jid,
      '😂 Poukisa òdinatè a al kay doktè? Paske li te gen yon viris!',
      '😂 Pourquoi l\'ordinateur est allé chez le médecin ? Parce qu\'il avait un virus !',
      '😂 Why did the computer go to the doctor? Because it caught a virus!'
    );
  }
  if (topic === 'motivate' || topic === 'affirmation') {
    return pick(
      jid,
      `🔥 Pa janm lage *${q}*! Chak ti pa ou fè jodi a bati gwo siksè ou demen.`,
      `🔥 Ne lâche jamais *${q}* ! Chaque petit pas d'aujourd'hui prépare ton succès de demain.`,
      `🔥 Never give up on *${q}*! Every small step today builds tomorrow's success.`
    );
  }
  if (topic === 'proscons') {
    return pick(
      jid,
      `⚖️ *${q}*\n✅ Avantaj : Bon potansyèl, nouvo opòtinite, aprantisaj rapid.\n⚠️ Dezavantaj : Mande disiplin, tan, ak bon planifikasyon.`,
      `⚖️ *${q}*\n✅ Pour : Fort potentiel, nouvelles opportunités, progrès rapide.\n⚠️ Contre : Demande discipline, temps et organisation.`,
      `⚖️ *${q}*\n✅ Pros: Strong potential, new opportunities, fast learning.\n⚠️ Cons: Needs discipline, time, and planning.`
    );
  }
  if (topic === 'plan' || topic === 'goal' || topic === 'startup' || topic === 'habit') {
    return pick(
      jid,
      `🎯 *Plan pou : ${q}*\n1. Klarifye objektif egzak la\n2. Kòmanse ak 1 ti aksyon jodi a\n3. Fè swivi chak jou pandan 7 jou\n4. Ajiste epi grandi etap pa etap`,
      `🎯 *Plan pour : ${q}*\n1. Clarifier l'objectif exact\n2. Faire une petite action dès aujourd'hui\n3. Suivre les progrès pendant 7 jours\n4. Ajuster et grandir étape par étape`,
      `🎯 *Plan for: ${q}*\n1. Clarify the exact goal\n2. Take 1 small action today\n3. Track daily for 7 days\n4. Refine and scale step by step`
    );
  }
  if (topic === 'poem' || topic === 'rap' || topic === 'lyrics') {
    return pick(
      jid,
      `🎤 Sous zetwal yo ak limyè *${q}*,\nChak rèv k ap fleri pote espwa dous,\nNEXUS sou rout la, vizyon an klè,\nN ap bati demen avèk fòs e fyète.`,
      `🎤 Sous les étoiles et la lueur de *${q}*,\nChaque rêve trace un chemin plus grand,\nNEXUS avance avec clarté,\nBâtir demain avec force et fierté.`,
      `🎤 Under bright lights chasing *${q}*,\nEvery bold dream starts rising high,\nNEXUS moves steady, vision clear,\nTurning hope into triumph every year.`
    );
  }
  return pick(
    jid,
    `🤖 *[${topic.toUpperCase()}]* — *${q}*\n1. Kle prensipal la se konprann baz "${q}" epi aplike l pratikman.\n2. Rete konsantre sou kalite, klète, ak rezilta.\n💡 API IA ekstèn lan te okipe; re-eseye pou yon repons pi long.`,
    `🤖 *[${topic.toUpperCase()}]* — *${q}*\n1. L'essentiel pour "${q}" est de bien maîtriser les bases et agir étape par étape.\n2. Privilégiez clarté, régularité et qualité.\n💡 L'API IA externe était occupée ; réessayez pour une réponse détaillée.`,
    `🤖 *[${topic.toUpperCase()}]* — *${q}*\n1. The key to "${q}" is mastering the fundamentals and taking consistent action.\n2. Focus on clarity, quality, and steady progress.\n💡 External AI API was busy; retry for a fuller answer.`
  );
}

for (const [cmd, instruction] of Object.entries(AI_TOPICS)) {
  reg(cmd, `IA (${cmd}) — repons entèlijan gratis`, async (sock, jid, msg, args) => {
    const input = getSafeText(args, msg);
    if (!input && !['riddle', 'jokeai', 'motivate', 'affirmation', 'horoscope', 'quiz'].includes(cmd)) {
      return reply(
        sock,
        jid,
        msg,
        `AI • ${cmd.toUpperCase()}`,
        pick(jid, `Itilize : .${cmd} <kesyon oswa tèks ou>`, `Usage : .${cmd} <votre question ou texte>`, `Usage : .${cmd} <your question or text>`)
      );
    }
    const prompt = `${instruction}. Topic/Input: ${input || cmd}`;
    const aiText = await askExternalAI(prompt, jid);
    const out = aiText || buildFallback(cmd, input, jid);
    await reply(sock, jid, msg, `AI • ${cmd.toUpperCase()}`, out);
  });
}
