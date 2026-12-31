import { useEffect, useRef, useState, type ClipboardEvent, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  Compass,
  Moon,
  Plus,
  Sun,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';
import { APP_CONFIG, CURRENCY_OPTIONS } from '../config/app';
import { DEMO_TRIP_CODE } from '../services/demoData';
import { isFirebaseConfigured } from '../services/firebase';
import { createTrip, findTripByCode, joinTrip } from '../services/tripService';
import type { JoinedTripRef, SyncStatus } from '../types';
import { validateUpiId } from '../utils/finance';
import { SyncStatusPill } from './SyncStatusPill';
import { useToast } from './ui/ToastProvider';
import { StackedTripDeck, TactileButton } from './ui3d';

function todayIso(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function FloatingPassShowcase() {
  return (
    <div
      aria-hidden="true"
      className="perspective-1200 relative mx-auto mb-5 flex h-44 w-full max-w-xs items-center justify-center overflow-visible"
    >
      {/* Compass dial ring */}
      <svg
        viewBox="0 0 240 240"
        className="animate-spin-compass pointer-events-none absolute h-44 w-44 text-[#1B1917]/12 dark:text-[#F3EDE2]/12"
      >
        <circle cx="120" cy="120" r="106" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
        <circle cx="120" cy="120" r="88" fill="none" stroke="currentColor" strokeWidth="0.8" />
        <path d="M120 6v14M120 220v14M6 120h14M220 120h14" stroke="currentColor" strokeWidth="1.5" />
      </svg>

      {/* Dashed route arc */}
      <svg
        viewBox="0 0 320 120"
        className="pointer-events-none absolute bottom-2 h-24 w-72 text-[#C84B31]/45 dark:text-[#E07A5F]/45"
      >
        <path
          d="M 18 92 Q 160 10 302 82"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <circle cx="18" cy="92" r="4" fill="currentColor" />
        <circle cx="302" cy="82" r="4" fill="currentColor" />
      </svg>

      {/* Back Terracotta Boarding Pass */}
      <div className="animate-float-pass-b preserve-3d absolute left-4 top-8 w-52 rounded-2xl border-[1.5px] border-[#1B1917] bg-[#C84B31] p-3 text-[#FFFDF8] shadow-ticket">
        <div className="flex items-center justify-between border-b border-dashed border-white/35 pb-1.5">
          <span className="font-mono text-[9px] font-semibold tracking-[0.14em] uppercase">
            Group Cash Box
          </span>
          <span className="font-mono text-[9px] font-semibold opacity-90">PASS 02</span>
        </div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="font-display text-sm font-bold">Goa Run</span>
          <span className="font-money text-sm font-semibold">₹15,000</span>
        </div>
      </div>

      {/* Front Passport Pine Ticket */}
      <div className="animate-float-pass-a preserve-3d relative z-10 w-60 rounded-2xl border-[1.5px] border-[#1B1917] bg-[#1B4332] p-3.5 text-[#FFFDF8] shadow-dock">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 font-mono text-[9px] font-semibold tracking-[0.14em] text-[#E5A93D] uppercase">
            <Compass className="h-3 w-3" />
            Trip Pass
          </span>
          <span className="rounded border border-white/25 bg-white/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-[0.12em]">
            {DEMO_TRIP_CODE}
          </span>
        </div>
        <div className="mt-2.5 flex items-end justify-between">
          <div>
            <p className="font-display text-lg font-extrabold leading-tight tracking-tight">
              Group Trips
            </p>
            <p className="font-mono text-[9px] tracking-[0.1em] text-white/75 uppercase">
              Split · Pay Back · Map
            </p>
          </div>
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5A93D]/60 bg-[#D99126]/20 font-mono text-[11px] font-semibold text-[#F4CE78]">
            INR
          </span>
        </div>
      </div>
    </div>
  );
}

function TripCodeOtpInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (next: string) => void;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  const setCharAt = (index: number, char: string) => {
    const clean = char.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const nextArr = [...chars];
    if (!clean) {
      nextArr[index] = '';
      onChange(nextArr.join('').slice(0, 6));
      return;
    }
    nextArr[index] = clean[0];
    const nextCode = nextArr.join('').slice(0, 6);
    onChange(nextCode);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !chars[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData
      .getData('text')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    const focusIdx = Math.min(5, pasted.length);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="6-character trip code">
      {chars.map((char, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          type="text"
          inputMode="text"
          maxLength={1}
          value={char}
          aria-label={`Code character ${index + 1}`}
          onChange={(e) => setCharAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste}
          className="font-money h-13 w-full rounded-xl border-[1.5px] border-[#1B1917] bg-[#EAE2D3]/60 text-center text-xl font-semibold text-[#1B1917] uppercase shadow-[inset_0_2px_0_rgba(27,25,23,0.12)] outline-none transition focus:border-[#C84B31] focus:bg-[#FFFDF8] dark:border-[#F3EDE2]/35 dark:bg-[#262F2B] dark:text-[#F3EDE2] dark:focus:border-[#E07A5F] dark:focus:bg-[#1D2421]"
        />
      ))}
    </div>
  );
}

export function OnboardingScreen({
  initialJoinCode,
  joinedTrips,
  onSelectTrip,
  onTripJoined,
  syncStatus,
  theme,
  onToggleTheme,
}: {
  initialJoinCode?: string | null;
  joinedTrips: JoinedTripRef[];
  onSelectTrip: (ref: JoinedTripRef) => void;
  onTripJoined: (ref: JoinedTripRef) => void;
  syncStatus: SyncStatus;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'menu' | 'create' | 'join'>(
    initialJoinCode ? 'join' : 'menu',
  );
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [tripName, setTripName] = useState('');
  const [budget, setBudget] = useState('25000');
  const [startDate, setStartDate] = useState(todayIso(0));
  const [endDate, setEndDate] = useState(todayIso(3));
  const [currency, setCurrency] = useState<string>(APP_CONFIG.defaultCurrency);
  const [creatorName, setCreatorName] = useState('');
  const [creatorUpi, setCreatorUpi] = useState('');
  const [creatorKitty, setCreatorKitty] = useState('');

  // Join form state
  const [joinCode, setJoinCode] = useState(
    (initialJoinCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6),
  );
  const [joinName, setJoinName] = useState('');
  const [joinUpi, setJoinUpi] = useState('');
  const [joinError, setJoinError] = useState('');

  useEffect(() => {
    if (initialJoinCode) {
      setJoinCode(initialJoinCode.toUpperCase().slice(0, 6));
      setMode('join');
    }
  }, [initialJoinCode]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!tripName.trim() || !creatorName.trim()) {
      showToast('Please enter a trip name and your display name.', { variant: 'error' });
      return;
    }
    if (creatorUpi.trim() && !validateUpiId(creatorUpi.trim())) {
      showToast('Enter a valid UPI ID (e.g., name@okaxis) or leave it blank.', {
        variant: 'error',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { trip, member } = await createTrip({
        name: tripName,
        budget: Number(budget) || 0,
        startDate,
        endDate,
        currency,
        creatorName,
        creatorUpiId: creatorUpi,
        creatorKitty: Number(creatorKitty) || 0,
      });

      const ref: JoinedTripRef = {
        tripId: trip.id,
        code: trip.code,
        name: trip.name,
        memberId: member.id,
        memberName: member.displayName,
        joinedAt: member.joinedAt,
      };
      showToast(`Created "${trip.name}" — code ${trip.code}`);
      onTripJoined(ref);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create trip.', {
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    setJoinError('');
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) {
      setJoinError('Enter the full 6-character trip code.');
      return;
    }
    if (!joinName.trim()) {
      setJoinError('Enter your display name.');
      return;
    }
    if (joinUpi.trim() && !validateUpiId(joinUpi.trim())) {
      setJoinError('Enter a valid UPI ID (like name@bank).');
      return;
    }

    setSubmitting(true);
    try {
      const trip = await findTripByCode(code);
      if (!trip) {
        setJoinError(
          isFirebaseConfigured
            ? `No trip found for code "${code}". Check the code and try again.`
            : `No local trip found for "${code}". Try demo code ${DEMO_TRIP_CODE}.`,
        );
        return;
      }

      const member = await joinTrip(trip.id, {
        displayName: joinName,
        upiId: joinUpi,
      });
      const ref: JoinedTripRef = {
        tripId: trip.id,
        code: trip.code,
        name: trip.name,
        memberId: member.id,
        memberName: member.displayName,
        joinedAt: member.joinedAt,
      };
      showToast(`Joined "${trip.name}" as ${member.displayName}`);
      onTripJoined(ref);
    } catch (err) {
      setJoinError(err instanceof Error ? err.message : 'Failed to join trip.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border-[1.5px] border-[#1B1917]/25 bg-[#FFFDF8] px-3.5 py-2.5 text-sm font-medium text-[#1B1917] outline-none transition focus:border-[#1B4332] dark:border-[#F3EDE2]/20 dark:bg-[#141916] dark:text-[#F3EDE2] dark:focus:border-[#4EA882]';

  return (
    <div className="paper-grain min-h-dvh bg-[#F4EFE4] dark:bg-[#141916]">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-6 sm:justify-center">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold leading-none text-[#1B1917] dark:text-[#F3EDE2]">
                {APP_CONFIG.name}
              </h1>
              <p className="mt-0.5 text-[11px] text-[#635B51] dark:text-[#A69E92]">
                Shared trip money made easy
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SyncStatusPill status={syncStatus} />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="btn-tactile flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-[#1B1917] border-b-[3px] bg-[#FFFDF8] text-[#1B1917] dark:border-[#F3EDE2]/30 dark:border-b-[#080B09] dark:bg-[#1D2421] dark:text-[#F3EDE2]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-[#E5A93D]" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Menu Screen */}
        {mode === 'menu' && (
          <div className="space-y-4">
            <FloatingPassShowcase />

            <div className="ticket-card rounded-3xl p-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1B4332]/30 bg-[#DCE8E1] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.1em] text-[#1B4332] uppercase dark:border-[#4EA882]/40 dark:bg-[#1E3329] dark:text-[#7BC4A3]">
                <Ticket className="h-3 w-3" />
                Zero-Signup Sync
              </span>
              <h2 className="mt-3 font-display text-[26px] font-extrabold leading-[1.12] text-[#1B1917] dark:text-[#F3EDE2]">
                Track every rupee together — zero confusion.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#635B51] dark:text-[#A69E92]">
                Start a trip in seconds, share the 6-letter code with family or friends, put money
                in the Group Cash Box, and see exactly who pays whom at the end.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <TactileButton
                  variant="terracotta"
                  size="lg"
                  fullWidth
                  onClick={() => setMode('create')}
                >
                  <Plus className="h-4 w-4" />
                  Create Trip
                </TactileButton>
                <TactileButton
                  variant="paper"
                  size="lg"
                  fullWidth
                  onClick={() => setMode('join')}
                >
                  <Users className="h-4 w-4" />
                  Join with Code
                </TactileButton>
              </div>
            </div>

            {/* 3D Stacked Wallet for existing trips */}
            <StackedTripDeck trips={joinedTrips} onSelectTrip={onSelectTrip} />

            {!isFirebaseConfigured && (
              <div className="rounded-2xl border-[1.5px] border-dashed border-[#A86D14]/60 bg-[#F7EACD]/70 px-4 py-3 text-xs leading-relaxed text-[#5E3C08] dark:border-[#E5A93D]/40 dark:bg-[#2B2212] dark:text-[#E8C984]">
                <span className="font-mono text-[10px] font-semibold tracking-[0.1em] uppercase">
                  Local Demo Mode
                </span>
                <p className="mt-1">
                  Running in practice mode — saved right on this phone. Try joining the sample trip{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setJoinCode(DEMO_TRIP_CODE);
                      setMode('join');
                    }}
                    className="cursor-pointer font-mono font-bold underline underline-offset-2"
                  >
                    {DEMO_TRIP_CODE}
                  </button>
                  .
                </p>
              </div>
            )}
          </div>
        )}

        {/* Create Trip Form */}
        {mode === 'create' && (
          <form onSubmit={handleCreate} className="ticket-card space-y-4 rounded-3xl p-5">
            <div className="flex items-center justify-between border-b border-dashed border-[var(--hairline)] pb-3">
              <div>
                <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#C84B31] uppercase dark:text-[#E07A5F]">
                  New Trip
                </p>
                <h2 className="font-display text-xl font-extrabold text-[#1B1917] dark:text-[#F3EDE2]">
                  Create a Trip
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[#EAE2D3]/60 px-2.5 py-1 text-xs font-semibold text-[#1B1917] dark:bg-[#262F2B] dark:text-[#F3EDE2]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Trip Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Goa Beach Weekend"
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                  Budget
                </label>
                <div className="relative">
                  <Wallet className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#635B51]" />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    placeholder="25000"
                    className={`${inputClass} font-money pl-9`}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className={inputClass}
                >
                  {CURRENCY_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.symbol}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 flex items-center gap-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                  <Calendar className="h-3 w-3" /> Start
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={`${inputClass} font-money text-xs`}
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                  <Calendar className="h-3 w-3" /> End
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={`${inputClass} font-money text-xs`}
                />
              </div>
            </div>

            <div className="border-t border-dashed border-[var(--hairline)] pt-3">
              <p className="mb-2.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Your Traveler Tag
              </p>
              <div className="space-y-2.5">
                <input
                  type="text"
                  required
                  placeholder="Your display name *"
                  value={creatorName}
                  onChange={(e) => setCreatorName(e.target.value)}
                  className={inputClass}
                />
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="UPI ID (optional)"
                    value={creatorUpi}
                    onChange={(e) => setCreatorUpi(e.target.value)}
                    className={`${inputClass} font-mono text-xs`}
                  />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Starting box money"
                    value={creatorKitty}
                    onChange={(e) => setCreatorKitty(e.target.value)}
                    className={`${inputClass} font-money text-xs`}
                  />
                </div>
              </div>
            </div>

            <TactileButton type="submit" variant="pine" size="lg" fullWidth disabled={submitting}>
              {submitting ? 'Issuing Pass...' : 'Create Trip & Generate Code'}
            </TactileButton>
          </form>
        )}

        {/* Join Trip Form */}
        {mode === 'join' && (
          <form onSubmit={handleJoin} className="ticket-card space-y-4 rounded-3xl p-5">
            <div className="flex items-center justify-between border-b border-dashed border-[var(--hairline)] pb-3">
              <div>
                <p className="font-mono text-[10px] font-semibold tracking-[0.14em] text-[#1B4332] uppercase dark:text-[#4EA882]">
                  Boarding Pass
                </p>
                <h2 className="font-display text-xl font-extrabold text-[#1B1917] dark:text-[#F3EDE2]">
                  Join a Trip
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMode('menu')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[#EAE2D3]/60 px-2.5 py-1 text-xs font-semibold text-[#1B1917] dark:bg-[#262F2B] dark:text-[#F3EDE2]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            </div>

            <div>
              <label className="mb-2 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                6-Character Trip Code *
              </label>
              <TripCodeOtpInput value={joinCode} onChange={setJoinCode} />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Your Display Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Meera"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                Your UPI ID (Optional)
              </label>
              <input
                type="text"
                placeholder="name@okhdfcbank"
                value={joinUpi}
                onChange={(e) => setJoinUpi(e.target.value)}
                className={`${inputClass} font-mono text-xs`}
              />
              <p className="mt-1 text-[11px] text-[#635B51] dark:text-[#A69E92]">
                So friends can scan your QR code to pay you back.
              </p>
            </div>

            {joinError && (
              <p className="rounded-xl border border-[#A63232]/40 bg-[#F5DEDE] px-3 py-2 text-xs font-medium text-[#872525] dark:bg-[#361D1D] dark:text-[#E18E8E]">
                {joinError}
              </p>
            )}

            <TactileButton
              type="submit"
              variant="terracotta"
              size="lg"
              fullWidth
              disabled={submitting}
            >
              {submitting ? 'Joining...' : 'Board Trip'}
            </TactileButton>
          </form>
        )}
      </div>
    </div>
  );
}
