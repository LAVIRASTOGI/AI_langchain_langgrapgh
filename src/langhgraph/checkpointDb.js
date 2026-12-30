import "dotenv/config";

import { MongoClient } from "mongodb";

import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";


// 1. Create MongoDB client

const client = new MongoClient(
  process.env.MONGODB_URI
);

export const dbName = process.env.MONGODB_DB_NAME;

// 2. Connect to MongoDB

await client.connect();

console.log("MongoDB connected successfully");


// 3. Initialize MongoDB checkpointer

export const checkpointer = new MongoDBSaver({
  client,

  dbName: dbName,

  checkpointCollectionName: "checkpoints",

  checkpointWritesCollectionName: "checkpoint_writes"
});


// 4. Initialize indexes if supported by installed version

if (typeof checkpointer.setup === "function") {
  const errors = await checkpointer.setup();

  if (Array.isArray(errors) && errors.length) {
    throw new AggregateError(
      errors,
      "Checkpoint setup failed"
    );
  }
}

export { client };