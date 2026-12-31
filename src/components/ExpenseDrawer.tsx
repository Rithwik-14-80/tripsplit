import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Check, Landmark, Trash2, X } from 'lucide-react';
import {
  POOL_PAYER_ID,
  type Expense,
  type ExpenseCategory,
  type Member,
  type SplitType,
} from '../types';
import {
  computeEqualSplits,
  computeExactSplits,
  computePercentSplits,
  roundCurrency,
  toMinorUnits,
} from '../utils/finance';
import { CATEGORY_META, formatMoney } from '../utils/format';
import { Avatar } from './ui/Avatar';
import { CategoryIcon } from './ui/CategoryIcon';
import { useToast } from './ui/ToastProvider';
import { DepthSheetDrawer, TactileButton } from './ui3d';

const CATEGORIES: ExpenseCategory[] = ['food', 'stay', 'transport', 'tickets', 'shopping', 'misc'];

function toLocalDateTimeInput(timestamp: number): string {
  const d = new Date(timestamp);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export interface ExpenseDrawerPayload {
  title: string;
  amount: number;
  category: ExpenseCategory;
  paidByMemberId: string;
  splitType: SplitType;
  splits: Array<{ memberId: string; amount: number }>;
  notes: string;
  spentAt: number;
}

export function ExpenseDrawer({
  open,
  onClose,
  members,
  currency,
  defaultPayerId,
  cashBoxRemaining,
  editingExpense,
  onSave,
  onDelete,
  onOpenAddMoney,
}: {
  open: boolean;
  onClose: () => void;
  members: Member[];
  currency: string;
  defaultPayerId: string;
  cashBoxRemaining: number;
  editingExpense: Expense | null;
  onSave: (payload: ExpenseDrawerPayload, editingId: string | null) => Promise<void>;
  onDelete?: (expenseId: string) => Promise<void>;
  onOpenAddMoney?: () => void;
}) {
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [paidBy, setPaidBy] = useState<string>(defaultPayerId);
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [splitType, setSplitType] = useState<SplitType>('equal');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exactValues, setExactValues] = useState<Record<string, string>>({});
  const [percentValues, setPercentValues] = useState<Record<string, string>>({});
  const [spentAtStr, setSpentAtStr] = useState(toLocalDateTimeInput(Date.now()));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountStr(String(editingExpense.amount));
      setPaidBy(editingExpense.paidByMemberId);
      setCategory(editingExpense.category);
      setSplitType(editingExpense.splitType);
      setNotes(editingExpense.notes || '');
      setSpentAtStr(toLocalDateTimeInput(editingExpense.spentAt));

      const splitMap = new Map(editingExpense.splits.map((s) => [s.memberId, s.amount]));
      setSelectedIds(editingExpense.splits.map((s) => s.memberId));

      const nextExact: Record<string, string> = {};
      const nextPercent: Record<string, string> = {};
      for (const m of members) {
        const amt = splitMap.get(m.id);
        nextExact[m.id] = amt !== undefined ? String(amt) : '';
        nextPercent[m.id] =
          amt !== undefined && editingExpense.amount > 0
            ? String(roundCurrency((amt / editingExpense.amount) * 100))
            : '';
      }
      setExactValues(nextExact);
      setPercentValues(nextPercent);
    } else {
      setTitle('');
      setAmountStr('');
      setPaidBy(defaultPayerId || POOL_PAYER_ID);
      setCategory('food');
      setSplitType('equal');
      setSelectedIds(members.map((m) => m.id));
      const eqPct = members.length > 0 ? roundCurrency(100 / members.length) : 0;
      const nextExact: Record<string, string> = {};
      const nextPercent: Record<string, string> = {};
      members.forEach((m, idx) => {
        nextExact[m.id] = '';
        if (idx === members.length - 1 && members.length > 0) {
          nextPercent[m.id] = String(
            roundCurrency(100 - eqPct * (members.length - 1)),
          );
        } else {
          nextPercent[m.id] = String(eqPct);
        }
      });
      setExactValues(nextExact);
      setPercentValues(nextPercent);
      setSpentAtStr(toLocalDateTimeInput(Date.now()));
      setNotes('');
    }
  }, [open, editingExpense, members, defaultPayerId]);

  const numericAmount = Number(amountStr) || 0;

  // Compute available cash box before this bill (when editing an existing box bill, add back its old amount)
  const effectiveBoxAvailable = useMemo(() => {
    if (editingExpense && editingExpense.paidByMemberId === POOL_PAYER_ID) {
      return roundCurrency(cashBoxRemaining + editingExpense.amount);
    }
    return cashBoxRemaining;
  }, [cashBoxRemaining, editingExpense]);

  const exceedsCashBox =
    paidBy === POOL_PAYER_ID && numericAmount > 0 && numericAmount > effectiveBoxAvailable;

  const computedResult = useMemo(() => {
    if (numericAmount <= 0) {
      return { valid: false, error: 'Enter an amount greater than 0.', splits: [] };
    }
    if (splitType === 'equal') {
      return computeEqualSplits(numericAmount, selectedIds);
    }
    if (splitType === 'exact') {
      return computeExactSplits(
        numericAmount,
        members.map((m) => ({
          memberId: m.id,
          amount: Number(exactValues[m.id] || 0),
        })),
      );
    }
    return computePercentSplits(
      numericAmount,
      members.map((m) => ({
        memberId: m.id,
        percent: Number(percentValues[m.id] || 0),
      })),
    );
  }, [numericAmount, splitType, selectedIds, members, exactValues, percentValues]);

  const exactRemaining = useMemo(() => {
    const sumMinor = members.reduce(
      (acc, m) => acc + toMinorUnits(Number(exactValues[m.id] || 0)),
      0,
    );
    return roundCurrency((toMinorUnits(numericAmount) - sumMinor) / 100);
  }, [members, exactValues, numericAmount]);

  const percentRemaining = useMemo(() => {
    const sum = members.reduce((acc, m) => acc + (Number(percentValues[m.id] || 0) || 0), 0);
    return roundCurrency(100 - sum);
  }, [members, percentValues]);

  const equalPreviewAmount =
    splitType === 'equal' && numericAmount > 0 && selectedIds.length > 0
      ? numericAmount / selectedIds.length
      : 0;

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const fillEqualPercents = () => {
    if (members.length === 0) return;
    const eqPct = roundCurrency(100 / members.length);
    const next: Record<string, string> = {};
    members.forEach((m, i) => {
      next[m.id] =
        i === members.length - 1
          ? String(roundCurrency(100 - eqPct * (members.length - 1)))
          : String(eqPct);
    });
    setPercentValues(next);
  };

  const fillEqualExacts = () => {
    if (numericAmount <= 0 || members.length === 0) return;
    const res = computeEqualSplits(
      numericAmount,
      members.map((m) => m.id),
    );
    const next: Record<string, string> = {};
    for (const s of res.splits) next[s.memberId] = String(s.amount);
    setExactValues(next);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Enter what this bill was for.', { variant: 'error' });
      return;
    }
    if (!computedResult.valid) {
      showToast(computedResult.error || 'Check who shares this bill before saving.', {
        variant: 'error',
      });
      return;
    }

    const parsedDate = new Date(spentAtStr).getTime();
    const spentAt = Number.isFinite(parsedDate) ? parsedDate : Date.now();

    setSaving(true);
    try {
      await onSave(
        {
          title: title.trim(),
          amount: roundCurrency(numericAmount),
          category,
          paidByMemberId: paidBy,
          splitType,
          splits: computedResult.splits,
          notes: notes.trim(),
          spentAt,
        },
        editingExpense?.id ?? null,
      );
      onClose();
    } catch (err) {
      console.error('[TripSplit] saveExpense failed:', err);
      showToast('Could not save this bill. Please try again.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingExpense || !onDelete) return;
    setSaving(true);
    try {
      await onDelete(editingExpense.id);
      onClose();
    } catch (err) {
      console.error('[TripSplit] deleteExpense failed:', err);
      showToast('Could not delete this bill. Please try again.', { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DepthSheetDrawer
      open={open}
      onClose={onClose}
      ariaLabel={editingExpense ? 'Edit Expense' : 'Add Expense'}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-dashed border-[var(--hairline)] px-5 py-3">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#C84B31] uppercase dark:text-[#E07A5F]">
            {editingExpense ? 'Edit Bill' : 'New Bill'}
          </p>
          <h2 className="font-display text-lg font-extrabold text-[#1B1917] dark:text-[#F3EDE2]">
            {editingExpense ? 'Update Expense' : 'Add Expense'}
          </h2>
        </div>
        <div className="flex items-center gap-1.5">
          {editingExpense && onDelete && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              aria-label="Delete expense"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[#A63232]/30 bg-[#F5DEDE] text-[#A63232] transition hover:bg-[#EED0D0] dark:bg-[#361D1D] dark:text-[#DF6B6B]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--hairline)] text-[#635B51] transition hover:bg-[#EAE2D3] dark:text-[#A69E92] dark:hover:bg-[#262F2B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Form Body */}
      <form
        id="expense-form"
        onSubmit={handleSubmit}
        className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
      >
        {/* What was this for? */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            What was this for?
          </label>
          <input
            type="text"
            required
            placeholder="e.g., Lunch, Petrol, Hotel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-[#1B1917]/30 bg-[#FFFDF8] px-3.5 py-2.5 text-sm font-medium text-[#1B1917] outline-none focus:border-[#1B4332] dark:border-[#F3EDE2]/25 dark:bg-[#141916] dark:text-[#F3EDE2]"
          />
        </div>

        {/* How much? */}
        <div>
          <label className="mb-1 block text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            How much?
          </label>
          <div className="relative">
            <span className="font-money pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg font-semibold text-[#635B51]">
              {currency.trim()}
            </span>
            <input
              type="number"
              inputMode="decimal"
              required
              min="0.01"
              step="0.01"
              placeholder="0"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="font-money w-full rounded-xl border-[1.5px] border-[#1B1917]/35 bg-[#FFFDF8] py-3 pr-3.5 pl-9 text-2xl font-semibold text-[#1B1917] outline-none focus:border-[#C84B31] dark:border-[#F3EDE2]/25 dark:bg-[#141916] dark:text-[#F3EDE2]"
            />
          </div>
        </div>

        {/* Who paid? */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            Who paid?
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaidBy(POOL_PAYER_ID)}
              className={`col-span-2 flex cursor-pointer items-center justify-between gap-2 rounded-xl border-[1.5px] px-3.5 py-2.5 text-xs font-semibold transition ${
                paidBy === POOL_PAYER_ID
                  ? 'border-[#1B1917] bg-[#D99126] text-[#1B1917] shadow-[0_2px_0_#1B1917]'
                  : 'border-[var(--hairline)] bg-[#FFFDF8] text-[#1B1917] hover:bg-[#EAE2D3]/60 dark:bg-[#262F2B] dark:text-[#F3EDE2]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Landmark className="h-4 w-4" />
                <span>Group Cash Box</span>
              </span>
              <span className="font-money text-[11px] opacity-85">
                {formatMoney(effectiveBoxAvailable, currency)} left
              </span>
            </button>

            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPaidBy(m.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] px-3 py-2 text-left text-xs font-semibold transition ${
                  paidBy === m.id
                    ? 'border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]'
                    : 'border-[var(--hairline)] bg-[#FFFDF8] text-[#1B1917] hover:bg-[#EAE2D3]/60 dark:bg-[#262F2B] dark:text-[#F3EDE2]'
                }`}
              >
                <Avatar name={m.displayName} color={m.avatarColor} size="xs" />
                <span className="truncate">{m.displayName}</span>
              </button>
            ))}
          </div>

          {exceedsCashBox && (
            <div className="mt-2 flex items-start gap-2 rounded-xl border border-[#A86D14]/60 bg-[#F7EACD] px-3 py-2 text-[11px] leading-snug text-[#5E3C08] dark:border-[#E5A93D]/40 dark:bg-[#382B14] dark:text-[#F2D591]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <div className="flex-1">
                <p>
                  Box only has{' '}
                  <strong className="font-money">
                    {formatMoney(Math.max(0, effectiveBoxAvailable), currency)}
                  </strong>{' '}
                  left — add more money or pick who paid from their own pocket.
                </p>
                {onOpenAddMoney && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAddMoney();
                    }}
                    className="mt-1 cursor-pointer font-semibold underline underline-offset-2"
                  >
                    + Add More Money
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Who shares this bill? */}
        <div className="rounded-2xl border-[1.5px] border-[var(--hairline)] bg-[#EAE2D3]/60 p-3 dark:bg-[#141916]/60">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label className="text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
              Who shares this bill?
            </label>
            {splitType === 'equal' && equalPreviewAmount > 0 && (
              <span className="font-money rounded-full bg-[#DCE8E1] px-2 py-0.5 text-[11px] font-semibold text-[#1B4332] dark:bg-[#1E3329] dark:text-[#7BC4A3]">
                {formatMoney(equalPreviewAmount, currency)} each
              </span>
            )}
          </div>

          <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] p-0.5 dark:bg-[#1D2421]">
            {(
              [
                { id: 'equal', label: 'Split Equally' },
                { id: 'exact', label: 'Exact Amounts' },
                { id: 'percent', label: 'By %' },
              ] as Array<{ id: SplitType; label: string }>
            ).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSplitType(mode.id)}
                className={`cursor-pointer rounded-lg px-1 py-1.5 text-[11px] font-semibold leading-tight transition ${
                  splitType === mode.id
                    ? 'bg-[#1B4332] text-[#FFFDF8]'
                    : 'text-[#635B51] dark:text-[#A69E92]'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {splitType === 'equal' && (
            <div className="space-y-1.5">
              {members.map((m) => {
                const checked = selectedIds.includes(m.id);
                const previewAmt = computedResult.splits.find((s) => s.memberId === m.id)?.amount;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleMember(m.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-2.5 py-2 text-left transition ${
                      checked
                        ? 'border-[#1B1917]/20 bg-[#FFFDF8] dark:border-[#F3EDE2]/20 dark:bg-[#1D2421]'
                        : 'border-transparent opacity-50 hover:opacity-80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-md border-[1.5px] ${
                          checked
                            ? 'border-[#1B1917] bg-[#1B4332] text-[#FFFDF8]'
                            : 'border-[#635B51]/50 bg-[#FFFDF8] dark:bg-[#262F2B]'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <Avatar name={m.displayName} color={m.avatarColor} size="xs" />
                      <span className="text-sm font-medium text-[#1B1917] dark:text-[#F3EDE2]">
                        {m.displayName}
                      </span>
                    </div>
                    <span className="font-money text-xs font-semibold text-[#1B4332] dark:text-[#4EA882]">
                      {checked && previewAmt !== undefined
                        ? formatMoney(previewAmt, currency)
                        : 'Skipped'}
                    </span>
                  </button>
                );
              })}
              <div className="flex justify-end pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(
                      selectedIds.length === members.length ? [] : members.map((m) => m.id),
                    )
                  }
                  className="cursor-pointer text-[11px] font-semibold text-[#C84B31] dark:text-[#E07A5F]"
                >
                  {selectedIds.length === members.length ? 'Clear all' : 'Select everyone'}
                </button>
              </div>
            </div>
          )}

          {splitType === 'exact' && (
            <div className="space-y-2">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-2.5 py-1.5 dark:bg-[#1D2421]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar name={m.displayName} color={m.avatarColor} size="xs" />
                    <span className="truncate text-sm font-medium text-[#1B1917] dark:text-[#F3EDE2]">
                      {m.displayName}
                    </span>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0"
                    value={exactValues[m.id] ?? ''}
                    onChange={(e) =>
                      setExactValues((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    className="font-money w-24 rounded-lg border border-[var(--hairline)] bg-[#F4EFE4] px-2.5 py-1.5 text-right text-sm font-semibold text-[#1B1917] outline-none focus:border-[#C84B31] dark:bg-[#141916] dark:text-[#F3EDE2]"
                  />
                </div>
              ))}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={fillEqualExacts}
                  className="cursor-pointer text-[11px] font-semibold text-[#C84B31] dark:text-[#E07A5F]"
                >
                  Split evenly
                </button>
                {numericAmount > 0 && (
                  <p
                    className={`font-money text-xs font-semibold ${
                      exactRemaining === 0
                        ? 'text-[#246A4F] dark:text-[#4EA882]'
                        : 'text-[#A63232] dark:text-[#DF6B6B]'
                    }`}
                  >
                    {exactRemaining === 0
                      ? 'Matches total'
                      : exactRemaining > 0
                        ? `${formatMoney(exactRemaining, currency, { exact: true })} left`
                        : `${formatMoney(Math.abs(exactRemaining), currency, { exact: true })} over`}
                  </p>
                )}
              </div>
            </div>
          )}

          {splitType === 'percent' && (
            <div className="space-y-2">
              {members.map((m) => {
                const previewAmt = computedResult.splits.find((s) => s.memberId === m.id)?.amount;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-2.5 py-1.5 dark:bg-[#1D2421]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar name={m.displayName} color={m.avatarColor} size="xs" />
                      <span className="truncate text-sm font-medium text-[#1B1917] dark:text-[#F3EDE2]">
                        {m.displayName}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-money w-16 text-right text-[11px] font-medium text-[#635B51]">
                        {previewAmt !== undefined ? formatMoney(previewAmt, currency) : ''}
                      </span>
                      <div className="relative">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          max="100"
                          step="0.01"
                          placeholder="0"
                          value={percentValues[m.id] ?? ''}
                          onChange={(e) =>
                            setPercentValues((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          className="font-money w-20 rounded-lg border border-[var(--hairline)] bg-[#F4EFE4] py-1.5 pr-6 pl-2 text-right text-sm font-semibold text-[#1B1917] outline-none focus:border-[#C84B31] dark:bg-[#141916] dark:text-[#F3EDE2]"
                        />
                        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 font-mono text-xs text-[#635B51]">
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={fillEqualPercents}
                  className="cursor-pointer text-[11px] font-semibold text-[#C84B31] dark:text-[#E07A5F]"
                >
                  Even %
                </button>
                <p
                  className={`font-money text-xs font-semibold ${
                    Math.abs(percentRemaining) <= 0.01
                      ? 'text-[#246A4F] dark:text-[#4EA882]'
                      : 'text-[#A63232] dark:text-[#DF6B6B]'
                  }`}
                >
                  {Math.abs(percentRemaining) <= 0.01
                    ? 'Adds up to 100%'
                    : percentRemaining > 0
                      ? `${percentRemaining.toFixed(1)}% left`
                      : `${Math.abs(percentRemaining).toFixed(1)}% over`}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Category */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            Category
          </label>
          <div className="grid grid-cols-3 gap-2">
            {CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-xl border-[1.5px] px-2.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]'
                      : 'border-[var(--hairline)] bg-[#EAE2D3]/45 text-[#1B1917] hover:bg-[#EAE2D3] dark:bg-[#262F2B]/70 dark:text-[#F3EDE2]'
                  }`}
                >
                  <CategoryIcon category={cat} className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{meta.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Date/Time + Notes */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
              When
            </label>
            <input
              type="datetime-local"
              value={spentAtStr}
              onChange={(e) => setSpentAtStr(e.target.value)}
              className="font-money w-full rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
              Short note (optional)
            </label>
            <input
              type="text"
              placeholder="Place or details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
            />
          </div>
        </div>
      </form>

      {/* Sticky Save Footer */}
      <div className="pb-safe border-t border-dashed border-[var(--hairline)] bg-[#FFFDF8] px-5 py-3.5 dark:bg-[#1D2421]">
        {!computedResult.valid && numericAmount > 0 && (
          <p className="mb-2 text-center text-xs font-semibold text-[#A63232] dark:text-[#DF6B6B]">
            {computedResult.error}
          </p>
        )}
        <TactileButton
          type="submit"
          form="expense-form"
          variant="terracotta"
          size="lg"
          fullWidth
          disabled={saving || !computedResult.valid}
        >
          {saving
            ? 'Saving...'
            : editingExpense
              ? 'Save Changes'
              : `Save ${numericAmount > 0 ? formatMoney(numericAmount, currency) : 'Expense'}`}
        </TactileButton>
      </div>
    </DepthSheetDrawer>
  );
}
