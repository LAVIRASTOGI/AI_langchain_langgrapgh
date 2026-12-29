import path from "node:path";
import { fileURLToPath } from "node:url";
import { ChatOllama } from "@langchain/ollama";
import { QdrantVectorStore } from "@langchain/qdrant";
import {
  embeddings,
  OLLAMA_HOST,
  OLLAMA_MODEL,
  qdrantConfig,
} from "./config.js";

const question =
  process.argv.slice(2).join(" ") ||
  "What is the minimum order amount for delivery?";

export async function retrievePolicyContext(userQuestion, k = 3) {
  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings,
    qdrantConfig
  );

  const matches = await vectorStore.similaritySearch(userQuestion, k);
  return matches
    .map((doc, index) => {
      const source = doc.metadata?.source ?? "unknown";
      return `[${index + 1}] (${source})\n${doc.pageContent}`;
    })
    .join("\n\n");
}

export async function askPolicy(userQuestion) {
  const context = await retrievePolicyContext(userQuestion, 3);

  const model = new ChatOllama({
    baseUrl: OLLAMA_HOST,
    model: OLLAMA_MODEL,
    temperature: 0,
    think: false,
  });

  const response = await model.invoke([
    {
      role: "system",
      content: `You are a restaurant assistant for Namaste Delivery Eats.
Answer only from the provided policy context.
The context contains restaurant policies, not the menu.
If the user asks about delivering a food item, apply the delivery rules to that order.
Do not say "I don't know" just because the item name is missing from the policy text.
If the context truly does not contain the answer, say "I don't know".
Keep the reply short and direct.`,
    },
    {
      role: "user",
      content: `Policy context:\n${context}\n\nQuestion: ${userQuestion}\n\nUse the policy context to answer. Delivery, timing, and payment rules apply even if the question mentions a menu item.`,
    },
  ]);

  return response.content;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const answer = await askPolicy(question);
  console.log(answer);
}
