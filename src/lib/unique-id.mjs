export function createIdAllocator(reservedIds = []) {
  const used = new Set(reservedIds);
  const nextSuffix = new Map();

  return (baseId) => {
    let suffix = nextSuffix.get(baseId) ?? 1;
    let candidate = suffix === 1 ? baseId : `${baseId}_${suffix}`;
    while (used.has(candidate)) {
      suffix += 1;
      candidate = `${baseId}_${suffix}`;
    }
    used.add(candidate);
    nextSuffix.set(baseId, suffix + 1);
    return candidate;
  };
}
