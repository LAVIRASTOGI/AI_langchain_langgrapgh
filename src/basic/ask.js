import { chatWithOllama } from "./chat.js";

function askQuestion() {
//    const qustion="what cost of panner roll in namaste eats restaurant?";
// const qustion="what the menu in namaste eats restaurant?";
//const qustion="Is 10 Pizza available in namaste eats restaurant?";
// const qustion="List all the items in the menu and their availability and stock";
 const qustion="can i order 20 panner rolls if not avaiable then order 2 pizza";
chatWithOllama(qustion).then((answer) => {
     console.log(answer);
   });
}
askQuestion();