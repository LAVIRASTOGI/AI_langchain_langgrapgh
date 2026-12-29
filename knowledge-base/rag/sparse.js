function tokenize(text) {
  return String(text)
    .toLowerCase()
    .match(/[a-z0-9₹]+/g) ?? [];
}

function tokenIndex(token) {
  let hash = 2166136261;

  for (let i = 0; i < token.length; i += 1) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export function toSparseVector(text) {
  const counts = new Map();

  for (const token of tokenize(text)) {
    const index = tokenIndex(token);
    counts.set(index, (counts.get(index) ?? 0) + 1);
  }

  return {
    indices: [...counts.keys()],
    values: [...counts.values()],
  };
}
