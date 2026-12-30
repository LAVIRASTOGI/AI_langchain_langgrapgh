  import { ChatOllama } from "@langchain/ollama";
  import { MemorySaver } from "@langchain/langgraph";
  import {
    StateGraph,
    MessagesAnnotation,
    START,
    END,
  } from "@langchain/langgraph";
  import { ToolNode } from "@langchain/langgraph/prebuilt";
  import { HumanMessage, SystemMessage } from "@langchain/core/messages";

  import { tools } from "../langchain/tool.js";
  import { SYSTEM_PROMPT } from "../langchain/prompt.js";

 
  // Step 2: Create a checkpointer
const checkpointer = new MemorySaver();
// //What happens here?
// MemorySaver creates an in-memory checkpoint storage instance.

// Initially, no conversation checkpoints exist.
// When a new conversation starts, a new checkpoint is created.
// When a new message is added to the conversation, the checkpoint is updated.
// When a new message is added to the conversation, the checkpoint is updated.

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

    // append the response to the messages state not overwrite
    return { messages: [response] };
  }

  function shouldContinue(state) {
    const lastMessage = state.messages.at(-1);

    if (lastMessage.tool_calls?.length) {
      return "tools";
    }

    return END;
  }

  // messagesAnnotation is a state that contains a list of messages.
//LangGraph provides a messages state with a reducer that manages message updates. 
//    // {
//   messages: [
//     new HumanMessage("Show me the menu"),
//     new AIMessage("Here is our menu"),
//     new HumanMessage("What is the price of French Fries?"),
//     new AIMessage("French Fries cost ₹60")
//   ]
// }


  const agentGraph = new StateGraph(MessagesAnnotation)
    .addNode("agent", callModel)
    .addNode("tools", new ToolNode(tools))
    .addEdge(START, "agent")
    .addConditionalEdges("agent", shouldContinue)
    .addEdge("tools", "agent")
    .compile({
      checkpointer: checkpointer
    });

  function cleanMessageContent(content) {
    const text = Array.isArray(content)
      ? content.map((part) => part?.text ?? "").join("")
      : String(content ?? "");
    const thinkEnd = text.lastIndexOf("</think>");
    return thinkEnd === -1 ? text.trim() : text.slice(thinkEnd + "</think>".length).trim();
  }

  export async function langgraphAgent(question,threadId) {
    // const result = await agentGraph.invoke({
    //   messages: [new HumanMessage(question)]
    // });
    // i need a stream update of the messages state
    const updates = await agentGraph.stream({
      messages: [new HumanMessage(question)]
    },{
      streamMode: "updates",
      recursionLimit: 20,
      configurable:{
        thread_id: threadId
      }
    });
    let result = "";
    let step = 0;

    console.log("\n========== Question ==========");
    console.log(question);

    for await (const update of updates) {
      step += 1;
      const nodeName = Object.keys(update)[0];
      const nodeUpdate = update[nodeName];
      const messages = nodeUpdate?.messages ?? [];

      console.log(`\n========== Step ${step}: ${nodeName} ==========`);

      if (nodeName === "agent") {
        const agentMessage = messages.at(-1);
        const toolCalls = agentMessage?.tool_calls ?? [];

        if (toolCalls.length) {
          console.log("The model wants to use tools:");
          for (const toolCall of toolCalls) {
            console.log(`- ${toolCall.name}`);
            console.log("  arguments:", JSON.stringify(toolCall.args));
          }
        } else {
          const content = cleanMessageContent(agentMessage?.content);
          console.log("The model wrote the final answer:");
          console.log(content);
          result = content;
        }
      }

      if (nodeName === "tools") {
        console.log("Tools finished. Results sent back to the model:");
        for (const toolMessage of messages) {
          console.log(`- ${toolMessage.name ?? "tool"}`);
          console.log(cleanMessageContent(toolMessage.content));
        }
      }
    }

    console.log("\n========== Done ==========\n");
    return result;
    // const lastMessage = result.messages.at(-1);
    // const content = String(lastMessage.content ?? "");
    // const thinkEnd = content.lastIndexOf("</think>");
    // return thinkEnd === -1 ? content : content.slice(thinkEnd + "</think>".length).trim();
  }
  export async function getConversationState(threadId) {

    const state = await agentGraph.getState({
      configurable: {
        thread_id: threadId
      }
    });
  
    return state.values;
  }