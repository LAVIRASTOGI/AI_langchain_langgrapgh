import { tool } from "@langchain/core/tools";
import { z } from "zod";
import {
  listAllItemsInMenu,
  checkStockAvailabilityOfItem
} from "../basic/menu.js";
import { executeCart } from "../langhgraph/checkout.js";
import { saveCustomerPreferencesTool ,saveCustomerFeedbackTool } from "../langchain/memoryTool.js"

function unwrapToolArgs(args = {}) {
  if (args?.arguments && typeof args.arguments === "object") {
    return { ...args, ...args.arguments };
  }

  return args;
}

export function formatMenuForModel(items) {
  if (!items.length) {
    return "No matching menu items were found.";
  }

  const compact = items.length > 20;
  const groups = new Map();
  for (const item of items) {
    const line = compact
      ? `- ${item.name} (${item.type}) — ₹${item.priceRupees} | id=${item.id}`
      : `- ${item.name} (${item.type}) — ₹${item.priceRupees} | id=${item.id} | spice: ${item.spiceLevel}${item.isBestseller ? " | bestseller" : ""} | ${item.description}`;
    const current = groups.get(item.category) ?? [];
    current.push(line);
    groups.set(item.category, current);
  }

  return [...groups.entries()]
    .map(([category, lines]) => `**${category}**\n${lines.join("\n")}`)
    .join("\n\n");
}

export const listAllItemsInMenuTool = tool(
  async (rawArgs) => {
    const { menu, category } = unwrapToolArgs(rawArgs);
    const result = await listAllItemsInMenu({ menu, category });

    return formatMenuForModel(result);
  },
  {
    name: "listAllItemsInMenuTool",
    description: "List restaurant menu items. Use category for requests such as Chinese, pizza, desserts, or Indian mains. Chinese means Indo-Chinese and Momos. Prices are already in rupees.",

    schema: z.object({
      menu: z.enum(["all", "veg", "non-veg"])
        .default("all")
        .describe("Diet filter: all, veg, or non-veg"),
      category: z.string()
        .default("all")
        .describe("Food category or customer word, such as Chinese, Indo-Chinese, pizza, momos, desserts, beverages, Indian Mains")
    })
  }
);

export const checkStockAvailabilityOfItemTool = tool(
  async ({ id }) => {
    const result = await checkStockAvailabilityOfItem(id);

    return JSON.stringify(result);
  },
  {
    name: "checkStockAvailabilityOfItemTool",

    description:
      "Check stock for a menu item. First list the menu, then pass the item id. Do not include quantity.",

    schema: z.object({
      id: z.string()
        .default("")
        .describe("Menu item id, such as paneer_roll")
    })
  }
);
export const policyTool = tool(
  async ({ question }) => {
    const { retrievePolicyContext } = await import("../../knowledge-base/rag/ask.js");
    const result = await retrievePolicyContext(question, 3);
    console.log("result of policyTool", result);
    return result;
  },
  {
    name: "policyTool",
    description: "Get restaurant policies for delivery, timings, and payment. Use this for questions about delivery charges, opening hours, or payment methods.",
    schema: z.object({
      question: z.string()
        .default("")
        .describe("The question to ask about the policies")
    })
  }
);

export const checkoutTool = tool(
  async ({ itemid, quantity }) => {

    const result = await executeCart(
      itemid,
      quantity
    );

    return JSON.stringify(result);
  },

  {
    name: "checkoutTool",

    description: `
      Use this tool when the customer wants to order
      or buy a food item, change its quantity,
      calculate delivery charges or get the total price.

      Checks stock and calculates the checkout total.

      Requires the exact menu item ID and quantity.

      Prepares a checkout estimate.
      Does not place an actual order.
    `,

    schema: z.object({

      itemid: z.string()
        .min(1)
        .describe("Exact menu item ID"),

      quantity: z.number()
        .int()
        .positive()
        .describe("Number of units requested")

    })
  }
);
export const tools = [
  listAllItemsInMenuTool,
  checkStockAvailabilityOfItemTool,
  policyTool,
  checkoutTool,
  saveCustomerPreferencesTool
];