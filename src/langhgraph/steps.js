import { menuAvailability, menuItems } from "../basic/menuconstant.js"
import crypto from "crypto";
const { ChatOllama } = await import("@langchain/ollama");
const { OLLAMA_HOST, OLLAMA_MODEL } = await import("../../knowledge-base/rag/config.js");


//1. step to validate the item and quantity
export function validate({ itemid, quantity }) {
    
    if (!itemid)
        return {
            error: "Item is required"
        }

    if (!Number.isInteger(quantity) || quantity < 1)
        return {
            error: "Quantity must be a number(integer) and greater than 0"
        }

    return {}
}

// 2.step to check the stock availability of the item
export function checkStockAvailability({ itemid, quantity }) {

    let item = menuItems.find(item => item.id === itemid);
    let stock = menuAvailability[itemid]?.stock ?? 0;
    let price = item?.price;
    if (!price)
        return {
            error: "Item price not found"
        }
    if (!item)
        return {
            error: "Item not found"
        }
    if (stock < quantity)
        return {
            error: "Stock not available"
        }
    return {
        price,
        stock,
        itemName: item.name
    }
}
//3. calculate subtotal of the order
export function calculateSubtotal({ price, quantity }) {
    // paise to rupees conversion
    let subtotal = price * quantity;
    return {
        subtotalPaise: subtotal
    }
}

//4. calculate delivery charge
export function calculateDeliveryCharge({subtotalPaise}) {
  let deliveryCharge = 0;
    if(subtotalPaise < 10000)
        return {
            error: "Subtotal must be greater than 100"
        }
     else if(subtotalPaise >= 10000 && subtotalPaise <= 50000)
       deliveryCharge = 4000;
     else
        deliveryCharge = 0;

    return {
        deliveryChargePaise: deliveryCharge,
        totalAmountPaise: subtotalPaise + deliveryCharge,
        orderid:crypto.randomUUID()
    }
}

function paiseToRupees(paise = 0) {
    return (paise / 100).toFixed(2);
}

export async function retrievePolicies() {
    const { retrievePolicyContext } = await import("../../knowledge-base/rag/ask.js");
    const ragContext = await retrievePolicyContext(
        "restaurant payment methods, opening timings, and delivery charges",
        3
    );

    return { ragContext };
}

export async function buildAnswer(state) {
   
    const model = new ChatOllama({
        baseUrl: OLLAMA_HOST,
        model: OLLAMA_MODEL,
        temperature: 0
    });

    const checkoutSummary = state.error
        ? `Checkout failed: ${state.error}`
        : [
            `Item: ${state.itemName ?? state.itemid}`,
            `Quantity: ${state.quantity}`,
            `Price per item: ₹${paiseToRupees(state.price)}`,
            `Subtotal: ₹${paiseToRupees(state.subtotalPaise)}`,
            `Delivery charge: ₹${paiseToRupees(state.deliveryChargePaise)}`,
            `Total: ₹${paiseToRupees(state.totalAmountPaise)}`,
            `Order ID: ${state.orderid}`
        ].join("\n");

    const response = await model.invoke([
        {
            role: "system",
            content: `You are a restaurant assistant for Namaste Delivery Eats.
Write one complete customer-facing checkout answer.
Use only the checkout result and the policy context.
Include payment methods, timings, and delivery rules from the policy context.
Convert nothing yourself if rupee amounts are already given.
If checkout failed, explain the error clearly and still mention relevant policies.
Keep the reply short and direct.`
        },
        {
            role: "user",
            content: `Checkout result:\n${checkoutSummary}\n\nPolicy context:\n${state.ragContext || "No policy context found."}`
        }
    ]);

    return {
        answer: response.content
    };
}




// console.log( await assembleStepsCheckout({itemid: "paneer_roll", quantity: 2}));