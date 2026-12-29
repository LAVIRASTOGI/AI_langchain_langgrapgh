import { langgraphAgent } from "./agent.js";

// const question =
//   "Do you have 2 paneer rolls available and can they be delivered? What is the delivery charge?";

//   const question = "Is paneer roll available?";
const question = "What are the restaurant timings?";
 //const question = "Can I order 4 french fries and get it delivered?";
// const question = "Do you accept COD?";
const answer = await langgraphAgent(question);

console.log(answer);