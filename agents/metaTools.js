const registry = require('./registry');
const { DATA_TOOLS, getToolDefs, getExecutors } = require('./tools');
const { runAgentLoop } = require('./loop');

const DATA_TOOL_NAMES = DATA_TOOLS.map((t) => t.name);

const META_TOOLS = [
  {
    name: 'list_subagents',
    description: 'List all existing specialist subagents, including id, name, purpose, and tool access. Call this before creating a new subagent to avoid duplicating an existing one\'s purpose, and before delegating to find the right id/name.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    execute: async (_input, ctx) => {
      const subagents = registry.listSubagents();
      return { subagents };
    },
  },
  {
    name: 'create_subagent',
    description: 'Create a new specialist subagent with a persistent name, purpose, system prompt, and a chosen subset of tools. Only do this for a SPECIFIC task that will need to be tackled REPEATEDLY (e.g. "an estimating agent" for recurring cost-estimation work) — do NOT create a subagent for a one-off request; just handle those yourself. Call list_subagents first to avoid duplicating an existing subagent.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        purpose: { type: 'string', description: '1-2 sentences on the recurring task this subagent handles.' },
        system_prompt: { type: 'string', description: 'The persona/instructions this subagent will operate under.' },
        tools: {
          type: 'array',
          description: 'The subset of tools this subagent needs.',
          items: { type: 'string', enum: DATA_TOOL_NAMES },
        },
      },
      required: ['name', 'purpose', 'system_prompt', 'tools'],
    },
    execute: async (input, ctx) => {
      try {
        const record = registry.createSubagent(
          {
            name: input.name,
            purpose: input.purpose,
            systemPrompt: input.system_prompt,
            tools: input.tools,
          },
          DATA_TOOL_NAMES
        );
        ctx.trace.push({
          type: 'subagent_created',
          id: record.id,
          name: record.name,
          purpose: record.purpose,
          tools: record.tools,
          at: record.createdAt,
        });
        return { created: record };
      } catch (err) {
        return { is_error: true, error: err.message };
      }
    },
  },
  {
    name: 'delegate_task',
    description: 'Delegate a task to an existing subagent by id or name. Runs the subagent\'s own tool-use loop with its persona and tools, and returns its result to you. Use list_subagents first to find the right id/name.',
    input_schema: {
      type: 'object',
      properties: {
        subagent: { type: 'string', description: 'Subagent id or exact name.' },
        task: { type: 'string', description: 'Instructions to hand off to the subagent.' },
      },
      required: ['subagent', 'task'],
    },
    execute: async (input, ctx) => {
      const { anthropicClient, model } = ctx;

      if (ctx.depth >= 1) {
        return { is_error: true, error: 'Subagents cannot delegate further (one level of delegation only).' };
      }

      const record = registry.getSubagent(input.subagent);
      if (!record) {
        return { is_error: true, error: `No active subagent found matching "${input.subagent}". Call list_subagents to see what exists.` };
      }

      const toolDefs = getToolDefs(record.tools);
      const executors = getExecutors(record.tools);

      const result = await runAgentLoop({
        anthropicClient,
        model,
        systemPrompt: record.systemPrompt,
        toolDefs,
        executors,
        messages: [{ role: 'user', content: input.task }],
        ctx: { ...ctx, depth: ctx.depth + 1 },
        maxIterations: 6,
      });

      ctx.trace.push({
        type: 'delegation',
        subagent: record.name,
        task: input.task,
        resultPreview: result.finalText.slice(0, 200),
        at: new Date().toISOString(),
      });

      return { result: result.finalText };
    },
  },
  {
    name: 'retire_subagent',
    description: 'Retire a subagent that\'s no longer needed. Keeps its record for history but removes it from list_subagents and blocks further delegation to it.',
    input_schema: {
      type: 'object',
      properties: { subagent: { type: 'string', description: 'Subagent id or exact name.' } },
      required: ['subagent'],
    },
    execute: async (input) => {
      try {
        return { retired: registry.retireSubagent(input.subagent) };
      } catch (err) {
        return { is_error: true, error: err.message };
      }
    },
  },
];

module.exports = { META_TOOLS };
