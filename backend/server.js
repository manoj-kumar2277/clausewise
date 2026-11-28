require('dotenv').config();
const path = require('path');
const express = require('express');
const multer = require('multer');
const pdf = require('pdf-parse');
const db = require('./db');
const { analyzeContract, hasAI } = require('./analyzer');

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

// ---- AI analysis: accepts a PDF upload or pasted text ----
app.post('/api/analyze', upload.single('file'), async (req, res) => {
  try {
    let text = (req.body && req.body.text) || '';
    if (req.file) {
      if (req.file.mimetype !== 'application/pdf') return res.status(400).json({ error: 'Only PDF files are supported.' });
      text = (await pdf(req.file.buffer)).text;
    }
    text = text.trim();
    if (text.length < 150) return res.status(400).json({ error: 'Not enough readable text. Scanned PDFs need OCR first.' });
    if (!hasAI()) return res.status(503).json({ error: 'No AI key set. Add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY to .env' });
    res.json({ ...(await analyzeContract(text)), text });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

// ---- Saved contracts (Supabase) ----
app.post('/api/contracts', async (req, res) => {
  const { name, score, flags, obl } = req.body || {};
  if (!name || !Number.isInteger(score) || !Array.isArray(flags) || !Array.isArray(obl)) {
    return res.status(400).json({ error: 'Invalid contract data.' });
  }
  const { data: c, error } = await db
    .from('contracts').insert({ name: String(name).slice(0, 100), score }).select('id').single();
  if (error) return res.status(500).json({ error: 'Could not save: ' + error.message });

  const [f, o] = await Promise.all([
    flags.length ? db.from('red_flags').insert(flags.map((x) => ({ contract_id: c.id, sev: x.sev, title: x.title, why: x.why || '' }))) : { error: null },
    obl.length ? db.from('obligations').insert(obl.map((x) => ({ contract_id: c.id, date: x.date, kind: x.kind, text: x.text || '' }))) : { error: null },
  ]);
  if (f.error || o.error) {
    await db.from('contracts').delete().eq('id', c.id); // roll back; child rows cascade
    return res.status(400).json({ error: 'Could not save: ' + (f.error || o.error).message });
  }
  res.status(201).json({ id: c.id });
});

app.get('/api/contracts', async (req, res) => {
  const { data, error } = await db
    .from('contracts')
    .select('id, name, score, flags:red_flags(sev, title), obl:obligations(date, kind, text)')
    .order('id', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.delete('/api/contracts/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id.' });
  const { error } = await db.from('contracts').delete().eq('id', id);
  if (error) return res.status(500).json({ error: error.message });
  res.json({ ok: true });
});

app.use((err, req, res, next) => res.status(400).json({ error: err.message }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Clausewise running at http://localhost:${PORT}`));
