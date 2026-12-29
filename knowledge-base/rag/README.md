# RAG Learning Guide

RAG means **Retrieval-Augmented Generation**.

Instead of asking the model to remember restaurant policies, we:

1. store the policy notes in a vector database
2. retrieve the notes that match the question
3. give those notes to the model so it can answer

In this project, RAG is used for **payment**, **timings**, and **delivery** rules.

## What we are creating

A small policy search system:

- read markdown files from `knowledge-base/`
- convert each note into an embedding
- save the embeddings in Qdrant
- retrieve the closest notes for a question
- optionally ask `qwen3:4b` to write a short answer

## Files

| File | Role |
|---|---|
| `knowledge-base/payment.md` | Payment methods |
| `knowledge-base/timings.md` | Opening hours |
| `knowledge-base/delivery.md` | Minimum order and delivery charges |
| `knowledge-base/rag/config.js` | Loads `.env`, creates the embedding model, stores Qdrant settings |
| `knowledge-base/rag/ingest.js` | Reads the markdown files and saves them in Qdrant |
| `knowledge-base/rag/ask.js` | Retrieves matching notes and answers a policy question |
| `knowledge-base/rag/sparse.js` | Helper for keyword-style sparse vectors, if you experiment with hybrid search |

## Step 1: Write the knowledge base

Create one markdown file per topic.

`knowledge-base/payment.md`

```md
Namaste Delivery Eats – Payment Methods
Customers can pay using:
- UPI (Google Pay, PhonePe, Paytm)
- credit card
- Cash on delivery (COD)
```

`knowledge-base/timings.md`

```md
Namaste Delivery Eats – Timings
- Open every day from 11:00 AM to 10:00 PM (IST).
- Orders are accepted during opening hours only.
```

`knowledge-base/delivery.md`

```md
- The minimum food order amount for delivery is ₹100.
- Orders below ₹100 are not eligible for delivery.
- Food orders from ₹100 to ₹500 (inclusive) have a delivery charge of ₹40.
- Food orders above ₹500 qualify for free delivery.
```

These files are the source of truth. If you edit them, run ingest again.

## Step 2: Configure embeddings and Qdrant

File: `knowledge-base/rag/config.js`

This file:

- loads `.env`
- sets the chat model: `qwen3:4b`
- sets the embedding model: `qwen3-embedding:0.6b`
- sets the Qdrant collection: `restaurant_knowledge`

An **embedding** is a list of numbers that represents the meaning of text. Similar questions and notes get similar vectors.

## Step 3: Ingest the documents

File: `knowledge-base/rag/ingest.js`

Run:

```bash
npm run rag:ingest
```

What ingest does:

1. Reads every `.md` file in `knowledge-base/`.
2. Splits long text into chunks with `RecursiveCharacterTextSplitter`.
3. Checks whether the Qdrant collection already exists.
4. If the collection is new, creates it and stores all chunks.
5. If the collection already exists, compares each file with a `contentHash`.
6. Adds new files, updates changed files, and skips unchanged files.

Important details:

- `contentHash` is a fingerprint of the file text. If the text did not change, ingest does not rewrite that file.
- Qdrant stores both the vector and the original text.
- LangChain's `QdrantVectorStore.fromDocuments()` creates the collection if it does not exist.

## Step 4: Retrieve notes

File: `knowledge-base/rag/ask.js`

`retrievePolicyContext(question)`:

1. Opens the existing Qdrant collection.
2. Embeds the user question.
3. Finds the closest chunks with `similaritySearch`.
4. Returns the original policy text plus the source file name.

Example retrieved context:

```text
[1] (delivery.md)
- The minimum food order amount for delivery is ₹100.
- Food orders from ₹100 to ₹500 (inclusive) have a delivery charge of ₹40.
```

This retrieved text is what later agents use. The model should answer from this context, not from memory.

## Step 5: Ask a policy question

Run:

```bash
npm run rag:ask -- "What are the restaurant timings?"
```

Or:

```bash
node knowledge-base/rag/ask.js "What is the minimum order amount for delivery?"
node knowledge-base/rag/ask.js "Do you accept COD?"
node knowledge-base/rag/ask.js "What is the delivery charge for an order of ₹200?"
```

`askPolicy()` does two things:

1. retrieve the matching policy notes
2. send those notes to `qwen3:4b` and return a short answer

## Step 6: Use RAG from the agents

RAG is not only a standalone script.

- `src/langchain/tool.js` → `policyTool` calls `retrievePolicyContext()`
- `src/langhgraph/steps.js` → `retrievePolicies()` also calls `retrievePolicyContext()`

That is how checkout and question-answering get payment, timing, and delivery rules.

## How to check that RAG is working

1. Run ingest.
2. Ask a timings question.
3. Confirm the answer mentions **11:00 AM to 10:00 PM IST**.
4. Edit `knowledge-base/timings.md`.
5. Run ingest again. It should say the file was updated.
6. Ask the timings question again and confirm the new text appears.

## Common mistakes

- Asking a policy question before running ingest.
- Changing a markdown file and forgetting to ingest again.
- Expecting RAG to know menu stock. Stock lives in `src/basic/menuconstant.js`, not in the policy files.
- Putting secrets in source code. Keep Qdrant keys in `.env`.
