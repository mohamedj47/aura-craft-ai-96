/**
 * Hugging Face Token Pool
 *
 * Collects every configured HF access token (HF_TOKEN, HF_TOKEN_1..HF_TOKEN_10),
 * rotates between them round-robin, and temporarily benches any token whose
 * free ZeroGPU quota is exhausted so generation keeps working on the next key.
 */

const COOLDOWN_MS = 30 * 60 * 1000; // benched for 30 minutes after a quota hit

declare global {
  var __hfTokenCooldown: Map<string, number> | undefined;
  var __hfTokenCursor: number | undefined;
}

const cooldown: Map<string, number> =
  globalThis.__hfTokenCooldown || (globalThis.__hfTokenCooldown = new Map<string, number>());

export interface HfTokenEntry {
  name: string;
  token: string;
}

export function getAllHfTokens(): HfTokenEntry[] {
  const names = ["HF_TOKEN_1", "HF_TOKEN_2", "HF_TOKEN_3", "HF_TOKEN_4", "HF_TOKEN_5"];
  for (let i = 6; i <= 10; i++) names.push(`HF_TOKEN_${i}`);
  names.push("HF_TOKEN");

  const seen = new Set<string>();
  const out: HfTokenEntry[] = [];
  for (const name of names) {
    const value = (process.env[name] || "").trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    out.push({ name, token: value });
  }
  return out;
}

function isBenched(token: string): boolean {
  const until = cooldown.get(token);
  if (!until) return false;
  if (Date.now() > until) {
    cooldown.delete(token);
    return false;
  }
  return true;
}

/**
 * Tokens to try, in rotation order. Fresh tokens first; benched tokens are
 * appended as a last resort (their quota may have silently refilled).
 */
export function getRotatedHfTokens(exclude: string[] = []): HfTokenEntry[] {
  const all = getAllHfTokens().filter((t) => !exclude.includes(t.token));
  if (all.length === 0) return [];

  const cursor = globalThis.__hfTokenCursor ?? 0;
  globalThis.__hfTokenCursor = (cursor + 1) % all.length;

  const rotated = [...all.slice(cursor % all.length), ...all.slice(0, cursor % all.length)];
  const fresh = rotated.filter((t) => !isBenched(t.token));
  const benched = rotated.filter((t) => isBenched(t.token));
  return [...fresh, ...benched];
}

export function markHfTokenExhausted(token: string | undefined) {
  if (!token) return;
  cooldown.set(token, Date.now() + COOLDOWN_MS);
}

export function hfTokenPoolSummary(): string {
  const all = getAllHfTokens();
  const available = all.filter((t) => !isBenched(t.token)).length;
  return `${available}/${all.length} متاح`;
}
