// ✅ Step 2: Define the tool schema — menuTool

export const listAllItemsInMenuTool = {
  name: "listAllItemsInMenuTool",
  description: "List all the items in the menu of the restaurant",
  parameters: {
    type: "object",
    properties: {
      menu: { type: "string", 
        description: "The menu of the restaurant",
        enum: ["all", "veg", "non-veg"],
        default: "all"
      },
    }
  }
};

export const checkStockAvailabilityOfItemTool = {
  name: "checkStockAvailabilityOfItemTool",
  description: "Check stock for one menu item. First list the menu, then pass the item id, for example \"paneer_roll\". Do not include quantity.",
  parameters: {
    type: "object",
    properties: {
      id: { type: "string", description: "The menu item id, such as paneer_roll. Do not include quantity.", default: "" },
    },
  },
};
