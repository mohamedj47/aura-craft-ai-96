/**
 * Hugging Face Token Pool & Credential Rotation Manager
 *
 * Discovers and rotates tokens across:
 * - HF_TOKEN_1, HF_TOKEN_2, ..., HF_TOKEN_100
 * - HF_TOKEN fallback
 * - VITE_HF_TOKEN fallback (if defined in environment)
 */

export interface HfTokenItem {
  source: string;
  token: string;
  cooldownUntil: number;
  quotaFailures: number;
}

const TOKEN_COOLDOWN_MS = 5 * 60 * 1000;
const pool: HfTokenItem[] = [];
const clientCooldowns = new Map<string, number>();
let cursor = 0;
let clientCursor = 0;

function maskToken(token: string): string {
  if (!token) return "none";
  if (token.length <= 8) return "***";
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
}

/**
 * Splits a raw string or array containing one or multiple HF tokens
 * (separated by comma, semicolon, newline, or whitespace) and deduplicates them.
 */
export function parseHfTokenList(raw?: string | string[]): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const out: string[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    if (!item || typeof item !== "string") continue;
    const parts = item.split(/[\s,;]+/);
    for (const part of parts) {
      const clean = part.trim();
      if (clean && clean.length >= 8 && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
  }
  return out;
}

export function refreshHfTokens(): void {
  const discovered: Array<{ source: string; token: string }> = [];
  const seen = new Set<string>();

  // 1. Indexed tokens (can also contain multiple tokens if comma-separated)
  for (let i = 1; i <= 100; i++) {
    const key = `HF_TOKEN_${i}`;
    const vals = parseHfTokenList(process.env[key]);
    for (const val of vals) {
      if (!seen.has(val)) {
        seen.add(val);
        discovered.push({ source: key, token: val });
      }
    }
  }

  // 2. Standard fallback
  for (const fallback of parseHfTokenList(
    process.env["HF_TOKEN"] || process.env["HUGGING_FACE_HUB_TOKEN"],
  )) {
    if (!seen.has(fallback)) {
      seen.add(fallback);
      discovered.push({ source: "HF_TOKEN / HUGGING_FACE_HUB_TOKEN", token: fallback });
    }
  }

  // 3. VITE_ prefixed fallback if present
  for (const viteFallback of parseHfTokenList(process.env["VITE_HF_TOKEN"])) {
    if (!seen.has(viteFallback)) {
      seen.add(viteFallback);
      discovered.push({ source: "VITE_HF_TOKEN", token: viteFallback });
    }
  }

  const existingMap = new Map(pool.map((p) => [p.token, p]));
  pool.length = 0;

  for (const item of discovered) {
    const old = existingMap.get(item.token);
    pool.push(
      old || {
        source: item.source,
        token: item.token,
        cooldownUntil: 0,
        quotaFailures: 0,
      },
    );
  }

  if (cursor >= pool.length) {
    cursor = 0;
  }
}

/**
 * Returns available tokens that are not currently in cooldown,
 * rotating sequentially across client-provided multi-account tokens first,
 * followed by rotated server pool tokens.
 */
export function getRotatedHfTokens(
  preferredRaw?: string | string[],
): Array<{ source: string; token: string }> {
  refreshHfTokens();
  const now = Date.now();
  const seen = new Set<string>();
  const result: Array<{ source: string; token: string }> = [];
  const cooledFallback: Array<{ source: string; token: string }> = [];

  // 1. Sequential round-robin rotation across client-supplied tokens
  const clientTokens = parseHfTokenList(preferredRaw);
  const clientLen = clientTokens.length;
  if (clientLen > 0) {
    const startIdx = clientCursor % clientLen;
    for (let i = 0; i < clientLen; i++) {
      const idx = (startIdx + i) % clientLen;
      const tok = clientTokens[idx];
      if (!tok || seen.has(tok)) continue;
      seen.add(tok);
      const cd = clientCooldowns.get(tok) || 0;
      const entry = { source: `USER_TOKEN_${idx + 1}`, token: tok };
      if (cd <= now) {
        result.push(entry);
      } else {
        cooledFallback.push(entry);
      }
    }
    clientCursor = (startIdx + 1) % clientLen;
  }

  // 2. Append rotated server pool tokens
  const poolLen = pool.length;
  for (let i = 0; i < poolLen; i++) {
    const idx = (cursor + i) % poolLen;
    const item = pool[idx];
    if (!item || seen.has(item.token)) continue;
    seen.add(item.token);
    const entry = { source: item.source, token: item.token };
    if (item.cooldownUntil <= now) {
      result.push(entry);
    } else {
      cooledFallback.push(entry);
    }
  }
  if (poolLen > 0) {
    cursor = (cursor + 1) % poolLen;
  }

  return result.length > 0 ? result : cooledFallback;
}

/**
 * Marks a specific token as exhausted and puts it into cooldown.
 */
export function markHfTokenExhausted(token?: string): void {
  if (!token) return;
  const trimmed = token.trim();
  const until = Date.now() + TOKEN_COOLDOWN_MS;
  const match = pool.find((p) => p.token === trimmed);
  if (match) {
    match.quotaFailures++;
    match.cooldownUntil = until;
    console.warn(
      `[HfTokenPool] Token from ${match.source} (${maskToken(match.token)}) marked exhausted.`,
    );
    return;
  }
  if (trimmed) {
    clientCooldowns.set(trimmed, until);
    console.warn(`[HfTokenPool] Client token (${maskToken(trimmed)}) marked exhausted.`);
  }
}

export function getHfTokenPoolStatus() {
  refreshHfTokens();
  const now = Date.now();
  return pool.map((item) => ({
    source: item.source,
    masked: maskToken(item.token),
    available: item.cooldownUntil <= now,
    quotaFailures: item.quotaFailures,
  }));
}
