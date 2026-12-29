import { ChatOllama } from "@langchain/ollama";

import {
  SystemMessage,
  HumanMessage
} from "@langchain/core/messages";

import { tools } from "../langchain/tool.js";
import { SYSTEM_PROMPT } from "../langchain/prompt.js";

const model = new ChatOllama({
  baseUrl: "http://localhost:11434",
  model: "qwen3:4b",
  temperature: 0
});

// Register tools with the model
const modelWithTools = model.bindTools(tools);

const  toolsMap=tools.map((tool) => [tool.name, tool]);

// Create tool registry
const toolsByName = Object.fromEntries(toolsMap);
// console.log(toolsByName);

export async function agent(question) {

  const messages = [
    new SystemMessage(SYSTEM_PROMPT),
    new HumanMessage(question)
  ];

  let maxIterations = 10;

  while (maxIterations > 0) {

    // 1. Call the LLM
    const response = await modelWithTools.invoke(messages);

    // 2. Store AI response
    messages.push(response);

    // 3. Extract tool calls
    const toolCalls = response.tool_calls || [];

    // 4. Return final answer if no more tools
    if (toolCalls.length === 0) {
      return response.text;
    }

    // 5. Execute requested tools
    for (const toolCall of toolCalls) {

      const selectedTool = toolsByName[toolCall.name];

      if (!selectedTool) {
        throw new Error(`Unknown tool: ${toolCall.name}`);
      }

      console.log("Tool:", toolCall.name);
      console.log("Arguments:", toolCall.args);

      // 6. Execute tool
      const toolResult = await selectedTool.invoke(toolCall);

      // 7. Add ToolMessage to conversation
      messages.push(toolResult);
    }

    maxIterations--;
  }

  return "I'm sorry, I can't answer that question.";
}