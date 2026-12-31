import {
  POOL_PAYER_ID,
  type Expense,
  type ExpenseCategory,
  type Member,
  type Settlement,
  type Trip,
  type TripBalanceReport,
} from '../types';
import { roundCurrency } from './finance';

export const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; color: string; bgClass: string; textClass: string; darkBgClass: string; darkTextClass: string }
> = {
  food: {
    label: 'Food',
    color: '#C84B31',
    bgClass: 'bg-[#F8E4DD]',
    textClass: 'text-[#9B3620]',
    darkBgClass: 'dark:bg-[#3A221C]',
    darkTextClass: 'dark:text-[#E89B86]',
  },
  stay: {
    label: 'Stay',
    color: '#1B4332',
    bgClass: 'bg-[#DCE8E1]',
    textClass: 'text-[#1B4332]',
    darkBgClass: 'dark:bg-[#1E3329]',
    darkTextClass: 'dark:text-[#7BC4A3]',
  },
  transport: {
    label: 'Transport / Fuel',
    color: '#3A5A6E',
    bgClass: 'bg-[#DFE8ED]',
    textClass: 'text-[#284252]',
    darkBgClass: 'dark:bg-[#1F2D36]',
    darkTextClass: 'dark:text-[#8FB4CB]',
  },
  tickets: {
    label: 'Tickets / Activities',
    color: '#B87414',
    bgClass: 'bg-[#F7EACD]',
    textClass: 'text-[#84530C]',
    darkBgClass: 'dark:bg-[#382B14]',
    darkTextClass: 'dark:text-[#E5B863]',
  },
  shopping: {
    label: 'Shopping',
    color: '#A63232',
    bgClass: 'bg-[#F5DEDE]',
    textClass: 'text-[#872525]',
    darkBgClass: 'dark:bg-[#361D1D]',
    darkTextClass: 'dark:text-[#E18E8E]',
  },
  misc: {
    label: 'Misc',
    color: '#635B51',
    bgClass: 'bg-[#E6DFD2]',
    textClass: 'text-[#4F483F]',
    darkBgClass: 'dark:bg-[#2E2A24]',
    darkTextClass: 'dark:text-[#C7BEB0]',
  },
};

const inrNumberFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const inrExactFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats a numeric amount using Indian digit grouping and the trip's currency symbol. */
export function formatMoney(
  amount: number,
  currency: string = '₹',
  options?: { exact?: boolean; showSign?: boolean },
): string {
  const rounded = roundCurrency(amount);
  const abs = Math.abs(rounded);
  const formattedNumber = options?.exact
    ? inrExactFormatter.format(abs)
    : inrNumberFormatter.format(abs);
  const sign = rounded < 0 ? '-' : options?.showSign && rounded > 0 ? '+' : '';
  return `${sign}${currency}${formattedNumber}`;
}

export function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestamp));
}

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function formatDateRange(startDate: string, endDate: string): string {
  if (!startDate && !endDate) return 'Dates not set';
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    if (!y || !m || !d) return iso;
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(
      new Date(y, m - 1, d),
    );
  };
  if (startDate && endDate) return `${fmt(startDate)} – ${fmt(endDate)}`;
  return startDate ? `From ${fmt(startDate)}` : `Until ${fmt(endDate)}`;
}

export function formatRelativeTime(timestamp: number, now: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return formatShortDate(timestamp);
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/\([^)]*\)/g, ' ').trim();
  const parts = cleaned
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getTripDayMetrics(
  trip: Trip,
  totalSpend: number,
  now: number = Date.now(),
): {
  totalDays: number;
  elapsedDays: number;
  dailyAverage: number;
  projectedSpend: number;
  percentUsed: number;
  remaining: number;
} {
  const parseLocal = (iso: string): Date | null => {
    const parts = iso.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  };

  const start = parseLocal(trip.startDate);
  const end = parseLocal(trip.endDate);
  const dayMs = 86_400_000;

  let totalDays = 1;
  let elapsedDays = 1;

  if (start && end && end >= start) {
    totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / dayMs) + 1);
    const today = new Date(now);
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diff = Math.floor((todayMidnight.getTime() - start.getTime()) / dayMs) + 1;
    elapsedDays = Math.min(totalDays, Math.max(1, diff));
  }

  const dailyAverage = roundCurrency(totalSpend / elapsedDays);
  const projectedSpend = roundCurrency(dailyAverage * totalDays);
  const remaining = roundCurrency(trip.budget - totalSpend);
  const percentUsed = trip.budget > 0 ? roundCurrency((totalSpend / trip.budget) * 100) : 0;

  return {
    totalDays,
    elapsedDays,
    dailyAverage,
    projectedSpend,
    percentUsed,
    remaining,
  };
}

/**
 * Generates a clean, WhatsApp-ready plain text trip summary.
 */
