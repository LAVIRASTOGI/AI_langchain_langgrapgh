import { tool } from "@langchain/core/tools";
import { z } from "zod";

import {

  saveMemorySection,

  saveCustomerFeedback

} from "../langhgraph/store.js";


// =============================================
// 1. GET USER ID FROM RUNTIME CONFIG
// =============================================

function getUserId(config) {

  return (

    config?.configurable?.user_id ??

    config?.config?.configurable?.user_id

  );

}


// =============================================
// 2. FOOD PREFERENCES SCHEMA
// =============================================

function normalizeText(value) {
  return String(value ?? "").trim();
}

function isLikelyFoodName(value) {
  const text = normalizeText(value);
  if (!text) return false;

  return !/\b(budget|rupees?|upi|payment|payments|language|prefer|preferred|vegetarian|non-vegetarian|vegan|name is|my name)\b/i
    .test(text);
}

function toStringList(value) {
  if (Array.isArray(value)) {
    return value.map(normalizeText).filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/,| and /i)
      .map(normalizeText)
      .filter(Boolean);
  }

  return undefined;
}

function toFoodList(value) {
  return toStringList(value)?.filter(isLikelyFoodName);
}

function normalizeDiet(value) {
  const text = normalizeText(value).toLowerCase();
  if (!text) return undefined;
  if (["veg", "vegetarian", "pure veg"].includes(text)) return "vegetarian";
  if (["non-veg", "non veg", "nonvegetarian", "non-vegetarian"].includes(text)) {
    return "non-vegetarian";
  }
  if (text === "vegan") return "vegan";
  if (["none", "no preference", "no-preference"].includes(text)) {
    return "no-preference";
  }
  return text;
}

function normalizeSpiceLevel(value) {
  const text = normalizeText(value).toLowerCase();
  if (!text) return undefined;
  if (["low", "less", "less spicy", "mild", "not spicy", "less spice"].includes(text)) {
    return "low";
  }
  if (["medium", "medium spicy", "moderate"].includes(text)) return "medium";
  if (["high", "spicy", "very spicy", "hot", "extra spicy"].includes(text)) {
    return "high";
  }
  return text;
}

