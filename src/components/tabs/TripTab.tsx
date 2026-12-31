import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Compass,
  Copy,
  Download,
  FileSpreadsheet,
  Landmark,
  LogOut,
  Moon,
  Plus,
  Printer,
  Share2,
  SlidersHorizontal,
  Sun,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { APP_CONFIG, CURRENCY_OPTIONS } from '../../config/app';
import type {
  Expense,
  Member,
  Settlement,
  Trip,
  TripBalanceReport,
} from '../../types';
import { validateUpiId } from '../../utils/finance';
import {
  buildTripCsv,
  buildWhatsAppSummary,
  downloadTextFile,
  formatDateRange,
  formatMoney,
} from '../../utils/format';
import type { PwaInstallState } from '../InstallBanner';
import { Avatar } from '../ui/Avatar';
import { useToast } from '../ui/ToastProvider';
import { TactileButton, TiltTicketCard, useMotionSettings } from '../ui3d';

export function TripTab({
  trip,
  members,
  currentMember,
  cashHolderMemberId,
  expenses,
  settlements,
  report,
  theme,
  onToggleTheme,
  install,
  onUpdateTrip,
  onAddMember,
  onUpdateMember,
  onRemoveMember,
  onSelectCurrentMember,
  onOpenAddMoney,
  onSwitchTrip,
}: {
  trip: Trip;
  members: Member[];
  currentMember: Member | null;
  cashHolderMemberId: string | null;
  expenses: Expense[];
  settlements: Settlement[];
  report: TripBalanceReport;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  install: PwaInstallState;
  onUpdateTrip: (
    patch: Partial<
      Pick<Trip, 'name' | 'budget' | 'currency' | 'startDate' | 'endDate' | 'kittyHolderMemberId'>
    >,
  ) => Promise<void>;
  onAddMember: (input: {
    displayName: string;
    upiId?: string;
    isManaged: boolean;
    kittyContributed?: number;
  }) => Promise<void>;
  onUpdateMember: (
    memberId: string,
    patch: Partial<Pick<Member, 'displayName' | 'upiId' | 'kittyContributed'>>,
  ) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
  onSelectCurrentMember: (memberId: string) => void;
  onOpenAddMoney: () => void;
  onSwitchTrip: () => void;
}) {
  const { showToast } = useToast();
  const {
    reducedMotion,
    toggleReducedMotion,
    gyroEnabled,
    setGyroEnabled,
    requestGyroPermission,
  } = useMotionSettings();
  const [copiedCode, setCopiedCode] = useState(false);

  const [showAddMember, setShowAddMember] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUpi, setNewUpi] = useState('');
  const [newKitty, setNewKitty] = useState('');
  const [newIsManaged, setNewIsManaged] = useState(true);
  const [addingMember, setAddingMember] = useState(false);

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editUpi, setEditUpi] = useState('');
  const [editKitty, setEditKitty] = useState('');

  const [budgetDraft, setBudgetDraft] = useState(String(trip.budget));

  useEffect(() => {
    setBudgetDraft(String(trip.budget));
  }, [trip.budget]);

  const shareUrl = `${window.location.origin}/?code=${trip.code}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(trip.code);
      setCopiedCode(true);
      showToast(`Copied trip code ${trip.code}`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToast('Could not copy code', { variant: 'error' });
    }
  };

  const handleShareInvite = async () => {
    const text = `Join our trip "${trip.name}" on ${APP_CONFIG.name}!\nJoin Code: ${trip.code}\n${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: trip.name, text, url: shareUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('Invite link copied!');
    } catch {
      showToast('Could not share invite link', { variant: 'error' });
    }
  };

  const handleShareWhatsAppSummary = async () => {
    const summary = buildWhatsAppSummary(trip, members, report);
    if (navigator.share) {
      try {
        await navigator.share({ title: `${trip.name} Summary`, text: summary });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(summary);
      showToast('WhatsApp summary copied! Paste it into your group chat.');
    } catch {
      showToast('Could not copy summary', { variant: 'error' });
    }
  };

  const handleExportCsv = () => {
    const csv = buildTripCsv(trip, members, expenses, settlements);
    const safeName = trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    downloadTextFile(`${safeName || 'trip'}-expenses.csv`, csv, 'text/csv;charset=utf-8;');
    showToast('Downloaded spreadsheet (CSV)');
  };

  const handleAddMemberSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (newUpi.trim() && !validateUpiId(newUpi.trim())) {
      showToast('Enter a valid UPI ID (like name@bank).', { variant: 'error' });
      return;
    }
    setAddingMember(true);
    try {
      await onAddMember({
        displayName: newName.trim(),
        upiId: newUpi.trim(),
        isManaged: newIsManaged,
        kittyContributed: Number(newKitty) || 0,
      });
      setNewName('');
      setNewUpi('');
      setNewKitty('');
      setShowAddMember(false);
      showToast(`Added ${newName.trim()}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add person.', {
        variant: 'error',
      });
    } finally {
      setAddingMember(false);
    }
  };

  const handleSaveMemberEdit = async (memberId: string) => {
    if (editUpi.trim() && !validateUpiId(editUpi.trim())) {
      showToast('Enter a valid UPI ID (like name@bank).', { variant: 'error' });
      return;
    }
    await onUpdateMember(memberId, {
      upiId: editUpi.trim(),
      kittyContributed: Number(editKitty) || 0,
    });
    setEditingMemberId(null);
    showToast('Updated details');
  };

  const handleSaveBudget = async () => {
    const val = Math.max(0, Number(budgetDraft) || 0);
    await onUpdateTrip({ budget: val });
    showToast('Budget saved');
  };

  const handleHolderChange = async (newHolderId: string) => {
    try {
      await onUpdateTrip({ kittyHolderMemberId: newHolderId });
      const who = members.find((m) => m.id === newHolderId)?.displayName || 'Friend';
      showToast(`Cash box is now held by ${who}`);
    } catch {
      showToast('Could not change who holds the cash box.', { variant: 'error' });
    }
  };

  const handleGyroToggle = async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      showToast('Phone tilt turned off', { variant: 'info' });
      return;
    }
    const ok = await requestGyroPermission();
    if (ok) {
      showToast('Phone tilt turned on');
    } else {
      showToast('Tilt sensor is not available on this phone', { variant: 'info' });
    }
  };

  return (
    <div className="space-y-4">
      {/* Shareable Join Code Card */}
      <TiltTicketCard className="overflow-hidden rounded-3xl border-[1.5px] border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-ticket">
        <div className="p-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#E5A93D] uppercase">
              Group Join Code
            </span>
            <Compass className="h-4 w-4 text-[#FFFDF8]/60" />
          </div>

          <div className="mt-2 flex items-center justify-between gap-3">
            <div>
              <p className="font-money text-4xl font-semibold tracking-[0.18em]">{trip.code}</p>
              <p className="mt-1 font-mono text-[11px] text-[#FFFDF8]/75">
                {formatDateRange(trip.startDate, trip.endDate)} · {members.length} people
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/30 border-b-[3px] border-b-[#0D241B] bg-white/12 px-3.5 py-2 font-mono text-xs font-semibold text-[#FFFDF8] uppercase transition hover:bg-white/20"
            >
              {copiedCode ? <Check className="h-4 w-4 text-[#E5A93D]" /> : <Copy className="h-4 w-4" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="border-t-[1.5px] border-dashed border-white/25 bg-[#143326]/75 px-5 py-3">
          <TactileButton variant="brass" size="sm" fullWidth onClick={() => void handleShareInvite()}>
            <Share2 className="h-3.5 w-3.5" />
            Share Invite Link
          </TactileButton>
        </div>
      </TiltTicketCard>

      {/* Cash Box Holder + Trip Settings */}
      <div className="ticket-card space-y-3 rounded-3xl p-4">
        <h3 className="font-display text-sm font-bold text-[#1B1917] dark:text-[#F3EDE2]">
          Trip &amp; Cash Box Settings
        </h3>

        <div>
          <label
            htmlFor="cash-holder-select"
            className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-[#1B1917] dark:text-[#F3EDE2]"
          >
            <Landmark className="h-3.5 w-3.5 text-[#84530C] dark:text-[#E5B863]" />
            Who is holding the cash box?
          </label>
          <select
            id="cash-holder-select"
            value={cashHolderMemberId || ''}
            onChange={(e) => void handleHolderChange(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2.5 text-sm font-semibold text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-[#635B51] dark:text-[#A69E92]">
            Any leftover money in the box shows under this person on the Pay Back tab.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-dashed border-[var(--hairline)] pt-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#635B51] dark:text-[#A69E92]">
              Trip Budget ({trip.currency.trim()})
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="font-money w-full rounded-xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-sm font-semibold text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
              />
              <TactileButton variant="pine" size="sm" onClick={() => void handleSaveBudget()}>
                Save
              </TactileButton>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#635B51] dark:text-[#A69E92]">
              Currency
            </label>
            <select
              value={trip.currency}
              onChange={(e) => void onUpdateTrip({ currency: e.target.value })}
              className="w-full rounded-xl border-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-sm font-semibold text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
            >
              {CURRENCY_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.symbol}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Members List with + Add Money right next to it */}
      <div className="ticket-card rounded-3xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            Members ({members.length})
          </h3>
          <div className="flex items-center gap-1.5">
            <TactileButton variant="brass" size="sm" onClick={onOpenAddMoney}>
              <Plus className="h-3.5 w-3.5" />
              Add Money
            </TactileButton>
            <TactileButton
              variant="paper"
              size="sm"
              onClick={() => setShowAddMember((v) => !v)}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add
            </TactileButton>
          </div>
        </div>

        {showAddMember && (
          <form
            onSubmit={handleAddMemberSubmit}
            className="mb-3 space-y-2.5 rounded-2xl border-[1.5px] border-dashed border-[#1B4332]/40 bg-[#DCE8E1]/40 p-3 dark:border-[#4EA882]/40 dark:bg-[#1E3329]/40"
          >
            <input
              type="text"
              required
              placeholder="Name (e.g., Dadi, Aarav Jr.)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="UPI ID (optional)"
                value={newUpi}
                onChange={(e) => setNewUpi(e.target.value)}
                className="font-mono rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
              />
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Starting box money"
                value={newKitty}
                onChange={(e) => setNewKitty(e.target.value)}
                className="font-money rounded-xl border border-[var(--hairline)] bg-[#FFFDF8] px-3 py-2 text-xs text-[#1B1917] outline-none focus:border-[#1B4332] dark:bg-[#141916] dark:text-[#F3EDE2]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#1B1917] dark:text-[#F3EDE2]">
              <input
                type="checkbox"
                checked={newIsManaged}
                onChange={(e) => setNewIsManaged(e.target.checked)}
                className="rounded border-[#1B1917]/30 accent-[#1B4332]"
              />
              Friend Without Phone (add their bills for them)
            </label>
            <TactileButton type="submit" variant="pine" size="sm" fullWidth disabled={addingMember}>
              {addingMember ? 'Adding...' : 'Add Person'}
            </TactileButton>
          </form>
        )}

        <div className="space-y-2">
          {members.map((m) => {
            const isEditing = editingMemberId === m.id;
            const isMe = currentMember?.id === m.id;
            const isHolder = cashHolderMemberId === m.id;
            return (
              <div
                key={m.id}
                className="rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3]/45 px-3.5 py-2.5 dark:bg-[#262F2B]/55"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={m.displayName} color={m.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-display text-sm font-bold text-[#1B1917] dark:text-[#F3EDE2]">
                          {m.displayName}
                        </p>
                        {isMe && (
                          <span className="rounded border border-[#1B4332]/40 bg-[#DCE8E1] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#1B4332] uppercase dark:bg-[#1E3329] dark:text-[#7BC4A3]">
                            You
                          </span>
                        )}
                        {isHolder && (
                          <span className="rounded border border-[#A86D14]/40 bg-[#F7EACD] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#7A4E0B] uppercase dark:bg-[#382B14] dark:text-[#E5B863]">
                            Holds Cash
                          </span>
                        )}
                        {m.isManaged && (
                          <span className="rounded border border-[var(--hairline)] bg-[#FFFDF8] px-1.5 py-0.5 text-[9px] font-semibold text-[#635B51] dark:bg-[#1D2421] dark:text-[#A69E92]">
                            Friend Without Phone
                          </span>
                        )}
                      </div>
                      <p className="font-mono truncate text-[10px] text-[#635B51] dark:text-[#A69E92]">
                        {m.upiId || 'No UPI ID'} · Box{' '}
                        {formatMoney(m.kittyContributed || 0, trip.currency)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {!isMe && !m.isManaged && (
                      <button
                        type="button"
                        onClick={() => onSelectCurrentMember(m.id)}
                        className="cursor-pointer rounded-lg px-2 py-1 font-mono text-[10px] font-semibold text-[#635B51] uppercase hover:bg-[#EAE2D3] dark:hover:bg-[#1D2421]"
                      >
                        Switch
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          setEditingMemberId(null);
                        } else {
                          setEditingMemberId(m.id);
                          setEditUpi(m.upiId || '');
                          setEditKitty(String(m.kittyContributed || 0));
                        }
                      }}
                      className="cursor-pointer rounded-lg px-2 py-1 font-mono text-[10px] font-semibold text-[#1B4332] uppercase hover:bg-[#DCE8E1] dark:text-[#4EA882] dark:hover:bg-[#1E3329]"
                    >
                      {isEditing ? 'Close' : 'Edit'}
                    </button>
                  </div>
                </div>

                {isEditing && (
                  <div className="mt-2.5 space-y-2 border-t border-dashed border-[var(--hairline)] pt-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[10px] font-semibold text-[#635B51]">
                          UPI ID
                        </label>
                        <input
                          type="text"
                          placeholder="name@bank"
                          value={editUpi}
                          onChange={(e) => setEditUpi(e.target.value)}
                          className="font-mono w-full rounded-lg border border-[var(--hairline)] bg-[#FFFDF8] px-2.5 py-1.5 text-xs text-[#1B1917] dark:bg-[#141916] dark:text-[#F3EDE2]"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] font-semibold text-[#635B51]">
                          Total in box
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={editKitty}
                          onChange={(e) => setEditKitty(e.target.value)}
                          className="font-money w-full rounded-lg border border-[var(--hairline)] bg-[#FFFDF8] px-2.5 py-1.5 text-xs text-[#1B1917] dark:bg-[#141916] dark:text-[#F3EDE2]"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      {!isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            void onRemoveMember(m.id);
                            setEditingMemberId(null);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-mono text-[10px] font-semibold text-[#A63232] uppercase hover:bg-[#F5DEDE] dark:text-[#DF6B6B]"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      )}
                      <TactileButton
                        variant="pine"
                        size="sm"
                        onClick={() => void handleSaveMemberEdit(m.id)}
                        className="ml-auto"
                      >
                        Save
                      </TactileButton>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Share & Download */}
      <div className="ticket-card rounded-3xl p-4">
        <h3 className="mb-3 font-display text-sm font-bold text-[#1B1917] dark:text-[#F3EDE2]">
          Share &amp; Save
        </h3>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <TactileButton variant="emerald" size="sm" onClick={() => void handleShareWhatsAppSummary()}>
            <Share2 className="h-3.5 w-3.5" />
            WhatsApp Summary
          </TactileButton>
          <TactileButton variant="paper" size="sm" onClick={handleExportCsv}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Download CSV
          </TactileButton>
          <TactileButton variant="paper" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </TactileButton>
        </div>
      </div>

      {/* Preferences */}
      <div className="ticket-card divide-y divide-dashed divide-[var(--hairline)] overflow-hidden rounded-3xl px-4">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full cursor-pointer items-center justify-between py-3.5 text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]"
        >
          <span className="flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-[#E5A93D]" />
            ) : (
              <Sun className="h-4 w-4 text-[#C84B31]" />
            )}
            Look
          </span>
          <span className="rounded-md border border-[var(--hairline)] bg-[#EAE2D3] px-2.5 py-0.5 font-mono text-[11px] font-semibold dark:bg-[#262F2B]">
            {theme === 'dark' ? 'Night Train' : 'Daylight'}
          </span>
        </button>

        <button
          type="button"
          onClick={toggleReducedMotion}
          className="flex w-full cursor-pointer items-center justify-between py-3.5 text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]"
        >
          <span className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[#1B4332] dark:text-[#4EA882]" />
            Motion Effects
          </span>
          <span className="rounded-md border border-[var(--hairline)] bg-[#EAE2D3] px-2.5 py-0.5 font-mono text-[11px] font-semibold dark:bg-[#262F2B]">
            {reducedMotion ? 'Reduced' : 'Full 3D'}
          </span>
        </button>

        {!reducedMotion && (
          <button
            type="button"
            onClick={() => void handleGyroToggle()}
            className="flex w-full cursor-pointer items-center justify-between py-3.5 text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]"
          >
            <span className="flex items-center gap-2.5">
              <Compass className="h-4 w-4 text-[#B87414] dark:text-[#E5A93D]" />
              Phone Tilt Sensor
            </span>
            <span className="rounded-md border border-[var(--hairline)] bg-[#EAE2D3] px-2.5 py-0.5 font-mono text-[11px] font-semibold dark:bg-[#262F2B]">
              {gyroEnabled ? 'On' : 'Off'}
            </span>
          </button>
        )}

        {!install.isInstalled && (install.canInstall || install.isIosSafari) && (
          <button
            type="button"
            onClick={() => {
              if (install.canInstall) {
                void install.promptInstall();
              } else {
                showToast('In Safari, tap Share then Add to Home Screen.', {
                  variant: 'info',
                  durationMs: 5000,
                });
              }
            }}
            className="flex w-full cursor-pointer items-center justify-between py-3.5 text-sm font-semibold text-[#1B4332] dark:text-[#4EA882]"
          >
            <span className="flex items-center gap-2.5">
              <Download className="h-4 w-4" />
              Save App on Phone
            </span>
            <span className="font-mono text-[11px] font-semibold uppercase">App</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSwitchTrip}
          className="flex w-full cursor-pointer items-center justify-between py-3.5 text-sm font-semibold text-[#A63232] dark:text-[#DF6B6B]"
        >
          <span className="flex items-center gap-2.5">
            <LogOut className="h-4 w-4" />
            Switch or Start Another Trip
          </span>
        </button>
      </div>
    </div>
  );
}
