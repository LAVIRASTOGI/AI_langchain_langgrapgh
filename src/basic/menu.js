// ✅ Step 1: Create the actual function — getMenu()

import { CATEGORY_ALIASES, MENU_CATEGORIES, menuAvailability, menuItems } from "./menuconstant.js";

function toMenuListItem(item) {
  return {
    id: item.id,
    name: item.name,
    type: item.type,
    category: item.category,
    spiceLevel: item.spiceLevel,
    isBestseller: item.isBestseller,
    description: item.description,
    priceRupees: item.price / 100,
  };
}

function levenshtein(a, b) {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j += 1) {
    rows[0][j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost
      );
    }
  }

  return rows[a.length][b.length];
}

function fuzzyAlias(token) {
  if (!token || token.length < 5) {
    return null;
  }

  let bestAlias = null;
  let bestDistance = 3;

  for (const alias of Object.keys(CATEGORY_ALIASES)) {
    if (alias.includes(" ")) {
      continue;
    }

    if (token[0] !== alias[0]) {
      continue;
    }

    const distance = levenshtein(token, alias);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestAlias = alias;
    }
  }

  return bestDistance <= 2 ? bestAlias : null;
}

export function inferCategoryFromText(text) {
  const categories = resolveCategories(text);
  return categories.length > 0 ? categories : [];
}

function resolveCategories(category) {
  if (!category) {
    return [];
  }

  const normalized = String(category).trim().toLowerCase();
  if (!normalized || normalized === "all") {
    return [];
  }

  const cleaned = normalized
    .replace(/\b(food|dishes|items|menu|options|please|show|list|give|giv|best|tell|get|eme|me)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (CATEGORY_ALIASES[normalized]) {
    return CATEGORY_ALIASES[normalized];
  }

  if (CATEGORY_ALIASES[cleaned]) {
    return CATEGORY_ALIASES[cleaned];
  }

  const exactCategory = MENU_CATEGORIES.find(
    (name) => name.toLowerCase() === normalized || name.toLowerCase() === cleaned
  );
  if (exactCategory) {
    return [exactCategory];
  }

  const aliasKeys = Object.keys(CATEGORY_ALIASES).sort((a, b) => b.length - a.length);
  const aliasHit = aliasKeys.find((alias) => {
    const pattern = new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
    return pattern.test(cleaned) || pattern.test(normalized);
  });
  if (aliasHit) {
    return CATEGORY_ALIASES[aliasHit];
  }

  const tokens = cleaned.split(" ").filter(Boolean);
  for (const token of tokens) {
    if (CATEGORY_ALIASES[token]) {
      return CATEGORY_ALIASES[token];
    }

    const fuzzy = fuzzyAlias(token);
    if (fuzzy) {
      return CATEGORY_ALIASES[fuzzy];
    }
  }

  const categoryHit = MENU_CATEGORIES.find((name) =>
    cleaned.includes(name.toLowerCase())
  );

  return categoryHit ? [categoryHit] : [];
}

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

export async function listAllItemsInMenu({ menu = "all", category = "all" } = {}) {
  let items = menuItems;

  if (menu !== "all") {
    items = items.filter((item) => item.type === menu);
  }

  const requestedCategory = String(category ?? "all").trim().toLowerCase();
  const categories = resolveCategories(category);

  if (requestedCategory && requestedCategory !== "all") {
    if (categories.length === 0) {
      return [];
    }
    items = items.filter((item) => categories.includes(item.category));
  }

  return items.map(toMenuListItem);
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
