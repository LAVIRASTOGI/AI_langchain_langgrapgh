// import { InMemoryStore } from "@langchain/langgraph";

// export const store = new InMemoryStore();


// // Retrieve existing preferences

// export async function getFoodPreferences(userId) {

//   const memory = await store.get(
//     [userId, "preferences"],
//     "food"
//   );

//   return memory?.value ?? {};
// }


// // Save or update preferences

// export async function saveFoodPreferences(
//   userId,
//   newPreferences
// ) {

//   const namespace = [userId, "preferences"];


//   // Retrieve existing preferences

//   const existingPreferences =
//     await getFoodPreferences(userId);


//   // Merge old and new preferences

//   const updatedPreferences = {
//     ...existingPreferences,
//     ...newPreferences
//   };


//   // Save updated preferences

//   await store.put(
//     namespace,
//     "food",
//     updatedPreferences
//   );

//   return updatedPreferences;
// }
// import { InMemoryStore } from "@langchain/langgraph";
import { MongoDBStore } from "@langchain/langgraph-checkpoint-mongodb";
import { createHash } from "node:crypto";
import { client, dbName } from "./checkpointDb.js";


// =============================================
// 1. INITIALIZE LONG-TERM MEMORY STORE
// =============================================

// export const store = new InMemoryStore();

// db

export const store = new MongoDBStore({

  client: client,

  dbName:dbName,

  collectionName: "long_term_memory"

});


// Initialize indexes when supported

if (typeof store.setup === "function") {

  await store.setup();

}

console.log("MongoDB long-term memory initialized");


// =============================================
// 2. DEFINE MEMORY SECTIONS
// =============================================

const MEMORY_SECTIONS = {

  food: {
    namespace: "preferences",
    key: "food"
  },

  payment: {
    namespace: "preferences",
    key: "payment"
  },

  language: {
    namespace: "preferences",
    key: "language"
  },

  profile: {
    namespace: "profile",
    key: "personal_details"
  }

};


// =============================================
// 3. VALIDATE USER ID
// =============================================

function validateUserId(userId) {

  if (
    typeof userId !== "string" ||
    !userId.trim()
  ) {

    throw new Error("Valid User ID is required");

  }

}


// =============================================
// 4. GET MEMORY SECTION
// =============================================

export async function getMemorySection(
  userId,
  section
) {

  validateUserId(userId);


  if (!Object.hasOwn(MEMORY_SECTIONS, section)) {

    throw new Error(
      `Invalid memory section: ${section}`
    );

  }

  const config = MEMORY_SECTIONS[section];


  const namespace = [
    userId,
    config.namespace
  ];


  const memory = await store.get(
    namespace,
    config.key
  );

  const value = memory?.value ?? {};

  if (section === "food") {
    return sanitizeFoodMemory(value);
  }

  return value;

}

function isLikelyFoodName(value) {
  const text = String(value ?? "").trim();
  if (!text) return false;

  return !/\b(budget|rupees?|upi|payment|payments|language|prefer|preferred|vegetarian|non-vegetarian|vegan|name is|my name)\b/i
    .test(text);
}

function sanitizeFoodMemory(food = {}) {
  const sanitized = { ...food };

  for (const key of ["favouriteFood", "dislikedFood"]) {
    if (Array.isArray(sanitized[key])) {
      sanitized[key] = sanitized[key].filter(isLikelyFoodName);
    }
  }

  return sanitized;
}


// =============================================
// 5. SAVE OR UPDATE MEMORY SECTION
// =============================================

export async function saveMemorySection(
  userId,
  section,
  newData
) {

  validateUserId(userId);


  if (!Object.hasOwn(MEMORY_SECTIONS, section)) {

    throw new Error(
      `Invalid memory section: ${section}`
    );

  }

  const config = MEMORY_SECTIONS[section];


  const namespace = [
    userId,
    config.namespace
  ];


  // Retrieve existing memory

  const existingData =
    await getMemorySection(
      userId,
      section
    );

  if (section === "food") {
    newData = sanitizeFoodMemory(newData);
  }


  // Remove undefined values

  const validData = Object.fromEntries(

    Object.entries(newData).filter(

      ([key, value]) => value !== undefined

    )

  );


  const listKeys = new Set([
    "favouriteFood",
    "dislikedFood",
    "allergies",
    "favouriteCuisine"
  ]);

  // Merge old and new memory. List fields keep earlier items.

  const updatedData = {

    ...existingData,

    ...validData

  };

  for (const key of listKeys) {

    if (Array.isArray(existingData[key]) || Array.isArray(validData[key])) {

      updatedData[key] = [

        ...new Set([

          ...(existingData[key] ?? []),

          ...(validData[key] ?? [])

        ])

      ];

    }

  }


  // Save updated memory

  await store.put(

    namespace,

    config.key,

    updatedData

  );


  return updatedData;

}


// =============================================
// 6. GET FOOD PREFERENCES
// =============================================

export async function getFoodPreferences(
  userId
) {

  return getMemorySection(
    userId,
    "food"
  );

}


// =============================================
// 7. SAVE FOOD PREFERENCES
// =============================================

export async function saveFoodPreferences(
  userId,
  preferences
) {

  return saveMemorySection(

    userId,

    "food",

    preferences

  );

}


// =============================================
// 8. SAVE CUSTOMER FEEDBACK
// EPISODIC MEMORY
// =============================================

export async function saveCustomerFeedback(
  userId,
  feedback
) {

  validateUserId(userId);


  const namespace = [
    userId,
    "experiences"
  ];


  // Create a consistent ID for identical feedback.
  // This prevents duplicate records for identical data.

  const feedbackId = createHash("sha256")

    .update(JSON.stringify(feedback))

    .digest("hex");


  await store.put(

    namespace,

    feedbackId,

    feedback

  );


  return {

    feedbackId,

    ...feedback

  };

}


// =============================================
// 9. GET CUSTOMER EXPERIENCES
// =============================================

export async function getCustomerExperiences(
  userId
) {

  validateUserId(userId);


  const memories = await store.search(

    [userId, "experiences"],

    {
      limit: 10
    }

  );


  return memories.map(

    memory => memory.value

  );

}


// =============================================
// 10. GET COMPLETE CUSTOMER MEMORY
// =============================================

export async function getCustomerMemory(userId) {

  validateUserId(userId);


  const [

    food,

    payment,

    language,

    profile,

    experiences

  ] = await Promise.all([

    getMemorySection(userId, "food"),

    getMemorySection(userId, "payment"),

    getMemorySection(userId, "language"),

    getMemorySection(userId, "profile"),

    getCustomerExperiences(userId)

  ]);


  return {

    profile,

    preferences: {

      food,

      payment,

      language

    },

    experiences

  };

}