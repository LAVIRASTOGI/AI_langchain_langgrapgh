import { Ollama } from "ollama";
import { checkStockAvailabilityOfItemTool, listAllItemsInMenuTool } from "./tools.js";
import { listAllItemsInMenu, checkStockAvailabilityOfItem } from "./menu.js";

const ollama = new Ollama({
  host: "http://localhost:11434",
});

const input = [
  {
    role: "system",
    content: `You are a restaurant assistant for Namaste Lavi Eats.
Answer only from tool results. Never invent menu items, prices, ids, or stock.

Tool use:
1. Call listAllItemsInMenuTool first for menu questions. Use menu "all" unless the user specifically asks for veg or non-veg.
2. If the user asks for a category such as Chinese, pizza, desserts, or Indian mains, pass that word as category. Chinese maps to Indo-Chinese and Momos.
3. For availability or quantity questions, match the user's words to menu items, then call checkStockAvailabilityOfItemTool with each matching item id, for example "paneer_roll".
4. If the user names a category such as "pizza", check every matching item, such as cheese_pizza and chicken_pizza.
5. Pass only the item id to the stock tool. Do not pass quantity or the full user sentence.

Answering:
- Menu prices from the tool are already in rupees. Copy the ₹ amount. Do not invent items.
- If the user asks for a quantity, say yes only when available is true and stock is at least that quantity.
- If several items match, report each item separately with its name, availability, and stock.
- If no menu item matches, say it is not on the menu and name the closest items.
- Keep the reply short and direct. Do not use tags such as <answer>.
- If the tools do not contain the answer, respond with "I don't know".`,
  },
];

export async function chatWithOllama(question) {
  input.push({ role: "user", content: question });
  let max_iterations = 10;

  while (max_iterations > 0) {
    const response = await ollama.chat({
      model: "qwen3:4b",
      messages: input,
      think: true,
      tools: [
        {
          type: "function",
          function: listAllItemsInMenuTool,
        },
        {
          type: "function",
          function: checkStockAvailabilityOfItemTool,
        },
      ],
    });
    input.push(response.message);

    const toolCalls = response.message.tool_calls || [];

    // If no tool calls, return the final answer
    if (toolCalls.length === 0) {
      const content = response.message.content || "";
      const thinkEnd = content.lastIndexOf("</think>");
      return thinkEnd === -1 ? content : content.slice(thinkEnd + "</think>".length).trim();
    }

    // Execute requested tools
    for (const toolCall of toolCalls) {
      const { name, arguments: args } = toolCall.function;
      console.log(name, args);
      let toolResult = null;
      if (name === "listAllItemsInMenuTool") {
        toolResult = await listAllItemsInMenu({ menu: args.menu, category: args.category });
      }
      else if (name === "checkStockAvailabilityOfItemTool") {
       toolResult = await checkStockAvailabilityOfItem(args.id ?? args.item ?? "");
       
      }
      input.push({
        role: "tool",
        tool_name: name,
        content: JSON.stringify(toolResult ?? null),
      });

    }
    max_iterations--;
  }
  return "I'm sorry, I can't answer that question.";
}