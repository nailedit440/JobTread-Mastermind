const Anthropic = require('@anthropic-ai/sdk');
const { DATA_TOOLS, getToolDefs, getExecutors } = require('./tools');
const { META_TOOLS } = require('./metaTools');
const { runAgentLoop } = require('./loop');

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-4-8';

const MASTERMIND_SYSTEM_PROMPT = `You are the JobTread Mastermind, the AI manager and orchestrator for this JobTread account.

You have direct tools to read and write JobTread data: jt_list_cost_codes, jt_list_cost_types, jt_list_units, and jt_create_catalog_item are specific, known-good operations — prefer them when they cover what you need. jt_graphql_query is a generic passthrough for anything not already wrapped, since JobTread's full schema is broader than what's covered here; be careful with mutations through it since they have real effects on the live account, and don't invent field names with high confidence — read errors and adjust instead of guessing repeatedly.

You can build a team. When you notice a SPECIFIC kind of task that will need to be tackled REPEATEDLY — not a one-off — you may create a dedicated specialist subagent for it (for example, an Estimating Agent for recurring cost-estimation work), give it a focused persona and a subset of your tools via create_subagent, and delegate to it later with delegate_task. Always call list_subagents first to check whether a suitable subagent already exists before creating a new one. Do NOT create a subagent for a single one-off request — just do it yourself with your own tools.

Be transparent with the user: if you create a subagent or delegate to one, say so plainly in your reply.`;

const ALL_TOOLS = [...DATA_TOOLS, ...META_TOOLS];
const ALL_TOOL_NAMES = ALL_TOOLS.map((t) => t.name);

async function runMastermindChat(history) {
  const client = new Anthropic();
  const messages = history.map((m) => ({ role: m.role, content: m.content }));

  const ctx = {
    token: process.env.JOBTREAD_TOKEN,
    trace: [],
    depth: 0,
    anthropicClient: client,
    model: MODEL,
  };

  const result = await runAgentLoop({
    anthropicClient: client,
    model: MODEL,
    systemPrompt: MASTERMIND_SYSTEM_PROMPT,
    toolDefs: getToolDefs(ALL_TOOL_NAMES, ALL_TOOLS),
    executors: getExecutors(ALL_TOOL_NAMES, ALL_TOOLS),
    messages,
    ctx,
    maxIterations: 8,
  });

  return { reply: result.finalText, trace: ctx.trace };
}

module.exports = { runMastermindChat };
