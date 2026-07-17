# JobTread Mastermind

An AI agent that acts as your JobTread account manager. It has direct tools to read and write
JobTread data (cost codes, cost types, units, catalog items, and a generic GraphQL passthrough for
anything else), and it decides on its own when a task is going to come up **repeatedly** enough to
justify creating a dedicated specialist subagent — e.g. an Estimating Agent — with its own focused
persona and a scoped subset of tools. One-off requests it just handles itself; no subagent needed.

## Setup

```bash
npm install
cp .env.example .env
# then fill in JOBTREAD_TOKEN and ANTHROPIC_API_KEY in .env
npm start
```

Open `http://localhost:3000` and start chatting with the Mastermind.

## How subagent creation works

- The Mastermind has meta-tools: `list_subagents`, `create_subagent`, `delegate_task`, and
  `retire_subagent`, in addition to its own JobTread tools (`jt_list_cost_codes`,
  `jt_list_cost_types`, `jt_list_units`, `jt_create_catalog_item`, `jt_graphql_query`).
- When it creates a subagent, it picks a name, a purpose, a system prompt, and a subset of the
  JobTread tools for that subagent to use — persisted to `data/subagents.json` so subagents survive
  a restart.
- Subagents can't create further subagents or delegate further — only the Mastermind orchestrates.
- The chat UI shows a small pill in the conversation whenever a subagent is created or delegated to,
  so you can see the Mastermind building out its team over time.

## Project layout

```
server.js              Express app — static UI + /api/jobtread/meta, /api/import, /api/agent/chat
lib/jobtread.js         JobTread GraphQL client + known-good operations
agents/tools.js         JobTread tool catalog shared by the Mastermind and subagents
agents/registry.js      Subagent persistence (data/subagents.json)
agents/loop.js          Generic Anthropic tool-use loop
agents/metaTools.js     Mastermind-only meta-tools (create/list/delegate/retire subagents)
agents/mastermind.js    Mastermind system prompt + orchestration entrypoint
public/index.html       Chat UI
```
