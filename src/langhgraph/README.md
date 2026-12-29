# LangGraph Learning Guide

LangGraph lets you build an agent as a **graph**:

- **nodes** do the work
- **edges** decide what runs next
- **state** carries data from one step to the next

This folder is named `langhgraph` in the repo. The library is LangGraph.

## What we are creating

Two LangGraph programs:

1. **Checkout graph** in `checkout.js`  
   Input is structured: `itemid` + `quantity`.  
   It validates the cart, checks stock, calculates totals, retrieves policies with RAG, and builds a full answer.

2. **Question graph** in `agent.js`  
   Input is a normal sentence, the same style used with the LangChain agent.  
   Example: "Do you have 2 paneer rolls available and can they be delivered?"

## Files

| File | Role |
|---|---|
| `src/langhgraph/steps.js` | Checkout node functions: validate, stock, subtotal, delivery, RAG, final answer |
| `src/langhgraph/checkout.js` | Checkout state, nodes, edges, and `executeCart()` |
| `src/langhgraph/agent.js` | Question-answering graph with an agent node and a tools node |
| `src/langhgraph/ask.js` | Runs the question graph |
| `src/langchain/tool.js` | Shared tools used by the question graph |
| `src/langchain/prompt.js` | Shared system prompt |
| `knowledge-base/rag/ask.js` | RAG retrieval used during checkout and policy questions |

## Part A: Checkout graph

### Step 1: Define the state

File: `src/langhgraph/checkout.js`

The state is the shared memory of the graph. It starts with:

- `itemid`
- `quantity`

Later nodes add:

- `itemName`, `price`, `stock`
- `subtotalPaise`, `deliveryChargePaise`, `totalAmountPaise`
- `orderid`
- `error`
- `ragContext`
- `answer`

Each node returns only the fields it wants to update.

### Step 2: Write the node functions

File: `src/langhgraph/steps.js`

| Node | Function | What it does |
|---|---|---|
| `validate` | `validate()` | Checks that item id and quantity are present |
| `checkStockAvailability` | `checkStockAvailability()` | Finds the item, checks stock, returns price |
| `calculateSubtotal` | `calculateSubtotal()` | `price * quantity` |
| `calculateDeliveryCharge` | `calculateDeliveryCharge()` | Applies the ₹100 minimum and delivery fee rules |
| `retrievePolicies` | `retrievePolicies()` | Uses RAG to fetch payment, timings, and delivery notes |
| `buildAnswer` | `buildAnswer()` | Asks the model to write one customer-facing answer |

Delivery rules used by the code:

- below ₹100: checkout fails
- ₹100 to ₹500: ₹40 delivery
- above ₹500: free delivery

### Step 3: Connect the nodes with edges

File: `src/langhgraph/checkout.js`

```text
START
  → validate
      → if error: retrievePolicies
      → else: checkStockAvailability
          → if error: retrievePolicies
          → else: calculateSubtotal
              → calculateDeliveryCharge
                  → retrievePolicies
                      → buildAnswer
                          → END
```

Important LangGraph rule: after you add nodes and edges, call `.compile()`. Only the compiled graph has `.invoke()`.

### Step 4: Run checkout

`checkout.js` currently exports `executeCart()`. To try it yourself, add a temporary call or use it through `checkoutTool`.

Example inputs:

```js
await executeCart("paneer_roll", 2);
await executeCart("cheese_pizza", 4);
await executeCart("french_fries", 1);
await executeCart("veg_sandwich", 1);
```

What to expect:

| Input | Result |
|---|---|
| `paneer_roll`, 2 | ₹200 + ₹40 delivery = ₹240 |
| `cheese_pizza`, 4 | ₹600, free delivery |
| `french_fries`, 1 | fails, below ₹100 minimum |
| `veg_sandwich`, 1 | fails, stock is 0 |

The graph should return a full answer, not only raw state. That answer is built from checkout numbers plus RAG policy text.

## Part B: Question-answering graph

The checkout graph needs an item id. A customer usually asks in plain language. The question graph handles that.

### Step 5: Reuse the LangChain tools

File: `src/langhgraph/agent.js`

This graph uses the same tools as the LangChain agent:

- `listAllItemsInMenuTool`
- `checkStockAvailabilityOfItemTool`
- `policyTool`
- `checkoutTool`

LangGraph does not replace the tools. It only changes how the loop is drawn.

### Step 6: Create two nodes

| Node | Job |
|---|---|
| `agent` | Calls the model with the conversation so far |
| `tools` | Runs any tool calls requested by the model |

The state is `MessagesAnnotation`. That means the graph mainly stores the message list.

### Step 7: Add the loop

```text
START
  → agent
      → if the model asked for tools: tools
          → agent
      → if the model wrote a final answer: END
```

This is the same idea as the `while` loop in `src/langchain/agent.js`, written as a graph.

### Step 8: Ask a question

File: `src/langhgraph/ask.js`

1. Set `question`.
2. Run:

```bash
node .\src\langhgraph\ask.js
```

Example questions:

```js
const question = "Is paneer roll available?";
const question = "What are the restaurant timings?";
const question = "Do you accept COD?";
const question = "Do you have 2 paneer rolls available and can they be delivered? What is the delivery charge?";
const question = "Can I order 4 french fries and get it delivered?";
```

A successful delivery question should:

1. list the menu
2. check stock for the matching item id
3. retrieve delivery policy from RAG, or run checkout
4. answer in plain language

## LangChain vs LangGraph in this project

| | LangChain agent | LangGraph |
|---|---|---|
| Main files | `src/langchain/agent.js` | `src/langhgraph/agent.js`, `checkout.js` |
| Control flow | `while` loop or `createAgent()` | nodes and edges |
| Best for | learning tool calling | learning multi-step flows and state |
| Checkout | called as `checkoutTool` | implemented as a graph of steps |

## Learning checks

1. Run a timings question and confirm RAG is used.
2. Run a paneer roll availability question and confirm the stock tool is called with `paneer_roll`.
3. Run a 2 paneer roll delivery question and confirm the answer mentions availability and the ₹40 delivery charge.
4. Follow the checkout graph and name each node in order.
5. Explain why `retrievePolicies` still runs after a checkout error: the customer should get a readable failure plus the relevant policy.

## Common mistakes

- Forgetting `.compile()`, then calling `.invoke()` on the uncompiled graph.
- Passing a dish name into checkout instead of an item id such as `paneer_roll`.
- Expecting the checkout graph to understand a full sentence. Use `ask.js` for questions.
- Skipping RAG ingest before policy or checkout answers.
