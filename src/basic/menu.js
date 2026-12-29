// ✅ Step 1: Create the actual function — getMenu()

import { menuAvailability, menuItems } from "./menuconstant.js";

function normalizeItemName(value) {
  return String(value)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\d+/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.endsWith("s") && word.length > 3 ? word.slice(0, -1) : word));
}

function findMenuItem(query) {
  if (!query) {
    return null;
  }

  const exactIdMatch = menuItems.find((item) => item.id === query);
  if (exactIdMatch) {
    return exactIdMatch;
  }

  const queryTokens = new Set(normalizeItemName(query));
  let bestMatch = null;
  let bestScore = 0;

  for (const item of menuItems) {
    const itemTokens = normalizeItemName(`${item.id} ${item.name}`);
    const uniqueTokens = [...new Set(itemTokens)];
    const score = uniqueTokens.filter((token) => queryTokens.has(token)).length;

    if (score === uniqueTokens.length && score > bestScore) {
      bestMatch = item;
      bestScore = score;
    }
  }

  return bestMatch;
}

export async function listAllItemsInMenu({ menu = "all" } = {}) {
  if (menu === "all") {
    return menuItems;
  }

  return menuItems.filter((item) => item.type === menu);
}

export async function checkStockAvailabilityOfItem(item = "") {
  if (item === "") {
    return menuItems.map((menuItem) => ({
      id: menuItem.id,
      name: menuItem.name,
      ...menuAvailability[menuItem.id],
    }));
  }

  const matchedItem = findMenuItem(item);
  if (!matchedItem) {
    return {
      found: false,
      requestedItem: item,
      availableItems: menuItems.map(({ id, name }) => ({ id, name })),
    };
  }

  return {
    found: true,
    id: matchedItem.id,
    name: matchedItem.name,
    ...menuAvailability[matchedItem.id],
  };
}
