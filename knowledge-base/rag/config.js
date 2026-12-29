import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { OllamaEmbeddings } from "@langchain/ollama";

const ragDir = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({ path: path.resolve(ragDir, "../../.env") });

function readEnv(name, fallback = "") {
  const value = process.env[name] ?? fallback;
  return String(value).replace(/^["']|["']$/g, "");
}

export const KNOWLEDGE_BASE_DIR = path.resolve(ragDir, "..");
export const OLLAMA_HOST = readEnv("OLLAMA_HOST", "http://localhost:11434");
export const OLLAMA_MODEL = readEnv("OLLAMA_MODEL", "qwen3:4b");
export const EMBEDDING_MODEL = readEnv("OLLAMA_EMBEDDING_MODEL", "qwen3-embedding:0.6b");
export const QDRANT_HOST = readEnv("QDRANT_HOST");
export const QDRANT_API_KEY = readEnv("QDRANT_API_KEY");
export const QDRANT_COLLECTION = readEnv("QDRANT_COLLECTION", "restaurant_knowledge");

// this is the embeddings model used to embed the text into a vector
export const embeddings = new OllamaEmbeddings({
  model: EMBEDDING_MODEL,
  baseUrl: OLLAMA_HOST,
});

// this is the qdrant config used to store the vectors in the qdrant collection
export const qdrantConfig = {
  url: QDRANT_HOST,
  apiKey: QDRANT_API_KEY,
  collectionName: QDRANT_COLLECTION,
};