export function buildWhatsAppSummary(
  trip: Trip,
  members: Member[],
  report: TripBalanceReport,
): string {
  const memberById = new Map(members.map((m) => [m.id, m.displayName]));
  const c = trip.currency;
  const metrics = getTripDayMetrics(trip, report.totalTripSpend);

  const lines: string[] = [
    `*${trip.name}* (${trip.code})`,
    `Dates: ${formatDateRange(trip.startDate, trip.endDate)}`,
    `Members: ${members.map((m) => m.displayName).join(', ') || 'None yet'}`,
    '',
    `*Budget Summary*`,
    `• Total Spent: ${formatMoney(report.totalTripSpend, c)}`,
  ];

  if (trip.budget > 0) {
    lines.push(
      `• Budget: ${formatMoney(trip.budget, c)} (${metrics.percentUsed.toFixed(0)}% used)`,
    );
    lines.push(
      metrics.remaining >= 0
        ? `• Remaining: ${formatMoney(metrics.remaining, c)}`
        : `• Over Budget by: ${formatMoney(Math.abs(metrics.remaining), c)}`,
    );
  }

  if (report.pool.totalContributed > 0 || report.pool.totalSpentFromPool > 0) {
    lines.push('');
    lines.push(`*Group Cash Box*`);
    lines.push(`• Put in Box: ${formatMoney(report.pool.totalContributed, c)}`);
    lines.push(`• Spent from Box: ${formatMoney(report.pool.totalSpentFromPool, c)}`);
    lines.push(`• Left in Box: ${formatMoney(report.pool.remainingPool, c)}`);
  }

  lines.push('');
  lines.push(`*Who Pays Whom*`);
  if (report.transfers.length === 0) {
    lines.push(`All even! Nothing left to pay.`);
  } else {
    for (const t of report.transfers) {
      const from = memberById.get(t.fromMemberId) ?? 'Friend';
      const to = memberById.get(t.toMemberId) ?? 'Friend';
      lines.push(`• ${from} pays ${to}: ${formatMoney(t.amount, c, { exact: true })}`);
    }
  }

  return lines.join('\n');
}

/**
 * Produces a plain, friendly 1-line story explaining who paid and how an expense was shared.
 */
export function buildExpenseStoryLine(
  expense: Expense,
  members: Member[],
  currency: string,
): string {
  const memberById = new Map(members.map((m) => [m.id, m.displayName]));
  const isPool = expense.paidByMemberId === POOL_PAYER_ID;
  const payerName = isPool
    ? 'Group Box'
    : `${memberById.get(expense.paidByMemberId) ?? 'Someone'} (own pocket)`;

  const totalMembers = members.length;
  const splitCount = expense.splits.length;
  const splitIds = new Set(expense.splits.map((s) => s.memberId));
  const skippedNames = members
    .filter((m) => !splitIds.has(m.id))
    .map((m) => m.displayName.replace(/\s*\([^)]*\)/g, '').split(' ')[0]);

  let sharePart = `${splitCount} ${splitCount === 1 ? 'person' : 'people'}`;

  if (expense.splitType === 'equal' && splitCount > 0) {
    const eachAmount = expense.amount / splitCount;
    if (totalMembers > 0 && splitCount === totalMembers) {
      sharePart = `${splitCount} people (${formatMoney(eachAmount, currency)} each)`;
    } else if (totalMembers > 0 && skippedNames.length === 1) {
      sharePart = `${splitCount} of ${totalMembers} (${skippedNames[0]} skipped)`;
    } else if (totalMembers > 0 && skippedNames.length > 1) {
      sharePart = `${splitCount} of ${totalMembers} (${formatMoney(eachAmount, currency)} each)`;
    }
  } else if (expense.splitType === 'exact') {
    sharePart = `${splitCount} ${splitCount === 1 ? 'person' : 'people'} (exact amounts)`;
  } else if (expense.splitType === 'percent') {
    sharePart = `${splitCount} ${splitCount === 1 ? 'person' : 'people'} (by %)`;
  }

  return `Paid ${isPool ? 'from' : 'by'} ${payerName} • ${sharePart}`;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  // Guard against spreadsheet formula injection on text cells (Excel / Sheets)
  const neutralized =
    typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/** Exports all trip expenses and settlements into a downloadable CSV string. */
export function buildTripCsv(
  trip: Trip,
  members: Member[],
  expenses: Expense[],
  settlements: Settlement[],
): string {
  const memberById = new Map(members.map((m) => [m.id, m.displayName]));
  const rows: Array<Array<string | number>> = [
    [
      'Type',
      'Date',
      'Title / Note',
      'Category',
      'Paid By / From',
      'To / Split Type',
      `Amount (${trip.currency.trim()})`,
      'Breakdown',
    ],
  ];

  const sortedExpenses = [...expenses].sort((a, b) => a.spentAt - b.spentAt);
  for (const exp of sortedExpenses) {
    const paidBy =
      exp.paidByMemberId === POOL_PAYER_ID
        ? 'Group Cash Box'
        : memberById.get(exp.paidByMemberId) ?? 'Friend';
    const breakdown = exp.splits
      .map((s) => `${memberById.get(s.memberId) ?? 'Friend'}: ${s.amount.toFixed(2)}`)
      .join('; ');
    rows.push([
      'Expense',
      new Date(exp.spentAt).toISOString(),
      exp.title + (exp.notes ? ` (${exp.notes})` : ''),
      CATEGORY_META[exp.category]?.label ?? exp.category,
      paidBy,
      exp.splitType,
      exp.amount.toFixed(2),
      breakdown,
    ]);
  }

  const sortedSettlements = [...settlements].sort((a, b) => a.settledAt - b.settledAt);
  for (const s of sortedSettlements) {
    rows.push([
      'Payment',
      new Date(s.settledAt).toISOString(),
      s.note || 'Paid back',
      'Paid Back',
      memberById.get(s.fromMemberId) ?? 'Friend',
      memberById.get(s.toMemberId) ?? 'Friend',
      s.amount.toFixed(2),
      '',
    ]);
  }

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
