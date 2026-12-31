import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronDown, ChevronUp, Landmark, Trash2, Users, X } from 'lucide-react';
import type { KittyContribution, Member } from '../types';
import { roundCurrency } from '../utils/finance';
import { formatDateTime, formatMoney } from '../utils/format';
import { Avatar } from './ui/Avatar';
import { useToast } from './ui/ToastProvider';
import { DepthSheetDrawer, TactileButton } from './ui3d';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000] as const;

export function AddMoneyDrawer({
  open,
  onClose,
  members,
  currency,
  defaultMemberId,
  cashHolderMember,
  contributions,
  onAddOne,
  onAddEveryone,
  onDeleteContribution,
}: {
  open: boolean;
  onClose: () => void;
  members: Member[];
  currency: string;
  defaultMemberId: string;
  cashHolderMember: Member | null;
  contributions: KittyContribution[];
  onAddOne: (input: {
    memberId: string;
    amount: number;
    note: string;
    receivedByMemberId: string | null;
  }) => Promise<void>;
  onAddEveryone: (input: {
    memberIds: string[];
    amountPerPerson: number;
    note: string;
    receivedByMemberId: string | null;
  }) => Promise<void>;
  onDeleteContribution: (entry: KittyContribution) => Promise<void>;
}) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'one' | 'everyone'>('one');
  const [selectedMemberId, setSelectedMemberId] = useState(defaultMemberId);
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  useEffect(() => {
    if (!open) return;
    setMode('one');
    setSelectedMemberId(defaultMemberId || members[0]?.id || '');
    setCheckedIds(members.map((m) => m.id));
    setAmountStr('');
    setNote('');
    setConfirmDeleteId(null);
  }, [open, defaultMemberId, members]);

  const numericAmount = roundCurrency(Number(amountStr) || 0);
  const everyoneTotal = roundCurrency(numericAmount * checkedIds.length);
  const holderName = cashHolderMember?.displayName || members[0]?.displayName || 'cash holder';

  const handleQuickAdd = (delta: number) => {
    const current = Number(amountStr) || 0;
    const next = roundCurrency(current + delta);
    setAmountStr(String(next));
  };

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      showToast('Enter an amount greater than 0.', { variant: 'error' });
      return;
    }

    setSaving(true);
    try {
      if (mode === 'one') {
        if (!selectedMemberId) {
          showToast('Pick who gave the money.', { variant: 'error' });
          return;
        }
        await onAddOne({
          memberId: selectedMemberId,
          amount: numericAmount,
          note: note.trim(),
          receivedByMemberId: cashHolderMember?.id ?? null,
        });
        const name = memberById.get(selectedMemberId)?.displayName || 'Member';
        showToast(`Added ${formatMoney(numericAmount, currency)} from ${name}`);
      } else {
        if (checkedIds.length === 0) {
          showToast('Check at least one person.', { variant: 'error' });
          return;
        }
        await onAddEveryone({
          memberIds: checkedIds,
          amountPerPerson: numericAmount,
          note: note.trim(),
          receivedByMemberId: cashHolderMember?.id ?? null,
        });
        showToast(
          `Added ${formatMoney(everyoneTotal, currency)} (${checkedIds.length} people × ${formatMoney(numericAmount, currency)})`,
        );
      }
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not save money. Please try again.',
        { variant: 'error' },
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (entry: KittyContribution) => {
    setDeletingId(entry.id);
    try {
      await onDeleteContribution(entry);
      setConfirmDeleteId(null);
      showToast(`Removed ${formatMoney(entry.amount, currency)} entry`, { variant: 'info' });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not remove entry. Please try again.',
        { variant: 'error' },
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <DepthSheetDrawer
      open={open}
      onClose={onClose}
      ariaLabel="Add Money to Group Cash Box"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-dashed border-[var(--hairline)] px-5 py-3">
        <div>
          <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#84530C] uppercase dark:text-[#E5B863]">
            Group Cash Box
          </p>
          <h2 className="font-display text-lg font-extrabold text-[#1B1917] dark:text-[#F3EDE2]">
            Add Money
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--hairline)] text-[#635B51] transition hover:bg-[#EAE2D3] dark:text-[#A69E92] dark:hover:bg-[#262F2B]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <form
        id="add-money-form"
        onSubmit={handleSubmit}
        className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
      >
        {/* Two Simple Tabs */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3] p-1 dark:bg-[#141916]">
          <button
            type="button"
            onClick={() => setMode('one')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'one'
                ? 'border border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]'
                : 'text-[#635B51] dark:text-[#A69E92]'
            }`}
          >
            <Landmark className="h-3.5 w-3.5" />
            One Person
          </button>
          <button
            type="button"
            onClick={() => setMode('everyone')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              mode === 'everyone'
                ? 'border border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]'
                : 'text-[#635B51] dark:text-[#A69E92]'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Everyone
          </button>
        </div>

        {/* Amount Input + Quick Amount Buttons */}
        <div>
          <label className="mb-1 block font-mono text-[10px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
            {mode === 'one' ? 'How much did they give?' : 'Amount per person'}
          </label>
          <div className="relative">
            <span className="font-money pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-base font-semibold text-[#635B51]">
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
              className="font-money w-full rounded-xl border-[1.5px] border-[#1B1917]/35 bg-[#FFFDF8] py-3 pr-3.5 pl-9 text-xl font-semibold text-[#1B1917] outline-none focus:border-[#1B4332] dark:border-[#F3EDE2]/25 dark:bg-[#141916] dark:text-[#F3EDE2]"
            />
          </div>
          <div className="mt-2 grid grid-cols-4 gap-1.5">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => handleQuickAdd(amt)}
                className="font-money cursor-pointer rounded-xl border border-[#1B1917]/25 border-b-2 bg-[#F7EACD] py-1.5 text-[11px] font-semibold text-[#5E3C08] transition hover:bg-[#F2DFAF] active:translate-y-[1px] dark:border-[#E5A93D]/40 dark:bg-[#382B14] dark:text-[#E5B863]"
              >
                +{currency.trim()}
                {amt.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        </div>

        {/* One Person Picker */}
        {mode === 'one' ? (
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
              Who gave this money?
            </label>
            <div className="grid grid-cols-2 gap-2">
              {members.map((m) => {
                const active = selectedMemberId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMemberId(m.id)}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border-[1.5px] px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]'
                        : 'border-[var(--hairline)] bg-[#FFFDF8] text-[#1B1917] hover:bg-[#EAE2D3]/60 dark:bg-[#262F2B] dark:text-[#F3EDE2]'
                    }`}
                  >
                    <Avatar name={m.displayName} color={m.avatarColor} size="xs" />
                    <span className="truncate">{m.displayName}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 rounded-xl border border-dashed border-[var(--hairline)] bg-[#EAE2D3]/45 px-3 py-2 text-[11px] text-[#635B51] dark:bg-[#141916]/60 dark:text-[#A69E92]">
              Given to <strong className="text-[#1B1917] dark:text-[#F3EDE2]">{holderName}</strong>{' '}
              (holding the cash)
            </p>
          </div>
        ) : (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-mono text-[10px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Who paid this amount?
              </label>
              <button
                type="button"
                onClick={() =>
                  setCheckedIds(
                    checkedIds.length === members.length ? [] : members.map((m) => m.id),
                  )
                }
                className="cursor-pointer font-mono text-[10px] font-semibold text-[#C84B31] uppercase dark:text-[#E07A5F]"
              >
                {checkedIds.length === members.length ? 'Clear' : 'All'}
              </button>
            </div>
            <div className="space-y-1.5 rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3]/50 p-2.5 dark:bg-[#141916]/60">
              {members.map((m) => {
                const checked = checkedIds.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleChecked(m.id)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-2.5 py-2 text-left transition ${
                      checked
                        ? 'border-[#1B1917]/20 bg-[#FFFDF8] dark:border-[#F3EDE2]/20 dark:bg-[#1D2421]'
                        : 'border-transparent opacity-50'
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
                      {checked && numericAmount > 0
                        ? formatMoney(numericAmount, currency)
                        : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="font-money mt-2 rounded-xl border border-[#1B4332]/30 bg-[#DCE8E1]/70 px-3 py-2 text-center text-xs font-semibold text-[#1B4332] dark:border-[#4EA882]/40 dark:bg-[#1E3329] dark:text-[#7BC4A3]">
              {checkedIds.length} {checkedIds.length === 1 ? 'person' : 'people'} ×{' '}
              {formatMoney(numericAmount, currency)} = {formatMoney(everyoneTotal, currency)} added
            </p>
          </div>
        )}

        {/* Optional Note */}
        <div>
          <label className="mb-1 block font-mono text-[10px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
            Short Note (Optional)
          </label>
          <input
            type="text"
            maxLength={120}
            placeholder="e.g., Starting money, Petrol top-up"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-3.5 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
          />
        </div>

        {/* Collapsible Money Added History */}
        <div className="rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3]/35 dark:bg-[#141916]/50">
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-left"
          >
            <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-[#1B1917] uppercase dark:text-[#F3EDE2]">
              Money Added History ({contributions.length})
            </span>
            {historyOpen ? (
              <ChevronUp className="h-4 w-4 text-[#635B51]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#635B51]" />
            )}
          </button>

          {historyOpen && (
            <div className="divide-y divide-dashed divide-[var(--hairline)] border-t border-dashed border-[var(--hairline)] px-3.5 pb-2">
              {contributions.length === 0 ? (
                <p className="py-3 text-center text-xs text-[#635B51] dark:text-[#A69E92]">
                  No money added yet.
                </p>
              ) : (
                contributions.map((entry) => {
                  const who = memberById.get(entry.memberId)?.displayName || 'Friend';
                  const confirming = confirmDeleteId === entry.id;
                  return (
                    <div key={entry.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
                          {who}{' '}
                          <span className="font-money text-[#246A4F] dark:text-[#4EA882]">
                            +{formatMoney(entry.amount, currency)}
                          </span>
                        </p>
                        <p className="font-mono truncate text-[10px] text-[#635B51] dark:text-[#A69E92]">
                          {formatDateTime(entry.contributedAt)}
                          {entry.note ? ` · ${entry.note}` : ''}
                        </p>
                      </div>

                      {confirming ? (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === entry.id}
                            onClick={() => void handleDelete(entry)}
                            className="cursor-pointer rounded-lg bg-[#A63232] px-2 py-1 font-mono text-[10px] font-semibold text-[#FFFDF8] uppercase disabled:opacity-50"
                          >
                            {deletingId === entry.id ? '...' : 'Remove'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="cursor-pointer rounded-lg border border-[var(--hairline)] px-2 py-1 font-mono text-[10px] font-semibold text-[#635B51] uppercase"
                          >
                            Keep
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(entry.id)}
                          aria-label={`Remove ${who}'s money entry`}
                          className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--hairline)] px-2 py-1 font-mono text-[10px] font-semibold text-[#635B51] uppercase transition hover:border-[#A63232]/40 hover:bg-[#F5DEDE] hover:text-[#A63232] dark:text-[#A69E92]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Undo
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </form>

      {/* Footer Submit */}
      <div className="pb-safe border-t border-dashed border-[var(--hairline)] bg-[#FFFDF8] px-5 py-3.5 dark:bg-[#1D2421]">
        <TactileButton
          type="submit"
          form="add-money-form"
          variant="pine"
          size="lg"
          fullWidth
          disabled={
            saving ||
            numericAmount <= 0 ||
            (mode === 'one' ? !selectedMemberId : checkedIds.length === 0)
          }
        >
          {saving
            ? 'Saving...'
            : mode === 'one'
              ? 'Save to Cash Box'
              : 'Add for Everyone'}
        </TactileButton>
      </div>
    </DepthSheetDrawer>
  );
}
