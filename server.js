require('dotenv').config();
const express = require('express');
const cors    = require('cors');

const { getJobtreadMeta, createJobtreadCatalogItem } = require('./lib/jobtread');
const { runMastermindChat } = require('./agents/mastermind');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ── JobTread catalog metadata ───────────────────────────────────────────────

app.get('/api/jobtread/meta', async (req, res) => {
  const token = process.env.JOBTREAD_TOKEN;
  if (!token) return res.status(500).json({ error: 'JOBTREAD_TOKEN not set' });

  try {
    res.json(await getJobtreadMeta(token));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// ── JobTread catalog import ─────────────────────────────────────────────────

app.post('/api/import', async (req, res) => {
  const { items } = req.body;
  const token = process.env.JOBTREAD_TOKEN;

  if (!token) {
    return res.status(500).json({
      error: 'JOBTREAD_TOKEN is not set. Copy .env.example → .env and add your token.',
    });
  }
  if (!Array.isArray(items) || !items.length) {
    return res.status(400).json({ error: 'No items provided.' });
  }

  const results = [];
  for (const item of items) {
    try {
      const result = await createJobtreadCatalogItem(item, token);
      results.push({ success: true, name: item.name, id: result.id });
    } catch (err) {
      results.push({ success: false, name: item.name, error: err.message });
    }
  }

  const failed = results.filter((r) => !r.success);
  res.status(failed.length === results.length && results.length > 0 ? 502 : 200)
     .json({ results });
});

// ── Mastermind agent chat ───────────────────────────────────────────────────

app.post('/api/agent/chat', async (req, res) => {
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({
      error: 'ANTHROPIC_API_KEY is not set. Copy .env.example → .env and add your key.',
    });
  }

  const { messages } = req.body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }

  try {
    const result = await runMastermindChat(messages);
    res.json(result); // { reply, trace }
  } catch (err) {
    console.error('Mastermind chat error:', err);
    res.status(502).json({ error: 'Mastermind agent failed: ' + (err.message || 'unknown error') });
  }
});

// ── Start ────────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n  JobTread Mastermind`);
  console.log(`  Running at http://localhost:${PORT}\n`);
});
