'use strict';

const axios = require('axios');

const AI_TIMEOUT_MS = 10000;

function logEnvCheck(prefix = '[AI ENV CHECK]') {
  const groq = process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim() ? 'SET' : 'MISSING';
  const gemini = process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() ? 'SET' : 'MISSING';
  const openrouter = process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim() ? 'SET' : 'MISSING';
  console.log(`${prefix} GROQ: ${groq}, GEMINI: ${gemini}, OPENROUTER: ${openrouter}`);
}

function formatAxiosErr(provider, e) {
  const status = e && e.response ? e.response.status : 'ERR';
  const raw = e && e.response ? e.response.data : null;
  const detail = typeof raw === 'string'
    ? raw.slice(0, 140)
    : (raw && raw.error && raw.error.message) || (e && e.message) || 'Unknown error';
  return `${provider} (${status}): ${detail}`;
}

async function tryGroq(fullPrompt) {
  const key = (process.env.GROQ_API_KEY || '').trim();
  if (!key) return { text: null, error: 'GROQ_API_KEY MISSING' };
  try {
    const r = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: fullPrompt }],
        max_tokens: 500
      },
      {
        timeout: AI_TIMEOUT_MS,
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json'
        }
      }
    );
    const out = r.data && r.data.choices && r.data.choices[0] && r.data.choices[0].message && r.data.choices[0].message.content;
    if (out && out.trim()) return { text: out.trim().slice(0, 1500), error: null };
    return { text: null, error: 'Groq (llama-3.1-8b-instant): empty response' };
  } catch (e) {
    return { text: null, error: formatAxiosErr('Groq', e) };
  }
}

async function tryGemini(fullPrompt) {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return { text: null, error: 'GEMINI_API_KEY MISSING' };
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
    const out =
      r.data &&
      r.data.candidates &&
      r.data.candidates[0] &&
      r.data.candidates[0].content &&
      r.data.candidates[0].content.parts &&
      r.data.candidates[0].content.parts[0] &&
      r.data.candidates[0].content.parts[0].text;
    if (out && out.trim()) return { text: out.trim().slice(0, 1500), error: null };
    return { text: null, error: 'Gemini (gemini-2.0-flash): empty response' };
  } catch (e) {
    return { text: null, error: formatAxiosErr('Gemini', e) };
  }
}

async function tryOpenRouter(fullPrompt) {
  const key = (process.env.OPENROUTER_API_KEY || '').trim();
  if (!key) return { text: null, error: 'OPENROUTER_API_KEY MISSING' };
  try {
    const r = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'openai/gpt-4o-mini',
        messages: [{ role: 'user', content: fullPrompt }],
        max_tokens: 500
      },
      {
        timeout: AI_TIMEOUT_MS,
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://steadfast-enthusiasm-production-e29da704.up.railway.app',
          'X-Title': 'DRLNX BOTS'
        }
      }
    );
    const out = r.data && r.data.choices && r.data.choices[0] && r.data.choices[0].message && r.data.choices[0].message.content;
    if (out && out.trim()) return { text: out.trim().slice(0, 1500), error: null };
    return { text: null, error: 'OpenRouter (openai/gpt-4o-mini): empty response' };
  } catch (e) {
    return { text: null, error: formatAxiosErr('OpenRouter', e) };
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
      {
        timeout: AI_TIMEOUT_MS,
        responseType: 'text',
        headers: { 'User-Agent': 'Mozilla/5.0' }
      }
    );
    const raw = typeof r.data === 'string' ? r.data : JSON.stringify(r.data || '');
    if (!isBadPollinationsBody(raw)) {
      return { text: raw.trim().slice(0, 1500), error: null };
    }
    return { text: null, error: 'Pollinations (openai): invalid response' };
  } catch (e) {
    return { text: null, error: formatAxiosErr('Pollinations', e) };
  }
}

async function askAI(prompt, opts = {}) {
  const langHint = opts.langInstruction || '';
  const fullPrompt = langHint ? `${prompt}\n${langHint}` : prompt;
  const tag = opts.botName ? `[${opts.botName}] ` : '';

  const providers = [
    { label: 'API 1 (Groq)', fn: tryGroq },
    { label: 'API 2 (Gemini)', fn: tryGemini },
    { label: 'API 3 (OpenRouter)', fn: tryOpenRouter },
    { label: 'API 4 (Pollinations)', fn: tryPollinations }
  ];

  const errors = [];
  for (let i = 0; i < providers.length; i++) {
    const p = providers[i];
    const next = providers[i + 1];
    const res = await p.fn(fullPrompt);
    if (res.text) {
      console.log(`[AI OK] ${tag}${p.label}`);
      return { text: res.text, provider: p.label, errors };
    }
    errors.push(`${p.label}: ${res.error}`);
    if (next) {
      console.log(`[AI FALLBACK] ${tag}${p.label} echwe: ${res.error}, ap eseye ${next.label}...`);
    } else {
      console.log(`[AI FALLBACK] ${tag}${p.label} echwe: ${res.error}. Pa gen lòt API.`);
    }
  }

  console.log(`[AI ALL FAILED] ${tag}Tout API yo echwe, eseye ankò -> ${errors.join(' | ')}`);
  return { text: null, provider: null, errors };
}

module.exports = { askAI, logEnvCheck, AI_TIMEOUT_MS };
