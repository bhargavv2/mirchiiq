/**
 * Deterministic canonical JSON + FNV-1a 64-bit hex digest for pure domain & Web Worker use
 * (avoids async WebCrypto / Node crypto differences in synchronous worker loops).
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(",")}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${canonicalStringify(obj[key])}`)
    .join(",")}}`;
}

export function computeInputDigest(value: unknown): string {
  const str = canonicalStringify(value);
  let hash1 = 0x811c9dc5;
  let hash2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    hash1 ^= ch;
    hash1 = Math.imul(hash1, 0x01000193);
    hash2 ^= ch + (i & 0xff);
    hash2 = Math.imul(hash2, 0x85ebca6b);
  }
  const part1 = (hash1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (hash2 >>> 0).toString(16).padStart(8, "0");
  return `fnv-${part1}${part2}`;
}
