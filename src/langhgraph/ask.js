import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { langgraphAgent } from "./agent.js";

const rl = readline.createInterface({ input, output });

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

  const answer = await langgraphAgent(question);
  console.log(`Assistant: ${answer}\n`);
}

rl.close();
