# Namaste Eats AI Agent — Learning Project

This project is a step-by-step restaurant assistant. It starts with a basic Ollama tool-calling loop, then adds LangChain, RAG, and LangGraph.

Use the three learning guides:

| Guide | Folder | What you learn |
|---|---|---|
| [RAG](knowledge-base/rag/README.md) | `knowledge-base/` | Store restaurant policies in Qdrant and answer from retrieved notes |
| [LangChain](src/langchain/README.md) | `src/langchain/` | Build a tool-calling agent with LangChain |
| [LangGraph](src/langhgraph/README.md) | `src/langhgraph/` | Turn the same flow into a graph with nodes, edges, and state |

The folder is named `langhgraph` in this repo. That is the LangGraph code.

## What we are creating

A restaurant assistant for **Namaste Lavi Eats** that can:

- list menu items and prices
- check stock
- answer delivery, timing, and payment questions from policy documents
- prepare a checkout estimate for an item and quantity

## Project map

```text
ai-agent/
├── src/basic/                 # first Ollama agent, no LangChain
│   ├── menuconstant.js        # menu items, ids, prices, stock
│   ├── menu.js                # menu and stock functions
│   ├── tools.js               # tool schemas for the model
│   ├── chat.js                # tool-calling loop
│   └── ask.js                 # run a question
├── knowledge-base/            # RAG source documents
│   ├── payment.md
│   ├── timings.md
│   ├── delivery.md
│   └── rag/                   # ingest + retrieve
├── src/langchain/             # LangChain agent
└── src/langhgraph/            # LangGraph checkout + question agent
```

## Setup

1. Install Node.js dependencies:

```bash
npm install
```

2. Start Ollama and pull the models used here:

```bash
ollama pull qwen3:4b
ollama pull qwen3-embedding:0.6b
```

3. Create a `.env` file in the project root. Do not commit it.

```env
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=qwen3:4b
QDRANT_HOST=your-qdrant-url
QDRANT_API_KEY=your-qdrant-api-key
QDRANT_COLLECTION=restaurant_knowledge
```

4. Load the policy documents into Qdrant:

```bash
npm run rag:ingest
```

## Suggested learning order

1. Read `src/basic/` to see tool calling without LangChain.
2. Follow [knowledge-base/rag/README.md](knowledge-base/rag/README.md).
3. Follow [src/langchain/README.md](src/langchain/README.md).
4. Follow [src/langhgraph/README.md](src/langhgraph/README.md).

## Prices

Menu prices in `src/basic/menuconstant.js` are stored in **paise**.

- `10000` paise = ₹100
- `100` paise = ₹1
