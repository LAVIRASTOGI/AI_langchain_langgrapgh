import {
    StateGraph,
    StateSchema,
    START,
    END
  } from "@langchain/langgraph";

  import { z } from "zod";
  import {
    calculateDeliveryCharge,
    calculateSubtotal,
    checkStockAvailability,
    validate,
    retrievePolicies,
    buildAnswer
  } from "./steps.js";

  const cartState = new StateSchema({
    itemid: z.string().describe("Item ID"),

    quantity: z.number().int().positive()
      .describe("Quantity of the item"),

    itemName: z.string().describe("Item name").optional(),

    price: z.number().int().nonnegative()
      .describe("Price per item in paise").optional(),

    stock: z.number().int().nonnegative()
      .describe("Available stock").optional(),

    totalAmountPaise: z.number().default(0)
      .describe("Total amount in paise").optional(),

    deliveryChargePaise: z.number().default(0)
      .describe("Delivery charge in paise").optional(),

    subtotalPaise: z.number().default(0)
      .describe("Subtotal in paise").optional(),

    orderid: z.string().default("")
      .describe("Order ID").optional(),
    error: z.string().describe("Error message").optional(),
    ragContext: z.string().describe("Retrieved payment, timing, and delivery policies").optional(),
    answer: z.string().describe("Final customer-facing answer").optional(),
  });

  const checkoutGraph = new StateGraph(cartState)
  .addNode("validate", validate)
  .addNode("checkStockAvailability", checkStockAvailability)
  .addNode("calculateSubtotal", calculateSubtotal)
  .addNode("calculateDeliveryCharge", calculateDeliveryCharge)
  .addNode("retrievePolicies", retrievePolicies)
  .addNode("buildAnswer", buildAnswer)
  .addEdge(START, "validate")
  .addConditionalEdges("validate", (state) => {
    return state.error
      ? "retrievePolicies"
      : "checkStockAvailability";
  }, ["retrievePolicies", "checkStockAvailability"])
  .addConditionalEdges(
    "checkStockAvailability",
    (state) => {
      return state.error
        ? "retrievePolicies"
        : "calculateSubtotal";
    },
    ["retrievePolicies", "calculateSubtotal"]
  )
  .addEdge("calculateSubtotal", "calculateDeliveryCharge")
  .addEdge("calculateDeliveryCharge", "retrievePolicies")
  .addEdge("retrievePolicies", "buildAnswer")
  .addEdge("buildAnswer", END)
  .compile();

  export async function executeCart(itemid, quantity) {
    const result = await checkoutGraph.invoke({
      itemid,
      quantity
    });
  
    if (result.error) {
      return {
        success: false,
        error: result.error,
        answer: result.answer
      };
    }
  
    return {
      success: true,
      orderid: result.orderid,
      itemid: result.itemid,
      itemName: result.itemName,
      quantity: result.quantity,
      price: result.price,
      stock: result.stock,
      subtotalPaise: result.subtotalPaise,
      deliveryChargePaise: result.deliveryChargePaise,
      totalAmountPaise: result.totalAmountPaise,
      answer: result.answer
    };
  }

