// ✅ Step 2: Define the tool schema — menuTool

export const listAllItemsInMenuTool = {
  name: "listAllItemsInMenuTool",
  description: "List restaurant menu items. Use category for Chinese, pizza, desserts, Indian mains, and similar requests. Chinese means Indo-Chinese and Momos. Prices are in rupees.",
  parameters: {
    type: "object",
    properties: {
      menu: { type: "string", 
        description: "Diet filter: all, veg, or non-veg",
        enum: ["all", "veg", "non-veg"],
        default: "all"
      },
      category: {
        type: "string",
        description: "Food category or customer word, such as Chinese, pizza, desserts, beverages, Indian Mains",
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
