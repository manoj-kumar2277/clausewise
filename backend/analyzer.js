const SYSTEM = `You are a contract analysis assistant for freelancers and small businesses.
Return ONLY valid JSON, with no markdown and no extra text, in exactly this shape:
{
  "score": <integer 0-100, overall risk to the weaker party>,
  "summary": "<2-3 plain-English sentences: contract type, parties, value, main concern>",
  "flags": [{"sev": "high|med|low", "title": "<short name>", "quote": "<exact clause text>", "why": "<plain-English reason it is risky>"}],
  "obl": [{"date": "YYYY-MM-DD", "kind": "Payment|Delivery|Notice", "text": "<who must do what>"}]
}
Look for: auto-renewal, unlimited liability or indemnity, loss of IP ownership, late fees,
one-sided termination, slow payment terms, non-compete or exclusivity, forced arbitration.
Only include obligations that have a specific calendar date. Quote clauses exactly.
If something is missing from the contract, leave it out. You do not give legal advice.`;

const SEV = ['high', 'med', 'low'];
const KIND = ['Payment', 'Delivery', 'Notice'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Never trust model output: validate and clamp every field before it reaches the app.
function clean(j) {
  const flags = (Array.isArray(j.flags) ? j.flags : [])
    .filter((f) => f && f.title)
    .map((f) => ({
      sev: SEV.includes(f.sev) ? f.sev : 'med',
      title: String(f.title).slice(0, 80),
      why: String(f.why || '').slice(0, 400),
      quote: String(f.quote || '').slice(0, 500),
    }));
  const obl = (Array.isArray(j.obl) ? j.obl : [])
    .filter((o) => o && DATE.test(o.date))
    .map((o) => ({
      date: o.date,
      kind: KIND.includes(o.kind) ? o.kind : 'Notice',
      text: String(o.text || '').slice(0, 300),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    score: Math.max(0, Math.min(100, Math.round(Number(j.score) || 0))),
    summary: String(j.summary || '').slice(0, 600),
    flags,
    obl,
  };
}

// Pick the AI provider from whichever key is in .env (Gemini has a free tier).
function provider() {
  const p = (process.env.AI_PROVIDER || '').toLowerCase();
  if (p === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (p === 'claude' && process.env.ANTHROPIC_API_KEY) return 'claude';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.ANTHROPIC_API_KEY) return 'claude';
  return null;
}
const hasAI = () => provider() !== null;

async function callClaude(text, system) {
  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic();
  try {
    const msg = await client.messages.create({
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-6',
      max_tokens: 4000,
      system,
      messages: [{ role: 'user', content: 'Contract:\n\n' + text }],
    });
    return msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  } catch (e) {
    if (/credit balance/i.test(e.message)) throw new Error('Your Anthropic credit balance is too low. Add credit, or use a free Gemini key instead.');
    if (e.status === 401) throw new Error('The Anthropic API key was rejected. Check ANTHROPIC_API_KEY in .env.');
    throw e;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Free-tier models are often busy. Retry, then fall back to other free models.
async function callGemini(text, system) {
  const models = [...new Set([process.env.GEMINI_MODEL, 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-2.5-flash', 'gemini-3.6-flash'].filter(Boolean))];
  const wait = Number(process.env.RETRY_MS || 1500);
  let last = 'no model answered';
  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: 'Contract:\n\n' + text }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        }),
      });
      if (r.ok) {
        const j = await r.json();
        const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
        console.log(`Gemini answered using ${model}`);
        return parts.map((p) => p.text || '').join('');
      }
      const j = await r.json().catch(() => ({}));
      const m = (j.error && j.error.message) || '';
      if (r.status === 403 || (r.status === 400 && /api key/i.test(m))) {
        throw new Error('The Gemini API key was rejected. Check GEMINI_API_KEY in .env.');
      }
      if (r.status === 404) { last = `model ${model} not found`; break; } // try the next model
      if (r.status === 429 || r.status >= 500) { last = `${model} returned ${r.status}`; await sleep(wait); continue; }
      throw new Error(`Gemini error ${r.status}: ${m.slice(0, 200)}`);
    }
  }
  throw new Error(`Gemini is busy or its free limit was reached (${last}). Wait a minute and try again.`);
}

async function analyzeContract(text) {
  const today = new Date().toISOString().slice(0, 10);
  const system = `${SYSTEM}\nToday's date is ${today}.`;
  const body = text.slice(0, 60000);
  const raw = (provider() === 'gemini' ? await callGemini(body, system) : await callClaude(body, system))
    .replace(/```json|```/g, '').trim();
  let json;
  try { json = JSON.parse(raw); }
  catch { throw new Error('The AI returned invalid JSON. Please try again.'); }
  return clean(json);
}

module.exports = { analyzeContract, hasAI, provider };
