  import { ChatOllama } from "@langchain/ollama";
  import {
    StateGraph,
    MessagesAnnotation,
    START,
    END
  } from "@langchain/langgraph";
  import { ToolNode } from "@langchain/langgraph/prebuilt";
  import { HumanMessage, SystemMessage } from "@langchain/core/messages";

  import { tools } from "../langchain/tool.js";
  import { SYSTEM_PROMPT } from "../langchain/prompt.js";

  const model = new ChatOllama({
    baseUrl: "http://localhost:11434",
    model: "qwen3:4b",
    temperature: 0
  }).bindTools(tools);

  async function callModel(state) {
    const response = await model.invoke([
      new SystemMessage(SYSTEM_PROMPT),
      ...state.messages
    ]);

    return { messages: [response] };
  }

  function shouldContinue(state) {
    const lastMessage = state.messages.at(-1);

    if (lastMessage.tool_calls?.length) {
      for (const toolCall of lastMessage.tool_calls) {
        console.log("Tool:", toolCall.name);
        console.log("Arguments:", toolCall.args);
      }
      return "tools";
    }

    return END;
  }

  const agentGraph = new StateGraph(MessagesAnnotation)
    .addNode("agent", callModel)
    .addNode("tools", new ToolNode(tools))
    .addEdge(START, "agent")
    .addConditionalEdges("agent", shouldContinue)
    .addEdge("tools", "agent")
    .compile();

  export async function langgraphAgent(question) {
    const result = await agentGraph.invoke({
      messages: [new HumanMessage(question)]
    });

    const lastMessage = result.messages.at(-1);
    const content = String(lastMessage.content ?? "");
    const thinkEnd = content.lastIndexOf("</think>");
    return thinkEnd === -1 ? content : content.slice(thinkEnd + "</think>".length).trim();
  }
