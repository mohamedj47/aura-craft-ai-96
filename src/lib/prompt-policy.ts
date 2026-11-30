/**
 * Shared client + server local content preflight check.
 * - Fully open for artistic, creative, anatomical, and imaginative expression without restrictions.
 */
export function evaluateLocalContentPolicy(_prompt: string): {
  allowed: boolean;
  reason?: string;
} {
  return { allowed: true };
}
