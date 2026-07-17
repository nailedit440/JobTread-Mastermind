const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR      = path.join(__dirname, '..', 'data');
const REGISTRY_PATH = path.join(DATA_DIR, 'subagents.json');

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'agent';
}

function loadRegistry() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(REGISTRY_PATH)) {
    const initial = { version: 1, subagents: [] };
    fs.writeFileSync(REGISTRY_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  const raw = fs.readFileSync(REGISTRY_PATH, 'utf8');
  try {
    return JSON.parse(raw);
  } catch {
    return { version: 1, subagents: [] };
  }
}

function saveRegistry(registry) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${REGISTRY_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(registry, null, 2));
  fs.renameSync(tmpPath, REGISTRY_PATH);
}

function listSubagents({ includeRetired = false } = {}) {
  const registry = loadRegistry();
  return registry.subagents.filter((a) => includeRetired || !a.retired);
}

function getSubagent(idOrName) {
  const registry = loadRegistry();
  const needle = String(idOrName || '').toLowerCase();
  return (
    registry.subagents.find(
      (a) => !a.retired && (a.id.toLowerCase() === needle || a.name.toLowerCase() === needle)
    ) || null
  );
}

function createSubagent({ name, purpose, systemPrompt, tools }, allowedToolNames) {
  if (!name || !String(name).trim()) {
    throw new Error('Subagent name is required.');
  }
  if (!Array.isArray(tools) || tools.length === 0) {
    throw new Error('At least one tool must be assigned to the subagent.');
  }
  const invalidTools = tools.filter((t) => !allowedToolNames.includes(t));
  if (invalidTools.length) {
    throw new Error(`Unknown/disallowed tools: ${invalidTools.join(', ')}`);
  }

  const registry = loadRegistry();
  const nameLower = name.toLowerCase();
  const duplicate = registry.subagents.find((a) => !a.retired && a.name.toLowerCase() === nameLower);
  if (duplicate) {
    throw new Error(`A subagent named "${duplicate.name}" already exists (id: ${duplicate.id}). Delegate to it instead of creating a duplicate.`);
  }

  const record = {
    id: `${slugify(name)}-${crypto.randomBytes(2).toString('hex')}`,
    name,
    purpose: purpose || '',
    systemPrompt,
    tools,
    createdAt: new Date().toISOString(),
    retired: false,
  };
  registry.subagents.push(record);
  saveRegistry(registry);
  return record;
}

function retireSubagent(idOrName) {
  const registry = loadRegistry();
  const needle = String(idOrName || '').toLowerCase();
  const record = registry.subagents.find(
    (a) => a.id.toLowerCase() === needle || a.name.toLowerCase() === needle
  );
  if (!record) {
    throw new Error(`No subagent found matching "${idOrName}".`);
  }
  record.retired = true;
  saveRegistry(registry);
  return record;
}

module.exports = {
  loadRegistry,
  saveRegistry,
  listSubagents,
  getSubagent,
  createSubagent,
  retireSubagent,
};
