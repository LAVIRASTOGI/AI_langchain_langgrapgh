# LangChain Learning Guide

LangChain is used here to build a **tool-calling agent**.

The model does not look up the menu by itself. It chooses a tool, the tool returns real data, and the model writes the final answer from that data.

## What we are creating

A restaurant agent that can answer questions such as:

- What is on the menu?
- Is paneer roll available?
- What are the restaurant timings?
- Can 2 paneer rolls be delivered, and what is the delivery charge?

There are two versions of the same idea:

1. a manual agent loop in `agent.js`
2. a ready-made LangChain agent in `langchainagentmoreautomatic.js`

## Files

| File | Role |
|---|---|
| `src/basic/menuconstant.js` | Menu items, ids, prices in paise, and stock |
| `src/basic/menu.js` | Functions that list items and check stock |
| `src/langchain/tool.js` | LangChain tools the model is allowed to call |
| `src/langchain/prompt.js` | System prompt and tool-routing rules |
| `src/langchain/agent.js` | Manual tool-calling loop |
| `src/langchain/langchainagentmoreautomatic.js` | Same agent using LangChain `createAgent()` |
| `src/langchain/chat.js` | Runs both agents with one question |
| `knowledge-base/rag/ask.js` | RAG helper used by `policyTool` |
| `src/langhgraph/checkout.js` | Checkout graph used by `checkoutTool` |

## Step 1: Keep the data and functions separate

The model should not invent menu data.

- `menuconstant.js` stores the real items, for example `paneer_roll`
- `menu.js` contains `listAllItemsInMenu()` and `checkStockAvailabilityOfItem()`

Prices are in paise:

- Paneer Roll: `10000` = ₹100
- French Fries: `6000` = ₹60

## Step 2: Wrap functions as LangChain tools

File: `src/langchain/tool.js`

A tool has:

- a `name`
- a `description` that tells the model when to use it
- a `schema` that tells the model which arguments to pass
- a function that runs when the model calls it

Current tools:

| Tool name | What it does |
|---|---|
| `listAllItemsInMenuTool` | Returns menu items, ids, names, and prices |
| `checkStockAvailabilityOfItemTool` | Checks stock for one item id, such as `paneer_roll` |
| `policyTool` | Retrieves payment, timing, and delivery notes from RAG |
| `checkoutTool` | Runs the LangGraph checkout flow for an item id and quantity |

The model sees the tool descriptions. Your JavaScript functions do the real work.

## Step 3: Write the system prompt

File: `src/langchain/prompt.js`

The prompt tells the model:

- answer only from tool results
- never invent items, prices, stock, or policies
- list the menu before choosing an item id
- use `checkoutTool` for a specific item and quantity
- use `policyTool` for general delivery, timing, or payment questions
- convert paise to rupees when speaking to the customer

This prompt is the agent's instruction sheet.

## Step 4: Build the manual agent loop

File: `src/langchain/agent.js`

This is the learning version. You can see every step.

1. Create `ChatOllama` with `qwen3:4b`.
2. Bind the tools with `model.bindTools(tools)`.
3. Send the system prompt and the user question.
4. If the model returns tool calls, run those tools.
5. Put each tool result back into the message list.
6. Call the model again.
7. Stop when the model returns a normal answer and no more tool calls.

That loop is the core of a tool-calling agent.

## Step 5: Build the automatic LangChain agent

File: `src/langchain/langchainagentmoreautomatic.js`

This file does the same job with LangChain helpers:

- `createAgent()` builds the agent
- `modelCallLimitMiddleware()` stops the loop after 10 model calls
- `agent.invoke()` runs the question

Use this after you understand the manual loop in `agent.js`.

## Step 6: Run a question

File: `src/langchain/chat.js`

1. Set `question`.
2. Run:

```bash
node .\src\langchain\chat.js
```

Example questions:

```js
const question = "What is the minimum order amount for delivery?";
const question = "Is paneer roll available?";
const question = "Do you have 2 paneer rolls available and can they be delivered? What is the delivery charge?";
const question = "What are the restaurant timings?";
```

Before policy or checkout questions, ingest RAG:

```bash
npm run rag:ingest
```

## Step 7: Watch the tool calls

When the agent runs, the terminal prints tool names and arguments.

For a stock question you should see something like:

```text
listAllItemsInMenuTool
checkStockAvailabilityOfItemTool { id: 'paneer_roll' }
```

For a delivery question you may also see:

```text
policyTool
```

or:

```text
checkoutTool { itemid: 'paneer_roll', quantity: 2 }
```

If the model answers without tools, it is guessing. The prompt tells it not to do that.

## How a question moves through LangChain

```text
User question
    ↓
System prompt + tools
    ↓
Model decides which tool to call
    ↓
Tool returns menu, stock, RAG notes, or checkout data
    ↓
Model writes the final customer answer
```

## Learning checks

1. Ask for the menu and confirm the items match `menuconstant.js`.
2. Ask for paneer roll stock and confirm it uses id `paneer_roll`.
3. Ask for timings and confirm the answer comes from `timings.md`.
4. Ask for 2 paneer rolls with delivery and confirm the total uses ₹100 each plus the delivery rule.
5. Ask for veg sandwich and confirm it is out of stock.

## Common mistakes

- Passing the dish name to the stock tool instead of the item id.
- Forgetting that prices are stored in paise.
- Asking policy questions before RAG ingest.
- Treating checkout as a placed order. In this project, checkout is only an estimate.
