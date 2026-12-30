import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { langgraphAgent, getConversationState } from "./agent.js";
import { langgraphAgentDB } from "./agentwithmongoDbMemory.js";






const rl = readline.createInterface({ input, output });
const threadId = "chat_101";

console.log("Namaste Lavi Eats assistant");
console.log("Type a question, or type exit to quit.\n");

while (true) {
  let question = "";

  try {
    question = (await rl.question("You: ")).trim();
  } catch (error) {
    if (error.code === "ERR_USE_AFTER_CLOSE") {
      break;
    }
    throw error;
  }

  if (!question) {
    continue;
  }

  if (["exit", "quit"].includes(question.toLowerCase())) {
    break;
  }

  // const answer = await langgraphAgent(question,threadId);
  const answer = await langgraphAgentDB(question, threadId);
  //const state = await getConversationState(threadId);

  // console.dir(state, {
  //   depth: null
  // })
  console.log(`Assistant: ${answer}\n`);
}

rl.close();
