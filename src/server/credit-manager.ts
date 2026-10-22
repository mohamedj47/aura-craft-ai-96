/**
 * Server-Side Authoritative Credit / Token Management
 *
 * Rules:
 * 1. Credits are never deducted before validation.
 * 2. Credits are only committed upon successful provider submission.
 * 3. Failed requests or provider errors immediately release any reserved credits.
 * 4. Deductions are strictly idempotent per jobId to prevent double charges on retries.
 * 5. Concurrent requests are protected against race conditions and negative balances.
 */

interface CreditReservation {
  jobId: string;
  userId: string;
  amount: number;
  status: "reserved" | "committed" | "refunded";
  createdAt: number;
}

const DEFAULT_INITIAL_CREDITS = 100;
const userBalances = new Map<string, number>();
const reservations = new Map<string, CreditReservation>();

export function getUserCredits(userId: string): number {
  if (!userBalances.has(userId)) {
    userBalances.set(userId, DEFAULT_INITIAL_CREDITS);
  }
  return userBalances.get(userId) || 0;
}

export function reserveCredits(
  userId: string,
  jobId: string,
  amount: number,
): { success: boolean; remaining?: number; error?: string } {
  // Idempotency check: if this jobId already has a reservation, return current status
  const existing = reservations.get(jobId);
  if (existing) {
    if (existing.status === "committed" || existing.status === "reserved") {
      return { success: true, remaining: getUserCredits(userId) };
    }
  }

  const currentBalance = getUserCredits(userId);
  if (currentBalance < amount) {
    return {
      success: false,
      remaining: currentBalance,
      error: `رصيد النقاط غير كافٍ. يتطلب التوليد ${amount} نقاط، بينما رصيدك المتاح هو ${currentBalance} نقاط.`,
    };
  }

  // Atomically reserve credits
  userBalances.set(userId, currentBalance - amount);
  reservations.set(jobId, {
    jobId,
    userId,
    amount,
    status: "reserved",
    createdAt: Date.now(),
  });

  return { success: true, remaining: currentBalance - amount };
}

export function commitCredits(jobId: string): boolean {
  const reservation = reservations.get(jobId);
  if (!reservation) return false;
  if (reservation.status === "committed") return true; // Already committed (idempotent)
  if (reservation.status === "refunded") return false;

  reservation.status = "committed";
  return true;
}

export function refundCredits(jobId: string): boolean {
  const reservation = reservations.get(jobId);
  if (!reservation) return false;
  if (reservation.status === "refunded") return true; // Already refunded (idempotent)
  if (reservation.status === "committed") {
    // If committed but failed subsequently, refund the amount
    const balance = getUserCredits(reservation.userId);
    userBalances.set(reservation.userId, balance + reservation.amount);
    reservation.status = "refunded";
    return true;
  }
  if (reservation.status === "reserved") {
    const balance = getUserCredits(reservation.userId);
    userBalances.set(reservation.userId, balance + reservation.amount);
    reservation.status = "refunded";
    return true;
  }
  return false;
}
