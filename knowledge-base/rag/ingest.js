import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { QdrantVectorStore } from "@langchain/qdrant";
import { QdrantClient } from "@qdrant/js-client-rest";
import {
  embeddings,
  KNOWLEDGE_BASE_DIR,
  QDRANT_COLLECTION,
  qdrantConfig,
} from "./config.js";

function hashContent(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

function createClient() {
  return new QdrantClient({
    url: qdrantConfig.url,
    apiKey: qdrantConfig.apiKey,
  });
}

async function collectionExists(client) {
  const collections = await client.getCollections();
  return collections.collections.some(
    (collection) => collection.name === QDRANT_COLLECTION
  );
}

async function loadKnowledgeBaseDocuments() {
  const files = (await fs.readdir(KNOWLEDGE_BASE_DIR)).filter((file) =>
    file.endsWith(".md")
  );

  const documents = [];

  for (const file of files) {
    const filePath = path.join(KNOWLEDGE_BASE_DIR, file);
    const content = (await fs.readFile(filePath, "utf8")).trim();

    documents.push(
      new Document({
        pageContent: content,
        metadata: {
          source: file,
          contentHash: hashContent(content),
        },
      })
    );
  }

  return documents;
}

async function getStoredFiles(client) {
  const storedFiles = new Map();
  let offset = undefined;

  do {
    const page = await client.scroll(QDRANT_COLLECTION, {
      limit: 100,
      offset,
      with_payload: true,
      with_vector: false,
    });

    for (const point of page.points) {
      const source = point.payload?.metadata?.source;
      if (!source) {
        continue;
      }

      const current = storedFiles.get(source) ?? {
        contentHash: point.payload?.metadata?.contentHash ?? null,
        ids: [],
      };

      current.ids.push(point.id);
      storedFiles.set(source, current);
    }

    offset = page.next_page_offset;
  } while (offset);

  return storedFiles;
}

async function splitDocuments(documents) {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 400,
    chunkOverlap: 50,
  });

  return splitter.splitDocuments(documents);
}

async function ingest() {
  const documents = await loadKnowledgeBaseDocuments();

  if (documents.length === 0) {
    throw new Error("No markdown files found in knowledge-base.");
  }

  const client = createClient();
  const exists = await collectionExists(client);

  if (!exists) {
    const chunks = await splitDocuments(documents);
    // fromDocuments() calls ensureCollection(), which creates the collection if needed
    await QdrantVectorStore.fromDocuments(chunks, embeddings, qdrantConfig);
    console.log(`Created collection: ${QDRANT_COLLECTION}`);
    console.log(`Loaded ${documents.length} files into ${chunks.length} chunks.`);
    return;
  }

  console.log(`Collection already exists: ${QDRANT_COLLECTION}`);

  const storedFiles = await getStoredFiles(client);
  const newOrChangedDocuments = documents.filter((document) => {
    const stored = storedFiles.get(document.metadata.source);
    return !stored || stored.contentHash !== document.metadata.contentHash;
  });

  if (newOrChangedDocuments.length === 0) {
    console.log("No new or changed files to ingest.");
    return;
  }

  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings,
    qdrantConfig
  );

  for (const document of newOrChangedDocuments) {
    if (storedFiles.has(document.metadata.source)) {
      await vectorStore.delete({
        ids: storedFiles.get(document.metadata.source).ids,
      });
      console.log(`Updated existing file: ${document.metadata.source}`);
    } else {
      console.log(`Adding new file: ${document.metadata.source}`);
    }
  }

  const chunks = await splitDocuments(newOrChangedDocuments);
  await vectorStore.addDocuments(chunks);

  console.log(
    `Ingested ${newOrChangedDocuments.length} new or changed files into ${chunks.length} chunks.`
  );
}

ingest().catch((error) => {
  console.error("Failed to ingest knowledge base:", error.message);
  process.exit(1);
});
