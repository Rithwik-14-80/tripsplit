import { APP_CONFIG } from '../config/app';
import {
  POOL_PAYER_ID,
  type DebtTransfer,
  type Expense,
  type ExpenseSplit,
  type Member,
  type MemberBalance,
  type Settlement,
  type TripBalanceReport,
} from '../types';

/** Convert a currency number into integer minor units (paise/cents). */
export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100);
}

/** Convert integer minor units back to a 2-decimal number. */
export function fromMinorUnits(minor: number): number {
  const value = minor / 100;
  return Object.is(value, -0) ? 0 : value;
}

/** Round any number cleanly to 2 decimal places. */
export function roundCurrency(amount: number): number {
  return fromMinorUnits(toMinorUnits(amount));
}

/**
 * Generates an uppercase trip code excluding ambiguous characters (0, O, 1, I).
 */
export function generateTripCode(length: number = APP_CONFIG.tripCodeLength): string {
  const alphabet = APP_CONFIG.tripCodeAlphabet;
  let code = '';
  const randomValues = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(randomValues);
    for (let i = 0; i < length; i++) {
      code += alphabet[randomValues[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return code;
}

export interface SplitComputationResult {
  valid: boolean;
  error?: string;
  splits: ExpenseSplit[];
}

/**
 * Equal split across selected members with deterministic remainder distribution
 * so the sum strictly equals totalAmount to the exact paisa (e.g., 100 / 3 = 33.34 + 33.33 + 33.33).
 */
export function computeEqualSplits(
  totalAmount: number,
  memberIds: string[],
): SplitComputationResult {
  const totalMinor = toMinorUnits(totalAmount);
  if (totalMinor <= 0) {
    return { valid: false, error: 'Amount must be greater than zero.', splits: [] };
  }
  const uniqueIds = Array.from(new Set(memberIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { valid: false, error: 'Select at least one participant.', splits: [] };
  }

  const count = uniqueIds.length;
  const baseShare = Math.floor(totalMinor / count);
  const remainder = totalMinor - baseShare * count;

  const splits: ExpenseSplit[] = uniqueIds.map((memberId, index) => ({
    memberId,
    amount: fromMinorUnits(baseShare + (index < remainder ? 1 : 0)),
  }));

  return { valid: true, splits };
}

/**
 * Exact amount split validation: verifies non-negative entries and exact sum match.
 */
export function computeExactSplits(
  totalAmount: number,
  entries: Array<{ memberId: string; amount: number }>,
): SplitComputationResult {
  const totalMinor = toMinorUnits(totalAmount);
  if (totalMinor <= 0) {
    return { valid: false, error: 'Amount must be greater than zero.', splits: [] };
  }
  if (entries.length === 0) {
    return { valid: false, error: 'Add at least one participant.', splits: [] };
  }

  let sumMinor = 0;
  const splits: ExpenseSplit[] = [];

  for (const entry of entries) {
    if (!Number.isFinite(entry.amount) || entry.amount < 0) {
      return { valid: false, error: 'Split amounts must be zero or positive.', splits: [] };
    }
    const minor = toMinorUnits(entry.amount);
    sumMinor += minor;
    if (minor > 0) {
      splits.push({ memberId: entry.memberId, amount: fromMinorUnits(minor) });
    }
  }

  if (splits.length === 0) {
    return { valid: false, error: 'Assign an amount to at least one participant.', splits: [] };
  }

  const diffMinor = totalMinor - sumMinor;
  if (diffMinor !== 0) {
    const diff = fromMinorUnits(Math.abs(diffMinor));
    const direction = diffMinor > 0 ? 'remaining' : 'over';
    return {
      valid: false,
      error: `Exact splits must equal the total (${diff.toFixed(2)} ${direction}).`,
      splits,
    };
  }

  return { valid: true, splits };
}

/**
 * Percentage split using the Largest Remainder (Hamilton) method so rounded shares
 * sum strictly to totalAmount even for repeating decimals.
 */
export function computePercentSplits(
  totalAmount: number,
  entries: Array<{ memberId: string; percent: number }>,
): SplitComputationResult {
  const totalMinor = toMinorUnits(totalAmount);
  if (totalMinor <= 0) {
    return { valid: false, error: 'Amount must be greater than zero.', splits: [] };
  }
  if (entries.length === 0) {
    return { valid: false, error: 'Add at least one participant.', splits: [] };
  }

  let percentSum = 0;
  for (const entry of entries) {
    if (!Number.isFinite(entry.percent) || entry.percent < 0) {
      return { valid: false, error: 'Percentages must be zero or positive.', splits: [] };
    }
    percentSum += entry.percent;
  }

  // Compare in hundredths of a percent (basis points) to avoid float drift
  const percentBps = Math.round(percentSum * 100);
  if (Math.abs(percentBps - 10000) > 1) {
    const diff = Math.abs(100 - percentSum).toFixed(2);
    const direction = percentSum < 100 ? 'remaining' : 'over';
    return {
      valid: false,
      error: `Percentages must sum to 100% (${diff}% ${direction}).`,
      splits: [],
    };
  }

  const activeEntries = entries.filter((e) => e.percent > 0);
  if (activeEntries.length === 0) {
    return { valid: false, error: 'At least one participant must have > 0%.', splits: [] };
  }

  const quotas = activeEntries.map((entry, idx) => {
    const exactMinor = (totalMinor * entry.percent) / 100;
    const floored = Math.floor(exactMinor);
    return {
      idx,
      memberId: entry.memberId,
      floored,
      fraction: exactMinor - floored,
    };
  });

  const flooredSum = quotas.reduce((acc, q) => acc + q.floored, 0);
  const remainder = totalMinor - flooredSum;

  const sortedByFraction = [...quotas].sort((a, b) => {
    if (Math.abs(b.fraction - a.fraction) > 1e-12) return b.fraction - a.fraction;
    return a.idx - b.idx;
  });

  for (let i = 0; i < remainder; i++) {
    sortedByFraction[i % sortedByFraction.length].floored += 1;
  }

  const splits: ExpenseSplit[] = quotas.map((q) => ({
    memberId: q.memberId,
    amount: fromMinorUnits(q.floored),
  }));

  return { valid: true, splits };
}

/**
 * Resolves a safe cash-box holder member ID for both new and legacy trips.
 */
export function resolveKittyHolderId(
  members: Member[],
  preferredHolderId?: string | null,
  createdByUid?: string,
): string | null {
  if (members.length === 0) return null;
  if (preferredHolderId && members.some((m) => m.id === preferredHolderId)) {
    return preferredHolderId;
  }
  if (createdByUid) {
    const creator = members.find((m) => m.authUid === createdByUid);
    if (creator) return creator.id;
  }
  return members[0].id;
}

/**
 * Calculates per-member totals, Group Cash Box status, net balances, and
 * greedy minimum-transfer simplification.
 *
 * - When `kittyHolderMemberId` is provided (and matches a member), cash box
 *   contributions count as money put in, pool expenses count as each member's
 *   share used, and leftover box cash is deducted from the holder so EVERY
 *   rupee balances strictly to zero:
 *     net = (kittyContributed + ownPocketPaid) - totalShare - cashBoxHolding
 *           + settlementsPaid - settlementsReceived
 * - When `kittyHolderMemberId` is omitted/null, preserves legacy behavior
 *   where POOL expenses stay isolated from personal net balances.
 */
export function calculateTripBalances(
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[],
  kittyHolderMemberId?: string | null,
): TripBalanceReport {
  const memberMap = new Map<
    string,
    {
      member: Member;
      paidMinor: number;
      personalShareMinor: number;
      poolShareMinor: number;
      settlementsPaidMinor: number;
      settlementsReceivedMinor: number;
    }
  >();

  let totalKittyContributedMinor = 0;
  for (const member of members) {
    totalKittyContributedMinor += toMinorUnits(member.kittyContributed || 0);
    memberMap.set(member.id, {
      member,
      paidMinor: 0,
      personalShareMinor: 0,
      poolShareMinor: 0,
      settlementsPaidMinor: 0,
      settlementsReceivedMinor: 0,
    });
  }

  let totalSpentFromPoolMinor = 0;
  let totalOutOfPocketMinor = 0;
  let validPoolSplitSumMinor = 0;

  for (const expense of expenses) {
    const amountMinor = toMinorUnits(expense.amount);
    if (expense.paidByMemberId === POOL_PAYER_ID) {
      totalSpentFromPoolMinor += amountMinor;
      for (const split of expense.splits) {
        const entry = memberMap.get(split.memberId);
        if (entry) {
          const sMinor = toMinorUnits(split.amount);
          entry.poolShareMinor += sMinor;
          validPoolSplitSumMinor += sMinor;
        }
      }
    } else {
      totalOutOfPocketMinor += amountMinor;
      const payer = memberMap.get(expense.paidByMemberId);
      let validSplitSumMinor = 0;

      for (const split of expense.splits) {
        const entry = memberMap.get(split.memberId);
        if (entry) {
          const sMinor = toMinorUnits(split.amount);
          entry.personalShareMinor += sMinor;
          validSplitSumMinor += sMinor;
        }
      }

      if (payer) {
        // Use actual credited sum when all participants exist to preserve zero-sum invariant
        payer.paidMinor += validSplitSumMinor > 0 ? validSplitSumMinor : amountMinor;
      }
    }
  }

  for (const settlement of settlements) {
    const from = memberMap.get(settlement.fromMemberId);
    const to = memberMap.get(settlement.toMemberId);
    if (from && to && settlement.fromMemberId !== settlement.toMemberId) {
      const sMinor = toMinorUnits(settlement.amount);
      if (sMinor > 0) {
        from.settlementsPaidMinor += sMinor;
        to.settlementsReceivedMinor += sMinor;
      }
    }
  }

  const activeHolderId =
    kittyHolderMemberId && memberMap.has(kittyHolderMemberId)
      ? kittyHolderMemberId
      : null;

  const remainingPoolMinor = totalKittyContributedMinor - totalSpentFromPoolMinor;
  // Use pool split sum if present to keep strict zero-sum invariant even if a member was removed
  const holderPoolHoldingMinor =
    activeHolderId !== null
      ? totalKittyContributedMinor -
        (validPoolSplitSumMinor > 0 ? validPoolSplitSumMinor : totalSpentFromPoolMinor)
      : 0;

  const memberBalances: MemberBalance[] = [];
  const netByMember: Array<{ memberId: string; netMinor: number }> = [];

  for (const entry of memberMap.values()) {
    const kittyMinor = toMinorUnits(entry.member.kittyContributed || 0);
    const isHolder = activeHolderId !== null && entry.member.id === activeHolderId;
    const cashBoxHoldingMinor = isHolder ? holderPoolHoldingMinor : 0;

    const netMinor =
      activeHolderId !== null
        ? kittyMinor +
          entry.paidMinor -
          (entry.personalShareMinor + entry.poolShareMinor) -
          cashBoxHoldingMinor +
          entry.settlementsPaidMinor -
          entry.settlementsReceivedMinor
        : entry.paidMinor -
          entry.personalShareMinor +
          entry.settlementsPaidMinor -
          entry.settlementsReceivedMinor;

    netByMember.push({ memberId: entry.member.id, netMinor });

    memberBalances.push({
      memberId: entry.member.id,
      displayName: entry.member.displayName,
      avatarColor: entry.member.avatarColor,
      upiId: entry.member.upiId,
      isManaged: entry.member.isManaged,
      kittyContributed: fromMinorUnits(kittyMinor),
      totalPaidOutOfPocket: fromMinorUnits(entry.paidMinor),
      totalPersonalShare: fromMinorUnits(entry.personalShareMinor),
      totalPoolShare: fromMinorUnits(entry.poolShareMinor),
      totalShare: fromMinorUnits(entry.personalShareMinor + entry.poolShareMinor),
      settlementsPaid: fromMinorUnits(entry.settlementsPaidMinor),
      settlementsReceived: fromMinorUnits(entry.settlementsReceivedMinor),
      cashBoxHolding: fromMinorUnits(isHolder ? remainingPoolMinor : 0),
      isCashBoxHolder: isHolder,
      netBalance: fromMinorUnits(netMinor),
    });
  }

  // Sort people who get money back first
  memberBalances.sort((a, b) => b.netBalance - a.netBalance);

  const transfers = simplifyDebtsFromMinor(netByMember);

  return {
    memberBalances,
    transfers,
    pool: {
      totalContributed: fromMinorUnits(totalKittyContributedMinor),
      totalSpentFromPool: fromMinorUnits(totalSpentFromPoolMinor),
      remainingPool: fromMinorUnits(remainingPoolMinor),
    },
    kittyHolderMemberId: activeHolderId,
    totalTripSpend: fromMinorUnits(totalOutOfPocketMinor + totalSpentFromPoolMinor),
    totalOutOfPocketSpend: fromMinorUnits(totalOutOfPocketMinor),
  };
}

/**
 * Greedy two-pointer debt simplifier minimizing transfer count.
 * Operates strictly in integer minor units (paise) to avoid rounding drift.
 */
export function simplifyDebts(
  balances: Array<{ memberId: string; netBalance: number }>,
): DebtTransfer[] {
  return simplifyDebtsFromMinor(
    balances.map((b) => ({
      memberId: b.memberId,
      netMinor: toMinorUnits(b.netBalance),
    })),
  );
}

function simplifyDebtsFromMinor(
  balances: Array<{ memberId: string; netMinor: number }>,
): DebtTransfer[] {
  const debtors: Array<{ memberId: string; amount: number }> = [];
  const creditors: Array<{ memberId: string; amount: number }> = [];

  for (const b of balances) {
    if (b.netMinor < 0) {
      debtors.push({ memberId: b.memberId, amount: -b.netMinor });
    } else if (b.netMinor > 0) {
      creditors.push({ memberId: b.memberId, amount: b.netMinor });
    }
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers: DebtTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settledMinor = Math.min(debtor.amount, creditor.amount);

    if (settledMinor > 0) {
      transfers.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amount: fromMinorUnits(settledMinor),
      });
    }

    debtor.amount -= settledMinor;
    creditor.amount -= settledMinor;

    if (debtor.amount === 0) i++;
    if (creditor.amount === 0) j++;
  }

  return transfers;
}

const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;

/** Basic NPCI VPA format check (`handle@provider`). */
export function validateUpiId(upiId: string): boolean {
  const trimmed = upiId.trim();
  if (!trimmed) return false;
  return UPI_VPA_REGEX.test(trimmed);
}

export interface UpiPaymentParams {
  pa: string; // payee VPA
  pn: string; // payee name
  am: number; // amount
  cu?: string; // currency code (default INR)
  tn?: string; // transaction note
}

/**
 * Generates an NPCI-compliant UPI payment deep link.
 * Normalizes `am` to two decimals and uses `encodeURIComponent` on every value.
 */
export function buildUpiUri({ pa, pn, am, cu = 'INR', tn = 'TripSplit settlement' }: UpiPaymentParams): string {
  const cleanPa = pa.trim();
  const cleanPn = pn.trim() || 'Trip Member';
  const cleanCu = (cu.trim() || 'INR').toUpperCase().replace(/[^A-Z]/g, '') || 'INR';
  const cleanTn = tn.trim();
  const safeAmount = Number.isFinite(am) ? Math.max(0, am) : 0;
  const normalizedAmount = roundCurrency(safeAmount).toFixed(2);

  const pairs: Array<[string, string]> = [
    ['pa', cleanPa],
    ['pn', cleanPn],
    ['am', normalizedAmount],
    ['cu', cleanCu],
    ['tn', cleanTn],
  ];

  const query = pairs
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return `upi://pay?${query}`;
}
