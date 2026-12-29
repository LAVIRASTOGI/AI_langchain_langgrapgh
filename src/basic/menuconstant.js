

export const menuItems = [
  { name: "Paneer Roll", price: 10000, type: "veg",id:"paneer_roll" },
  { name: "Veg Burger", price: 8000, type: "veg",id:"veg_burger" },
  { name: "French Fries", price: 6000, type: "veg",id:"french_fries" },
  { name: "Cheese Pizza", price: 15000, type: "veg",id:"cheese_pizza" },
  { name: "Chicken Roll", price: 12000, type: "non-veg",id:"chicken_roll" },
  { name: "Veg Sandwich", price: 9000, type: "veg",id:"veg_sandwich" },
  { name: "Chicken Sandwich", price: 11000, type: "non-veg",id:"chicken_sandwich" },
  { name: "Veg Momos", price: 7000, type: "veg",id:"veg_momos" },
  { name: "Chicken Momos", price: 9000, type: "non-veg",id:"chicken_momos" },
  { name: "Chicken Burger", price: 12000, type: "non-veg",id:"chicken_burger" },
  { name: "Chicken Pizza", price: 18000, type: "non-veg",id:"chicken_pizza" },
];

export const menuAvailability = {
  "paneer_roll": {
    available: true,
    stock: 10,  
  },
  "veg_burger": {
    available: true,
    stock: 10,
  },
  "french_fries": {
    available: true,
    stock: 10,
  },
  "cheese_pizza": {
    available: true,
    stock: 10,
  },
  "chicken_roll": {
    available: true,
    stock: 10,
  },
  "veg_sandwich": {
    available: false,
    stock: 0,
  },
  "chicken_sandwich": {
    available: true,
    stock: 10,
  },
  "veg_momos": {
    available: true,
    stock: 10,
  },
  "chicken_momos": {
    available: true,
    stock: 10,
  },
  "chicken_burger": {
    available: true,
    stock: 10,
  },
  "chicken_pizza": {
    available: false,
    stock: 0,
  },
};

