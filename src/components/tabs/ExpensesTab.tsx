import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Landmark,
  Plus,
  Receipt,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { POOL_PAYER_ID, type Expense, type ExpenseCategory, type Member } from '../../types';
import {
  buildExpenseStoryLine,
  formatDateTime,
  formatMoney,
  formatShortDate,
} from '../../utils/format';
import { CategoryBadge } from '../ui/CategoryIcon';
import { RollingCurrency, TactileButton, TiltTicketCard } from '../ui3d';

const FILTER_OPTIONS: Array<{ value: 'all' | ExpenseCategory | 'POOL'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'POOL', label: 'Group Box' },
  { value: 'food', label: 'Food' },
  { value: 'stay', label: 'Stay' },
  { value: 'transport', label: 'Transport' },
  { value: 'tickets', label: 'Tickets' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'misc', label: 'Misc' },
];

function getRelativeDayLabel(timestamp: number): string {
  const d = new Date(timestamp);
  const now = new Date();
  const startOfDay = (dt: Date) =>
    new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
  const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86_400_000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return formatShortDate(timestamp);
}

export function ExpensesTab({
  expenses,
  members,
  currency,
  totalSpend,
  poolContributed,
  poolSpent,
  poolRemaining,
  cashHolderName,
  onEditExpense,
  onDeleteExpense,
  onOpenAdd,
  onOpenAddMoney,
}: {
  expenses: Expense[];
  members: Member[];
  currency: string;
  totalSpend: number;
  poolContributed: number;
  poolSpent: number;
  poolRemaining: number;
  cashHolderName: string;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
  onOpenAdd: () => void;
  onOpenAddMoney: () => void;
}) {
  const [filter, setFilter] = useState<'all' | ExpenseCategory | 'POOL'>('all');
  const [search, setSearch] = useState('');
  const [showHelper, setShowHelper] = useState(true);
  const [showMoreSummary, setShowMoreSummary] = useState(false);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (filter === 'POOL' && exp.paidByMemberId !== POOL_PAYER_ID) return false;
      if (filter !== 'all' && filter !== 'POOL' && exp.category !== filter) return false;
      if (q) {
        const payerName =
          exp.paidByMemberId === POOL_PAYER_ID
            ? 'group cash box'
            : (memberById.get(exp.paidByMemberId)?.displayName || '').toLowerCase();
        return (
          exp.title.toLowerCase().includes(q) ||
          exp.notes.toLowerCase().includes(q) ||
          payerName.includes(q)
        );
      }
      return true;
    });
  }, [expenses, filter, search, memberById]);

  const grouped = useMemo(() => {
    const groups = new Map<string, Expense[]>();
    for (const exp of filtered) {
      const label = getRelativeDayLabel(exp.spentAt);
      const list = groups.get(label) || [];
      list.push(exp);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [filtered]);

  const lowCashWarning =
    poolContributed > 0 && poolRemaining <= poolContributed * 0.2;
  const emptyCashBox = poolContributed > 0 && poolRemaining <= 0;

  return (
    <div className="space-y-4">
      {/* Dismissible 3-Step First-Time Guide on Empty Trip */}
      {expenses.length === 0 && showHelper && (
        <div className="rounded-2xl border-[1.5px] border-dashed border-[#1B4332]/40 bg-[#DCE8E1]/55 px-4 py-3 text-xs text-[#1B4332] dark:border-[#4EA882]/40 dark:bg-[#1E3329]/55 dark:text-[#C5E4D5]">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold">How this works</p>
              <p className="leading-relaxed">
                <strong>1.</strong> Put money in the box → <strong>2.</strong> Add bills as you
                spend → <strong>3.</strong> Check <strong>Pay Back</strong> at the end
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowHelper(false)}
              aria-label="Hide guide"
              className="shrink-0 cursor-pointer rounded-lg p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top Simple "Group Cash Box" Card */}
      <TiltTicketCard className="overflow-hidden rounded-3xl border-[1.5px] border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-ticket">
        <div className="px-4 pt-4 pb-3.5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 font-display text-base font-bold leading-none">
                <Landmark className="h-4 w-4 text-[#E5A93D]" />
                Group Cash Box
              </p>
              <p className="mt-1 text-[11px] text-[#FFFDF8]/75">
                Common trip money · Cash held by{' '}
                <strong className="text-[#F4CE78]">{cashHolderName}</strong>
              </p>
            </div>
            <TactileButton
              variant="brass"
              size="sm"
              onClick={onOpenAddMoney}
              className="whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Money
            </TactileButton>
          </div>

          {/* 3 Big Readable Numbers Side by Side */}
          <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-[#143326]/75 p-2.5 text-center sm:p-3">
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[#FFFDF8]/70">Put in Box</p>
              <p className="mt-0.5 text-sm font-bold sm:text-lg">
                <RollingCurrency value={poolContributed} currency={currency} />
              </p>
            </div>
            <div className="min-w-0 border-x border-dashed border-white/20 px-1">
              <p className="text-[10px] font-medium text-[#FFFDF8]/70">Spent from Box</p>
              <p className="mt-0.5 text-sm font-bold text-[#F4CE78] sm:text-lg">
                <RollingCurrency value={poolSpent} currency={currency} />
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-[#FFFDF8]/70">Left in Box</p>
              <p
                className={`mt-0.5 text-sm font-bold sm:text-lg ${
                  poolRemaining < 0 ? 'text-[#F5B0B0]' : 'text-[#8EE0BC]'
                }`}
              >
                <RollingCurrency value={poolRemaining} currency={currency} />
              </p>
            </div>
          </div>

          {/* Low / Empty Box Gentle Warning */}
          {lowCashWarning && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F4CE78]/50 bg-[#D99126]/20 px-3 py-2 text-[11px] text-[#FCE3AA]">
              <span className="inline-flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {emptyCashBox
                  ? 'The Group Cash Box is empty.'
                  : 'Running low — under 20% left in the box.'}
              </span>
              <button
                type="button"
                onClick={onOpenAddMoney}
                className="cursor-pointer font-semibold underline underline-offset-2"
              >
                Add More Money
              </button>
            </div>
          )}
        </div>

        {/* Optional Trip Total Strip */}
        <div className="border-t-[1.5px] border-dashed border-[#FFFDF8]/25 bg-[#143326]/65 px-4 py-2 sm:px-5">
          <button
            type="button"
            onClick={() => setShowMoreSummary((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between text-[11px] font-medium text-[#FFFDF8]/85"
          >
            <span>
              Total trip spend: <strong className="font-money">{formatMoney(totalSpend, currency)}</strong>{' '}
              ({expenses.length} {expenses.length === 1 ? 'bill' : 'bills'})
            </span>
            {showMoreSummary ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {showMoreSummary && (
            <p className="mt-1.5 text-[11px] text-[#FFFDF8]/75">
              Paid from Group Box: <strong className="font-money">{formatMoney(poolSpent, currency)}</strong>{' '}
              · Paid from Own Pockets:{' '}
              <strong className="font-money">{formatMoney(Math.max(0, totalSpend - poolSpent), currency)}</strong>
            </p>
          )}
        </div>
      </TiltTicketCard>

      {/* Search + Filters */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#635B51] dark:text-[#A69E92]" />
          <input
            type="search"
            placeholder="Search bills, notes, or who paid..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-2xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] py-2.5 pr-4 pl-10 text-sm text-[#1B1917] shadow-ticket-soft outline-none focus:border-[#1B4332] dark:bg-[#1D2421] dark:text-[#F3EDE2] dark:focus:border-[#4EA882]"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full border-[1.5px] px-3 py-1 text-xs font-semibold transition ${
                filter === opt.value
                  ? 'border-[#1B1917] bg-[#1B1917] text-[#FFFDF8] shadow-[0_2px_0_#C84B31] dark:border-[#E5A93D] dark:bg-[#E5A93D] dark:text-[#141916]'
                  : 'border-[var(--hairline)] bg-[#FFFDF8] text-[#635B51] hover:bg-[#EAE2D3] dark:bg-[#1D2421] dark:text-[#A69E92] dark:hover:bg-[#262F2B]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {grouped.length === 0 ? (
        <div className="ledger-grid flex flex-col items-center justify-center rounded-3xl border-[1.5px] border-dashed border-[var(--hairline)] bg-[#FFFDF8]/70 px-6 py-12 text-center dark:bg-[#1D2421]/60">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[#1B1917] bg-[#EAE2D3] text-[#1B4332] dark:border-[#F3EDE2]/30 dark:bg-[#262F2B] dark:text-[#7BC4A3]">
            <Receipt className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            {expenses.length === 0 ? 'No bills added yet' : 'No matching bills'}
          </h3>
          <p className="mt-1 max-w-xs text-xs text-[#635B51] dark:text-[#A69E92]">
            {expenses.length === 0
              ? 'Put starting money in the box, then tap Add Expense whenever you pay for something.'
              : 'Clear the search box or pick another category.'}
          </p>
          {expenses.length === 0 && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <TactileButton variant="brass" size="sm" onClick={onOpenAddMoney}>
                <Plus className="h-4 w-4" />
                Add Money
              </TactileButton>
              <TactileButton variant="terracotta" size="sm" onClick={onOpenAdd}>
                <Plus className="h-4 w-4" />
                Add First Bill
              </TactileButton>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(([dateLabel, items]) => (
            <div key={dateLabel} className="space-y-2">
              <div className="flex items-baseline justify-between px-1">
                <h3 className="font-mono text-[11px] font-semibold tracking-[0.12em] text-[#635B51] uppercase dark:text-[#A69E92]">
                  {dateLabel}
                </h3>
                <span className="font-money text-xs font-semibold text-[#635B51] dark:text-[#A69E92]">
                  {formatMoney(
                    items.reduce((acc, item) => acc + item.amount, 0),
                    currency,
                  )}
                </span>
              </div>

              <div className="receipt-edge ticket-card divide-y divide-dashed divide-[var(--hairline)] overflow-visible rounded-2xl">
                {items.map((exp) => {
                  const isPool = exp.paidByMemberId === POOL_PAYER_ID;
                  const story = buildExpenseStoryLine(exp, members, currency);
                  return (
                    <div
                      key={exp.id}
                      onClick={() => onEditExpense(exp)}
                      className="flex cursor-pointer items-center gap-3 px-3.5 py-3 transition hover:bg-[#EAE2D3]/40 active:bg-[#EAE2D3]/65 dark:hover:bg-[#262F2B]/55"
                    >
                      <CategoryBadge category={exp.category} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate font-display text-[15px] font-bold text-[#1B1917] dark:text-[#F3EDE2]">
                            {exp.title}
                          </p>
                          {isPool && (
                            <span className="inline-flex shrink-0 items-center gap-0.5 rounded border border-[#A86D14]/60 bg-[#F7EACD] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#7A4E0B] uppercase dark:bg-[#382B14] dark:text-[#E5B863]">
                              <Landmark className="h-2.5 w-2.5" />
                              Box
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs leading-snug text-[#635B51] dark:text-[#A69E92]">
                          {story}
                        </p>
                        {exp.notes && (
                          <p className="mt-0.5 truncate font-mono text-[10px] text-[#635B51]/80 dark:text-[#A69E92]/80">
                            {exp.notes} · {formatDateTime(exp.spentAt)}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <p className="font-money text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
                          {formatMoney(exp.amount, currency)}
                        </p>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteExpense(exp);
                          }}
                          aria-label={`Delete ${exp.title}`}
                          className="cursor-pointer rounded-lg p-1 text-[#635B51] transition hover:bg-[#F5DEDE] hover:text-[#A63232] dark:text-[#A69E92] dark:hover:bg-[#361D1D] dark:hover:text-[#DF6B6B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
