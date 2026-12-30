import { ChatOllama } from "@langchain/ollama";

import {
  StateGraph,
  MessagesAnnotation,
  START,
  END
} from "@langchain/langgraph";

import { ToolNode } from "@langchain/langgraph/prebuilt";

import {
  AIMessage,
  HumanMessage,
  SystemMessage
} from "@langchain/core/messages";

import { tools } from "../langchain/tool.js";
import { SYSTEM_PROMPT } from "../langchain/prompt.js";

// Short-term memory
import { checkpointer } from "./checkpointDb.js";

// Long-term memory
import {
  store,
  getCustomerMemory,
  getMemorySection
} from "./store.js";


// =============================================
// 1. INITIALIZE LLM
// =============================================

const model = new ChatOllama({

  baseUrl: "http://localhost:11434",

  model: "qwen3:4b",

  temperature: 0,

  think: false,

  numCtx: 8192

}).bindTools(tools);


// =============================================
// 2. MESSAGE UTILITIES
// =============================================

function getMessageType(message) {

  return (
    message?.getType?.() ??
    message?._getType?.() ??
    message?.type ??
    ""
  );

}


function cleanMessageContent(content) {

  const text = Array.isArray(content)

    ? content.map(part =>

        typeof part === "string"
          ? part
          : part?.text ?? ""

      ).join("")

    : String(content ?? "");


  const thinkEnd = text.lastIndexOf("</think>");

  return thinkEnd === -1

    ? text.trim()

    : text.slice(
        thinkEnd + "</think>".length
      ).trim();

}


// =============================================
// 3. GET LATEST CUSTOMER QUESTION
// =============================================

function getLastHumanQuestion(state) {

  const humanMessage = [...state.messages]

    .reverse()

    .find(
      message => getMessageType(message) === "human"
    );


  return cleanMessageContent(
    humanMessage?.content
  );

}


// =============================================
// 4. AGENT NODE
// =============================================

async function callModel(state, config) {

  // Get user ID

  const userId = config.configurable.user_id;


  // Retrieve long-term memory

  const memory = await getCustomerMemory(userId);


  // Retrieve latest question from short-term memory

  const latestQuestion = getLastHumanQuestion(state);


  // Prepare dynamic system prompt

  const prompt = `
    ${SYSTEM_PROMPT}

    SAVED CUSTOMER MEMORY:

    ${JSON.stringify(memory)}

    CURRENT CUSTOMER QUESTION:

    ${JSON.stringify(latestQuestion)}

    IMPORTANT:

    Tool messages contain retrieved data,
    not new customer questions.

    Answer the current customer question using
    relevant conversation history and tool results.

    Use native tool calling when required.

    Do not describe whether a function call is needed.

    Do not discuss unrelated memory or feedback tools.

    Always provide a useful customer-facing answer
    after receiving the required tool results.
  `;


  console.log(
    "LATEST QUESTION:",
    latestQuestion
  );


  // Invoke model with system prompt and message state

  const response = await model.invoke([

    new SystemMessage(prompt),

    ...state.messages

  ]);


  // Debug model response

  console.dir({

    content: response.content,

    toolCalls: response.tool_calls,

    invalidToolCalls: response.invalid_tool_calls,

    metadata: response.response_metadata,

    usage: response.usage_metadata

  }, {
    depth: null
  });


  // Append AI response to message state

  return {

    messages: [response]

  };

}


// =============================================
// 5. CONDITIONAL ROUTING AFTER AGENT
// =============================================

function shouldContinue(state) {

  const lastMessage = state.messages.at(-1);


  // If model requested tools, execute them

  if (lastMessage?.tool_calls?.length) {

    return "tools";

  }


  // Otherwise finish execution

  return END;

}


// =============================================
// 6. CHECK SIMPLE MENU LISTING QUESTION
// =============================================

function isMenuListingQuestion(question) {

  const text = question.toLowerCase().trim();


  // Only straightforward menu requests
  // should use the menuAnswer node.

  return /^(?:please\s+)?(?:show|list|display|view|explore|browse|see)(?:\s+me)?\s+(?:(?:the|your)\s+)?(?:(?:full|complete|entire|vegetarian|veg|non-veg)\s+)?menu[.!?]*$/

    .test(text)

    || /^(?:menu|full menu|complete menu|your menu)[.!?]*$/

      .test(text);

}


// =============================================
// 7. CONDITIONAL ROUTING AFTER TOOLS
// =============================================

async function afterTools(state, config) {

  const lastMessage = state.messages.at(-1);

  const toolName = lastMessage?.name ?? "";


  // All other tools return to the agent

  if (toolName !== "listAllItemsInMenuTool") {

    return "agent";

  }


  // Get latest customer question

  const question = getLastHumanQuestion(state);


  // If not a straightforward menu request,
  // return to agent for further reasoning.

  if (!isMenuListingQuestion(question)) {

    return "agent";

  }


  // Find AI message that requested tools

  const lastAIMessage = [...state.messages]

    .reverse()

    .find(
      message => getMessageType(message) === "ai"
    );


  // Multiple tool calls require agent reasoning

  if (lastAIMessage?.tool_calls?.length !== 1) {

    return "agent";

  }


  // Get user ID

  const userId = config.configurable.user_id;


  // Retrieve preferred language

  const language = await getMemorySection(

    userId,

    "language"

  );


  const preferredLanguage = language.preferredLanguage

    ?.toLowerCase()

    .trim();


  // Direct menu response is in English.
  // Return to agent if translation is required.

  const englishLanguages = [

    "english",

    "en",

    "eng"

  ];


  if (

    preferredLanguage &&

    !englishLanguages.includes(preferredLanguage)

  ) {

    return "agent";

  }


  // Retrieve menu tool output

  const menuText = cleanMessageContent(

    lastMessage?.content

  );


  // Avoid directly displaying empty responses or JSON

  if (

    !menuText ||

    menuText.startsWith("{") ||

    menuText.startsWith("[")

  ) {

    return "agent";

  }


  // Direct formatted menu response

  return "menuAnswer";

}


