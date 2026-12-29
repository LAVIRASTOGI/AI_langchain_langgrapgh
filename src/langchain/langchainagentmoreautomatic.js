// 

import {
    createAgent,
    modelCallLimitMiddleware
  } from "langchain";
  
  import { ChatOllama } from "@langchain/ollama";
  import { tools } from "./tool.js";
  import { SYSTEM_PROMPT } from "./prompt.js";
  
  const model = new ChatOllama({
    baseUrl: "http://localhost:11434",
    model: "qwen3:4b",
    temperature: 0
  });
  
  const agent = createAgent({
    model,
    tools,
    systemPrompt: SYSTEM_PROMPT,
  
    middleware: [
      modelCallLimitMiddleware({
        runLimit: 10,
        exitBehavior: "error"
      })
    ]
  });
  
  export async function langchainAgent(question) {
  
    const result = await agent.invoke({
      messages: [
        {
          role: "user",
          content: question
        }
      ]
    });
  
    for (const message of result.messages) {
        if (message.tool_calls?.length) {
          for (const toolCall of message.tool_calls) {
            console.log("Tool name:", toolCall.name);
            console.log("Arguments:", toolCall.args);
            console.log("Tool call ID:", toolCall.id);
          }
        }
        // if (message.tool_call_id) {
        //     console.log("Tool response:", message.content);
        //   }
      }
  
    const lastMessage = result.messages.at(-1);
  
    return lastMessage.content;
  }     