function normalizeBudget(value) {
  if (typeof value === "number") return value;
  const amount = Number(String(value ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? amount : undefined;
}

const foodSchema = z.object({

  diet: z.string().optional(),

  spiceLevel: z.string().optional(),

  favouriteFood: z.union([
    z.array(z.string().min(1).max(100)),
    z.string().min(1).max(200)
  ]).optional(),

  dislikedFood: z.union([
    z.array(z.string().min(1).max(100)),
    z.string().min(1).max(200)
  ]).optional(),

  allergies: z.union([
    z.array(z.string().min(1).max(100)),
    z.string().min(1).max(200)
  ]).optional(),

  favouriteCuisine: z.union([
    z.array(z.string().min(1).max(100)),
    z.string().min(1).max(200)
  ]).optional(),

  preferredBeverage: z.string()
    .min(1)
    .max(100)
    .optional(),

  budgetPerMeal: z.union([
    z.number().positive(),
    z.string().min(1).max(50)
  ]).describe(
    "Customer budget per meal in Indian rupees"
  ).optional()

});

function normalizeFoodPreferences(food = {}) {
  const normalized = {};
  const diet = normalizeDiet(food.diet);
  const spiceLevel = normalizeSpiceLevel(food.spiceLevel);
  const favouriteFood = toFoodList(food.favouriteFood);
  const dislikedFood = toFoodList(food.dislikedFood);
  const allergies = toStringList(food.allergies);
  const favouriteCuisine = toStringList(food.favouriteCuisine);
  const budgetPerMeal = normalizeBudget(food.budgetPerMeal);

  if (["vegetarian", "non-vegetarian", "vegan", "no-preference"].includes(diet)) {
    normalized.diet = diet;
  }
  if (["low", "medium", "high"].includes(spiceLevel)) {
    normalized.spiceLevel = spiceLevel;
  }
  if (favouriteFood?.length) normalized.favouriteFood = favouriteFood;
  if (dislikedFood?.length) normalized.dislikedFood = dislikedFood;
  if (allergies?.length) normalized.allergies = allergies;
  if (favouriteCuisine?.length) normalized.favouriteCuisine = favouriteCuisine;
  if (food.preferredBeverage) normalized.preferredBeverage = food.preferredBeverage;
  if (budgetPerMeal) normalized.budgetPerMeal = budgetPerMeal;

  return normalized;
}


// =============================================
// 3. PAYMENT PREFERENCES SCHEMA
// =============================================

const paymentSchema = z.object({

  preferredMethod: z.string()

    .min(1)

    .max(50)

    .describe(
      "Preferred payment method, such as UPI or cash"
    )

    .optional()

});


// =============================================
// 4. LANGUAGE PREFERENCES SCHEMA
// =============================================

const languageSchema = z.object({

  preferredLanguage: z.string()

    .min(1)

    .max(50)

    .describe(
      "Preferred response language"
    )

    .optional()

});


// =============================================
// 5. CUSTOMER PROFILE SCHEMA
// =============================================

const profileSchema = z.object({

  displayName: z.string()

    .min(1)

    .max(100)

    .describe(
      "Customer's preferred display name"
    )

    .optional()

});


// =============================================
// 6. SAVE CUSTOMER PREFERENCES TOOL
// SEMANTIC MEMORY
// =============================================

export const saveCustomerPreferencesTool = tool(

  async (rawData, config) => {

    const data =
      rawData?.arguments && typeof rawData.arguments === "object"
        ? { ...rawData, ...rawData.arguments }
        : rawData;


    // Retrieve user ID from runtime configuration

    const userId = getUserId(config);


    if (!userId) {

      return JSON.stringify({

        success: false,

        message: "User ID is missing"

      });

    }


    console.log("saveCustomerPreferencesTool args:", JSON.stringify(data));

    const savedData = {};
    const normalizedData = {
      ...data,
      food: data.food ? normalizeFoodPreferences(data.food) : undefined
    };


    // Iterate over supplied preference sections

    for (const [section, preferences] of
      Object.entries(normalizedData)) {


      // Skip undefined and empty sections

      if (
        !preferences ||
        Object.keys(preferences).length === 0
      ) {

        continue;

      }


      // Save each provided memory section

      savedData[section] =
        await saveMemorySection(

          userId,

          section,

          preferences

        );

    }


    // Check whether any information was saved

    if (Object.keys(savedData).length === 0) {

      return JSON.stringify({

        success: false,

        message: "No preferences provided"

      });

    }


    return JSON.stringify({

      success: true,

      message: "Customer preferences saved successfully",

      data: savedData

    });

  },

  {

    name: "saveCustomerPreferencesTool",


    description: `
      Save or update long-term customer information.

      Supported memory sections:

      1. food:
         Diet, spice level, favourite foods,
         disliked foods, allergies, cuisines,
         preferred beverage and meal budget.

      2. payment:
         Preferred payment method.

      3. language:
         Preferred response language.

      4. profile:
         Customer display name.

      Use this tool when the customer explicitly
      asks to remember, save or update information.

      Save only information explicitly provided
      by the customer.

      Do not save temporary food orders,
      assumptions or restaurant information
      as customer preferences.

      Preserve existing list entries when the
      customer asks to add another preference.

      Do not store passwords, card details,
      payment credentials or sensitive identifiers.
    `,


    schema: z.object({

      food: foodSchema.optional(),

      payment: paymentSchema.optional(),

      language: languageSchema.optional(),

      profile: profileSchema.optional()

    })

  }

);


// =============================================
// 7. SAVE CUSTOMER FEEDBACK TOOL
// EPISODIC MEMORY
// =============================================

export const saveCustomerFeedbackTool = tool(

  async (data, config) => {


    // Get user ID

    const userId = getUserId(config);


    if (!userId) {

      return JSON.stringify({

        success: false,

        message: "User ID is missing"

      });

    }


    // Save the customer-reported experience

    const feedback = await saveCustomerFeedback(

      userId,

      data

    );


    return JSON.stringify({

      success: true,

      message: "Customer feedback saved successfully",

      feedback

    });

  },

  {

    name: "saveCustomerFeedbackTool",


    description: `
      Save a customer-reported food experience
      or feedback as long-term episodic memory.

      Use when the customer explicitly asks to
      record feedback or remember a food experience.

      Save the item name, feedback and rating
      if provided by the customer.

      Never invent a rating, feedback
      or previous purchase.
    `,


    schema: z.object({

      item: z.string()

        .min(1)

        .max(100)

        .describe("Food item name"),


      feedback: z.string()

        .min(1)

        .max(500)

        .describe("Customer-reported experience"),


      rating: z.number()

        .int()

        .min(1)

        .max(5)

        .describe("Customer rating from 1 to 5")

        .optional()

    })

  }

);

export function extractCustomerMemoryFromText(text) {
  const source = String(text ?? "");
  const extracted = {};

  const nameMatch = source.match(
    /(?:my name is|i am|i'm)\s+([A-Z][a-zA-Z]+)/i
  );
  if (nameMatch && !/vegetarian|vegan|hungry/i.test(nameMatch[1])) {
    extracted.profile = { displayName: nameMatch[1] };
  }

  const food = {};

  if (/\bvegetarian\b/i.test(source) && !/\bnon[-\s]?vegetarian\b/i.test(source)) {
    food.diet = "vegetarian";
  } else if (/\bnon[-\s]?vegetarian\b|\bnon[-\s]?veg\b/i.test(source)) {
    food.diet = "non-vegetarian";
  } else if (/\bvegan\b/i.test(source)) {
    food.diet = "vegan";
  }

  if (/\bless spicy\b|\bmild\b|\blow spice\b/i.test(source)) {
    food.spiceLevel = "low";
  } else if (/\bmedium spicy\b|\bmedium spice\b/i.test(source)) {
    food.spiceLevel = "medium";
  } else if (/\bvery spicy\b|\bextra spicy\b|\bhigh spice\b/i.test(source)) {
    food.spiceLevel = "high";
  }

  const favouriteMatch = source.match(
    /favourite foods?(?: are| is)?\s+(.+?)(?=,\s*(?:my|i|and my)\b|[.!\n]|$)/i
  );
  if (favouriteMatch) {
    food.favouriteFood = toFoodList(favouriteMatch[1]);
  }

  const budgetMatch = source.match(
    /budget(?: is| of)?\s*(?:₹|rs\.?|inr)?\s*(\d+)/i
  );
  if (budgetMatch) {
    food.budgetPerMeal = Number(budgetMatch[1]);
  }

  if (Object.keys(food).length > 0) {
    extracted.food = food;
  }

  const paymentMatch = source.match(
    /(?:prefer|preferred|paying through|pay(?:ing)? (?:with|by|through))\s+(upi|cash|card|credit card|debit card)/i
  ) || source.match(/\b(upi|cash)\b/i);
  if (paymentMatch) {
    extracted.payment = {
      preferredMethod: paymentMatch[1].toUpperCase() === "UPI"
        ? "UPI"
        : paymentMatch[1]
    };
  }

  const languageMatch = source.match(
    /(?:preferred language is|language is|prefer(?:red)? language)\s+([A-Za-z]+)/i
  );
  if (languageMatch) {
    extracted.language = { preferredLanguage: languageMatch[1] };
  }

  return extracted;
}

export function isRememberRequest(text) {
  return /\b(remember|save|update my|my preference)\b/i.test(String(text ?? ""));
}