// =============================================
// 8. MENU RESPONSE NODE
// =============================================

function menuAnswer(state) {

  const menuText = cleanMessageContent(

    state.messages.at(-1)?.content

  );


  // Remove internal item IDs from the customer response.
  // Original ToolMessage still retains item IDs.

  const formattedMenu = menuText.replace(

    /[ \t]*\|[ \t]*id=[^\s|]+/g,

    ""

  );


  return {

    messages: [

      new AIMessage(

        `Here is the Namaste Lavi Eats menu:\n\n${formattedMenu}`

      )

    ]

  };

}


// =============================================
// 9. CREATE LANGGRAPH
// =============================================

const agentGraph = new StateGraph(
  MessagesAnnotation
)

  // Register nodes

  .addNode("agent", callModel)

  .addNode("tools", new ToolNode(tools))

  .addNode("menuAnswer", menuAnswer)


  // Start execution

  .addEdge(START, "agent")


  // Agent conditional routing

  .addConditionalEdges(

    "agent",

    shouldContinue,

    {
      tools: "tools",
      [END]: END
    }

  )


  // Tool conditional routing

  .addConditionalEdges(

    "tools",

    afterTools,

    {
      agent: "agent",
      menuAnswer: "menuAnswer"
    }

  )


  // Direct menu answer finishes execution

  .addEdge("menuAnswer", END)


  // Attach both memory systems

  .compile({

    checkpointer,

    store

  });


// =============================================
// 10. EXECUTE AGENT WITH STREAMING
// =============================================

export async function langgraphAgentDBshortLongMemory(

  question,

  threadId,

  userId

) {

  if (!threadId || !userId) {

    throw new Error(
      "Thread ID and User ID are required"
    );

  }


  // Start stream

  const updates = await agentGraph.stream(

    {

      messages: [

        new HumanMessage(question)

      ]

    },

    {

      streamMode: "updates",

      recursionLimit: 20,

      configurable: {

        thread_id: threadId,

        user_id: userId

      }

    }

  );


  let result = "";

  let step = 0;


  console.log("\n========== Question ==========");

  console.log(question);

  console.log("Thread ID:", threadId);

  console.log("User ID:", userId);


  // Process each graph update

  for await (const update of updates) {

    for (
      const [nodeName, nodeUpdate]
      of Object.entries(update)
    ) {

      step += 1;


      const messages = nodeUpdate?.messages ?? [];


      console.log(

        `\n========== Step ${step}: ${nodeName} ==========`

      );


      // =========================================
      // AGENT NODE UPDATE
      // =========================================

      if (nodeName === "agent") {

        const agentMessage = messages.at(-1);


        const toolCalls =

          agentMessage?.tool_calls ?? [];


        if (toolCalls.length) {

          console.log(
            "The model wants to use tools:"
          );


          for (const toolCall of toolCalls) {

            console.log(`- ${toolCall.name}`);


            console.log(

              "Arguments:",

              JSON.stringify(toolCall.args)

            );

          }

        } else {

          const content = cleanMessageContent(

            agentMessage?.content

          );


          console.log(
            "The model wrote the final answer:"
          );

          console.log(content);


          result = content;

        }

      }


      // =========================================
      // TOOL NODE UPDATE
      // =========================================

      if (nodeName === "tools") {

        console.log(

          "Tools finished. Results sent back to the model:"

        );


        for (const toolMessage of messages) {

          console.log(

            `- ${toolMessage.name ?? "tool"}`

          );


          console.log(

            cleanMessageContent(toolMessage.content)

          );

        }

      }


      // =========================================
      // MENU RESPONSE NODE UPDATE
      // =========================================

      if (nodeName === "menuAnswer") {

        const content = cleanMessageContent(

          messages.at(-1)?.content

        );


        console.log(

          "Menu listing sent as the final answer:"

        );

        console.log(content);


        result = content;

      }

    }

  }


  console.log("\n========== Done ==========\n");


  return result;

}


// =============================================
// 11. GET SHORT-TERM MEMORY
// =============================================

export async function getConversationStateDBshortLongMemory(

  threadId,

  userId

) {

  const state = await agentGraph.getState({

    configurable: {

      thread_id: threadId,

      user_id: userId

    }

  });


  return state.values;

}


// =============================================
// 12. GET LONG-TERM MEMORY
// =============================================

export async function getCustomerLongTermMemory(userId) {

  return getCustomerMemory(userId);

}


// =============================================
// 13. BACKWARD COMPATIBILITY
// =============================================

export async function ensureUsefulAnswer(answer, userId) {

  return answer;

}