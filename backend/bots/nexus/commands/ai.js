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

const { askAI } = require('../../../lib/aiFallback');

async function askExternalAI(prompt, jid) {
  return askAI(prompt, {
    botName: 'NEXUS',
    langInstruction: `${langInstruction(jid)}\nReponn dirèkteman ak kesyon an, kout e klè (mwens ke 1100 karaktè).`
  });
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
    await reply(
      sock,
      jid,
      msg,
      `AI • ${cmd.toUpperCase()}`,
      pick(
        jid,
        '⏳ Sèvè IA a pa disponib pou moman sa a, eseye ankò pita.',
        '⏳ Le service IA est indisponible pour le moment, réessayez plus tard.',
        '⏳ The AI service is temporarily unavailable, please try again later.'
      )
    );
  });
}
