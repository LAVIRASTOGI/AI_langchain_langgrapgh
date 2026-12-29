import { tool } from "@langchain/core/tools";
import { z } from "zod";
import {
  listAllItemsInMenu,
  checkStockAvailabilityOfItem
} from "../basic/menu.js";
import { executeCart } from "../langhgraph/checkout.js";

export const listAllItemsInMenuTool = tool(
  async ({ menu }) => {
    const result = await listAllItemsInMenu({ menu });

    return JSON.stringify(result);
  },
  {
    name: "listAllItemsInMenuTool",
    description: "List all the items in the restaurant menu",

    schema: z.object({
      menu: z.enum(["all", "veg", "non-veg"])
        .default("all")
        .describe("The restaurant menu category")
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

    const result = await executeCart(itemid, quantity);
    return JSON.stringify(result);
  },
  {
    name: "checkoutTool",

    description: `
      Check item stock, calculate subtotal,
      delivery charges and total payable amount.
      Also retrieve relevant restaurant policies.
      This tool only prepares a checkout estimate;
      it does not place an order.
    `,

    schema: z.object({
      itemid: z.string()
        .describe("Exact item ID from the restaurant menu"),

      quantity: z.number().int().positive()
        .describe("Quantity requested by the customer")
    })
  }
);
export const tools = [
  listAllItemsInMenuTool,
  checkStockAvailabilityOfItemTool,
  policyTool,
  checkoutTool
];