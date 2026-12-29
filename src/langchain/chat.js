import { agent } from "../langchain/agent.js";
import { langchainAgent } from "./langchainagentmoreautomatic.js";

const question = "What is the minimum order amount for delivery?";
// const question = "Do you have 2 paneer rolls available and can be delivered what is the delivery charge?";
 //const question = "hello";
const answer = await agent(question);
console.log(answer);

const answer2 = await langchainAgent(question);
console.log(answer2);