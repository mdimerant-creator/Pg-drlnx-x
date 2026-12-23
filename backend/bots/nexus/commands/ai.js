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

const AI_TIMEOUT_MS = 10000;

async function tryGroq(fullPrompt) {
  const key = (process.env.GROQ_API_KEY || '').trim();
  if (!key) {
    console.log('[NEXUS AI] KLE MANKE: GROQ_API_KEY pa nan process.env');
    return { text: null, error: 'GROQ_API_KEY manke' };
  }
  try {
    const r = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: fullPrompt }],
        max_tokens: 450
      },
      {
        timeout: AI_TIMEOUT_MS,
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json'
        }
      }
    );
    const out = r.data?.choices?.[0]?.message?.content;
    if (out && out.trim()) return { text: out.trim().slice(0, 1500), error: null };
    return { text: null, error: 'llama-3.1-8b-instant: repons vid' };
  } catch (e) {
    return {
      text: null,
      error: `Groq (${e.response?.status || 'ERR'}): ${e.response?.data?.error?.message || e.message}`
    };
  }
}

async function tryGemini(fullPrompt) {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    console.log('[NEXUS AI] KLE MANKE: GEMINI_API_KEY pa nan process.env');
    return { text: null, error: 'GEMINI_API_KEY manke' };
  }
  try {
    const r = await axios.post(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
      { contents: [{ parts: [{ text: fullPrompt }] }] },
      {
        timeout: AI_TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        }
      }
    );
    const out = r.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (out && out.trim()) return { text: out.trim().slice(0, 1500), error: null };
    return { text: null, error: 'gemini-2.0-flash: repons vid' };
  } catch (e) {
    return {
      text: null,
      error: `Gemini (${e.response?.status || 'ERR'}): ${e.response?.data?.error?.message || e.message}`
    };
  }
}

function isBadPollinationsBody(text) {
  return !text || !text.trim() || /Free limit reached|BAD_REQUEST|Invalid model|NOT_FOUND|"success"\s*:\s*false/i.test(text);
}

async function tryPollinations(fullPrompt) {
  const encoded = encodeURIComponent(fullPrompt);
  try {
    const r = await axios.get(
      `https://text.pollinations.ai/${encoded}?model=openai`,
      { timeout: AI_TIMEOUT_MS, responseType: 'text', headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    const raw = typeof r.data === 'string' ? r.data : JSON.stringify(r.data || '');
    if (!isBadPollinationsBody(raw)) {
      return { text: raw.trim().slice(0, 1500), error: null };
    }
    return { text: null, error: 'Pollinations (openai): repons envalid' };
  } catch (e) {
    const status = e.response?.status || 'ERR';
    const msg = typeof e.response?.data === 'string'
      ? e.response.data.slice(0, 140)
      : e.response?.data?.error?.message || e.message;
    return { text: null, error: `Pollinations (${status}): ${msg}` };
  }
}

async function askExternalAI(prompt, jid) {
  const full = `${prompt}\n${langInstruction(jid)}\nReponn dirèkteman ak kesyon an, kout e klè (mwens ke 1100 karaktè).`;
  const providers = [
    { label: 'API 1 - Groq', fn: tryGroq },
    { label: 'API 2 - Gemini', fn: tryGemini },
    { label: 'API 3 - Pollinations', fn: tryPollinations }
  ];

  const errors = [];
  for (let i = 0; i < providers.length; i++) {
    const p = providers[i];
    const next = providers[i + 1];
    const res = await p.fn(full);
    if (res.text) {
      console.log(`[NEXUS AI OK] ${p.label}`);
      return { text: res.text, provider: p.label, errors };
    }
    errors.push(`${p.label}: ${res.error}`);
    if (next) {
      console.log(`[NEXUS AI FALLBACK] ${p.label} echwe: ${res.error} -> ap eseye ${next.label} an silans...`);
    } else {
      console.log(`[NEXUS AI FAIL] ${p.label} echwe: ${res.error}. Pa gen lòt API.`);
    }
  }
  return { text: null, provider: null, errors };
}

function getDeterministicOnly(topic, input) {
  if (topic === 'math') {
    const { safeMathEval } = require('../lib/i18n_cmd');
    const val = safeMathEval(input);
    if (val !== null) return `🧮 ${input} = *${val}*`;
  }
  if (topic === 'hashtag') {
    const slug = String(input || 'nexus').toLowerCase().replace(/[^a-z0-9]/g, '') || 'nexus';
    return `#${slug} #${slug}2026 #viral #trending #nexus #explore #haiti #daily #pro #tips #fire #top`;
  }
  return null;
}

for (const [cmd, instruction] of Object.entries(AI_TOPICS)) {
  reg(cmd, `IA (${cmd}) — sistèm multi-API fallback`, async (sock, jid, msg, args) => {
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
    const localExact = getDeterministicOnly(cmd, input);
    if (localExact) {
      return reply(sock, jid, msg, `AI • ${cmd.toUpperCase()}`, localExact);
    }
    const prompt = `${instruction}. Question/Input: ${input || cmd}`;
    const result = await askExternalAI(prompt, jid);
    if (result.text) {
      return reply(sock, jid, msg, `AI • ${cmd.toUpperCase()}`, result.text);
    }
    console.log(`[NEXUS AI ALL FAILED] .${cmd} ->`, result.errors.join(' | '));
    await reply(
      sock,
      jid,
      msg,
      `AI • ${cmd.toUpperCase()}`,
      pick(
        jid,
        'Sèvè IA a okipe kounye a, eseye ankò nan kèk segonn.',
        'Le serveur IA est occupé actuellement, réessayez dans quelques secondes.',
        'The AI service is busy right now, please try again in a few seconds.'
      )
    );
  });
}
