function extractText(content) {
  return content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('\n')
    .trim();
}

// Generic manual tool-use loop. Knows nothing about specific tools or agents —
// callers pass in the toolDefs/executors/system prompt for whichever persona is running.
async function runAgentLoop({
  anthropicClient,
  model,
  systemPrompt,
  toolDefs,
  executors,
  messages,
  ctx,
  maxIterations,
}) {
  for (let i = 0; i < maxIterations; i++) {
    const response = await anthropicClient.messages.create({
      model,
      max_tokens: 4096,
      system: systemPrompt,
      tools: toolDefs,
      messages,
    });

    if (response.stop_reason !== 'tool_use') {
      messages.push({ role: 'assistant', content: response.content });
      return { finalText: extractText(response.content), messages, truncated: false };
    }

    messages.push({ role: 'assistant', content: response.content });

    const toolResults = [];
    for (const block of response.content) {
      if (block.type !== 'tool_use') continue;
      const exec = executors.get(block.name);
      try {
        const result = exec ? await exec(block.input, ctx) : { error: `Unknown tool ${block.name}` };
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify(result),
          is_error: result && result.is_error === true,
        });
      } catch (err) {
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: String(err.message || err),
          is_error: true,
        });
      }
    }
    messages.push({ role: 'user', content: toolResults });
  }

  return {
    finalText: '(Stopped after reaching the maximum number of tool-use steps without finishing. Try a more specific request.)',
    messages,
    truncated: true,
  };
}

module.exports = { runAgentLoop };
