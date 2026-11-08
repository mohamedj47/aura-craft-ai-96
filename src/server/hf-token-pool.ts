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
let cursor = 0;

function maskToken(token: string): string {
  if (!token) return "none";
  if (token.length <= 8) return "***";
  return `${token.slice(0, 4)}...${token.slice(-4)}`;
}

export function refreshHfTokens(): void {
  const discovered: Array<{ source: string; token: string }> = [];
  const seen = new Set<string>();

  // 1. Indexed tokens
  for (let i = 1; i <= 100; i++) {
    const key = `HF_TOKEN_${i}`;
    const val = process.env[key]?.trim();
    if (val && !seen.has(val)) {
      seen.add(val);
      discovered.push({ source: key, token: val });
    }
  }

  // 2. Standard fallback
  const fallback = process.env["HF_TOKEN"]?.trim();
  if (fallback && !seen.has(fallback)) {
    seen.add(fallback);
    discovered.push({ source: "HF_TOKEN", token: fallback });
  }

  // 3. VITE_ prefixed fallback if present
  const viteFallback = process.env["VITE_HF_TOKEN"]?.trim();
  if (viteFallback && !seen.has(viteFallback)) {
    seen.add(viteFallback);
    discovered.push({ source: "VITE_HF_TOKEN", token: viteFallback });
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
 * Returns available tokens that are not currently in cooldown.
 */
export function getRotatedHfTokens(): Array<{ source: string; token: string }> {
  refreshHfTokens();
  const now = Date.now();
  const available = pool.filter((p) => p.cooldownUntil <= now);
  if (available.length > 0) {
    return available;
  }
  // If all are in cooldown, return pool anyway as fallback
  return pool.map((p) => ({ source: p.source, token: p.token }));
}

/**
 * Marks a specific token as exhausted and puts it into cooldown.
 */
export function markHfTokenExhausted(token?: string): void {
  if (!token) return;
  const match = pool.find((p) => p.token === token.trim());
  if (match) {
    match.quotaFailures++;
    match.cooldownUntil = Date.now() + TOKEN_COOLDOWN_MS;
    console.warn(
      `[HfTokenPool] Token from ${match.source} (${maskToken(match.token)}) marked exhausted.`,
    );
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
