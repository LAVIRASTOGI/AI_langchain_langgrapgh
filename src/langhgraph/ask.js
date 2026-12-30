import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { langgraphAgent, getConversationState } from "./agent.js";
import { langgraphAgentDB } from "./agentwithmongoDbMemory.js";

import {
  langgraphAgentDBshortLongMemory,
  ensureUsefulAnswer
} from "./agentLongMemory.js";
import { saveFoodPreferences } from "./store.js";





const threadId = "chat_101";
const userId = "user_101";

//  async function foodPreferences() {
//   console.log("Saving food preferences...");
//   await saveFoodPreferences(userId, {
//     diet: "vegetarian",
//     spiceLevel: "low",
//     favouriteFood: "Paneer Tikka"
//   });
// }
// foodPreferences();

const rl = readline.createInterface({ input, output });
console.log("Namaste Lavi Eats assistant");
console.log("Type a question, or type exit to quit.");
console.log("You can paste several lines together.\n");

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readUserQuestion() {
  const first = (await rl.question("You: ")).trim();
  if (!first) {
    return "";
  }

  const lines = [first];

  // Collect extra lines that arrived from a paste.
  await wait(80);
  while (input.readableLength > 0) {
    const extra = (await rl.question("")).trim();
    if (extra) {
      lines.push(extra);
    }
  }

  return lines.join("\n");
}

while (true) {
  let question = "";

  try {
    question = await readUserQuestion();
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
  //const answer = await langgraphAgentDB(question, threadId);
  //const state = await getConversationState(threadId);
  const rawAnswer = await langgraphAgentDBshortLongMemory(question, threadId, userId);
 // const answer = await ensureUsefulAnswer(rawAnswer, userId);
  // console.dir(state, {
  //   depth: null
  // })
  console.log(`Assistant: ${rawAnswer}\n`);
}

rl.close();
