import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Compass,
  Landmark,
  MapPin,
  Moon,
  PieChart,
  Plus,
  Receipt,
  Scale,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AddMoneyDrawer } from './components/AddMoneyDrawer';
import { ExpenseDrawer, type ExpenseDrawerPayload } from './components/ExpenseDrawer';
import { InstallBanner, usePwaInstall } from './components/InstallBanner';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PrintSummaryView } from './components/PrintSummaryView';
import { SyncStatusPill } from './components/SyncStatusPill';
import { BalancesTab } from './components/tabs/BalancesTab';
import { BudgetTab } from './components/tabs/BudgetTab';
import { ExpensesTab } from './components/tabs/ExpensesTab';
import { MapTab } from './components/tabs/MapTab';
import { TripTab } from './components/tabs/TripTab';
import { ToastProvider, useToast } from './components/ui/ToastProvider';
import { MotionSettingsProvider, TactileButton, useMotionSettings } from './components/ui3d';
import { APP_CONFIG } from './config/app';
import { ensureAnonymousAuth, isFirebaseConfigured } from './services/firebase';
import {
  addExpense,
  addKittyContribution,
  addKittyContributionsForEveryone,
  addMember,
  deleteExpense,
  deleteKittyContribution,
  deleteSettlement,
  getCurrentUserUid,
  recordSettlement,
  removeMember,
  subscribeTripData,
  updateExpense,
  updateMeetingPin,
  updateMember,
  updateTrip,
  upsertCheckIn,
  type TripDataSnapshot,
} from './services/tripService';
import {
  POOL_PAYER_ID,
  type AppTab,
  type DebtTransfer,
  type Expense,
  type JoinedTripRef,
  type SyncStatus,
} from './types';
import { calculateTripBalances, resolveKittyHolderId } from './utils/finance';
import { formatDateRange } from './utils/format';
import {
  getActiveTripId,
  getJoinedTrips,
  getStoredTheme,
  saveStoredTheme,
  setActiveTripId,
  upsertJoinedTrip,
} from './utils/storage';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Receipt }> = [
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'balances', label: 'Pay Back', icon: Scale },
  { id: 'map', label: 'Map', icon: MapPin },
  { id: 'budget', label: 'Budget', icon: PieChart },
  { id: 'trip', label: 'Group', icon: Users },
];

function TripSplitShell() {
  const { showToast } = useToast();
  const { reducedMotion } = useMotionSettings();
  const install = usePwaInstall();

  const [theme, setTheme] = useState<'light' | 'dark'>(getStoredTheme);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [userUid, setUserUid] = useState<string>('');

  const [joinedTrips, setJoinedTrips] = useState<JoinedTripRef[]>(() => getJoinedTrips());
  const [activeTripId, setActiveTripIdState] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('code')) return null;
    const saved = getActiveTripId();
    const list = getJoinedTrips();
    if (saved && list.some((t) => t.tripId === saved)) return saved;
    return list[0]?.tripId ?? null;
  });

  const [initialJoinCode] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (!code) return null;
    const cleaned = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    return cleaned || null;
  });

  const [activeTab, setActiveTab] = useState<AppTab>('expenses');
  const [snapshot, setSnapshot] = useState<TripDataSnapshot | null>(null);
  const [loadingTrip, setLoadingTrip] = useState<boolean>(false);

  const [expenseDrawerOpen, setExpenseDrawerOpen] = useState(false);
  const [addMoneyOpen, setAddMoneyOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (theme === 'dark') {
      root.classList.add('dark');
      meta?.setAttribute('content', '#141916');
    } else {
      root.classList.remove('dark');
      meta?.setAttribute('content', '#F4EFE4');
    }
    saveStoredTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (isFirebaseConfigured) {
          await ensureAnonymousAuth();
        }
        const uid = await getCurrentUserUid();
        if (active) setUserUid(uid);
      } catch (err) {
        console.error('[TripSplit] sign-in error:', err);
        if (active) {
          showToast('Could not connect right now. Try refreshing the page.', {
            variant: 'error',
          });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [showToast]);

  useEffect(() => {
    if (!activeTripId) {
      setSnapshot(null);
      setLoadingTrip(false);
      return;
    }

    setLoadingTrip(true);
    const unsub = subscribeTripData(
      activeTripId,
      (data) => {
        setSnapshot(data);
        setLoadingTrip(false);
      },
      (err) => {
        console.error('[TripSplit] trip subscription error:', err);
        setLoadingTrip(false);
        showToast('Could not load latest updates. Changes are saved on your phone.', {
          variant: 'error',
        });
      },
    );

    return unsub;
  }, [activeTripId, showToast]);

  const activeTripRef = useMemo(
    () => joinedTrips.find((t) => t.tripId === activeTripId) ?? null,
    [joinedTrips, activeTripId],
  );

  const currentMember = useMemo(() => {
    if (!snapshot) return null;
    if (activeTripRef) {
      const match = snapshot.members.find((m) => m.id === activeTripRef.memberId);
      if (match) return match;
    }
    if (userUid) {
      const byUid = snapshot.members.find((m) => m.authUid === userUid);
      if (byUid) return byUid;
    }
    return snapshot.members[0] ?? null;
  }, [snapshot, activeTripRef, userUid]);

  const cashHolderMemberId = useMemo(() => {
    if (!snapshot?.trip) return null;
    return resolveKittyHolderId(
      snapshot.members,
      snapshot.trip.kittyHolderMemberId,
      snapshot.trip.createdBy,
    );
  }, [snapshot]);

  const cashHolderMember = useMemo(() => {
    if (!snapshot || !cashHolderMemberId) return null;
    return snapshot.members.find((m) => m.id === cashHolderMemberId) ?? null;
  }, [snapshot, cashHolderMemberId]);

  const report = useMemo(() => {
    if (!snapshot) {
      return {
        memberBalances: [],
        transfers: [],
        pool: { totalContributed: 0, totalSpentFromPool: 0, remainingPool: 0 },
        kittyHolderMemberId: null,
        totalTripSpend: 0,
        totalOutOfPocketSpend: 0,
      };
    }
    return calculateTripBalances(
      snapshot.members,
      snapshot.expenses,
      snapshot.settlements,
      cashHolderMemberId,
    );
  }, [snapshot, cashHolderMemberId]);

  const syncStatus: SyncStatus = useMemo(() => {
    if (!isFirebaseConfigured) return 'demo';
    if (!isOnline) return 'offline';
    if (snapshot?.hasPendingWrites || (loadingTrip && activeTripId)) return 'syncing';
    return 'online';
  }, [isOnline, snapshot?.hasPendingWrites, loadingTrip, activeTripId]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const handleSelectTrip = (ref: JoinedTripRef) => {
    setActiveTripId(ref.tripId);
    setActiveTripIdState(ref.tripId);
    setActiveTab('expenses');
    if (window.location.search.includes('code=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleTripJoined = (ref: JoinedTripRef) => {
    const next = upsertJoinedTrip(ref);
    setJoinedTrips(next);
    handleSelectTrip(ref);
  };

  const handleSwitchTrip = () => {
    setActiveTripId(null);
    setActiveTripIdState(null);
  };

  const handleSaveExpense = async (payload: ExpenseDrawerPayload, editingId: string | null) => {
    if (!activeTripId) return;
    if (editingId) {
      await updateExpense(activeTripId, editingId, payload);
      showToast('Bill updated');
    } else {
      await addExpense(activeTripId, payload);
      showToast(`Saved "${payload.title}"`);
    }
  };

  const handleDeleteExpense = async (expense: Expense) => {
    if (!activeTripId) return;
    await deleteExpense(activeTripId, expense.id);
    showToast(`Deleted "${expense.title}"`, {
      variant: 'info',
      action: {
        label: 'Undo',
        onClick: async () => {
          await addExpense(activeTripId, {
            title: expense.title,
            amount: expense.amount,
            category: expense.category,
            paidByMemberId: expense.paidByMemberId,
            splitType: expense.splitType,
            splits: expense.splits,
            notes: expense.notes,
            spentAt: expense.spentAt,
          });
          showToast(`Brought back "${expense.title}"`);
        },
      },
    });
  };

  const handleMarkPaid = async (transfer: DebtTransfer) => {
    if (!activeTripId || !snapshot) return;
    const fromName =
      snapshot.members.find((m) => m.id === transfer.fromMemberId)?.displayName || 'Friend';
    const toName =
      snapshot.members.find((m) => m.id === transfer.toMemberId)?.displayName || 'Friend';

    const created = await recordSettlement(activeTripId, {
      fromMemberId: transfer.fromMemberId,
      toMemberId: transfer.toMemberId,
      amount: transfer.amount,
      note: 'Paid back',
    });

    showToast(`Marked paid: ${fromName} → ${toName}`, {
      action: {
        label: 'Undo',
        onClick: async () => {
          await deleteSettlement(activeTripId, created.id);
          showToast('Payment undone', { variant: 'info' });
        },
      },
    });
  };

  const handleUndoSettlement = async (settlementId: string) => {
    if (!activeTripId) return;
    await deleteSettlement(activeTripId, settlementId);
    showToast('Payment removed', { variant: 'info' });
  };

  const handleSelectCurrentMember = (memberId: string) => {
    if (!activeTripRef || !snapshot) return;
    const target = snapshot.members.find((m) => m.id === memberId);
    if (!target) return;
    const updated = upsertJoinedTrip({
      ...activeTripRef,
      memberId: target.id,
      memberName: target.displayName,
    });
    setJoinedTrips(updated);
    showToast(`Now using app as ${target.displayName}`, { variant: 'info' });
  };

  const openAddExpense = () => {
    setQuickMenuOpen(false);
    setEditingExpense(null);
    setExpenseDrawerOpen(true);
  };

  const openAddMoney = () => {
    setQuickMenuOpen(false);
    setAddMoneyOpen(true);
  };

  if (!activeTripId) {
    return (
      <OnboardingScreen
        initialJoinCode={initialJoinCode}
        joinedTrips={joinedTrips}
        onSelectTrip={handleSelectTrip}
        onTripJoined={handleTripJoined}
        syncStatus={syncStatus}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  const trip = snapshot?.trip ?? null;
  const cashHolderName = cashHolderMember?.displayName || 'Group';
  const anyDrawerOpen = expenseDrawerOpen || addMoneyOpen;
  const shouldPushBack = anyDrawerOpen && !reducedMotion;

  return (
    <div className="paper-grain min-h-dvh bg-[#F4EFE4] text-[#1B1917] dark:bg-[#141916] dark:text-[#F3EDE2]">
      {trip && snapshot && (
        <PrintSummaryView
          trip={trip}
          members={snapshot.members}
          expenses={snapshot.expenses}
          settlements={snapshot.settlements}
          report={report}
        />
      )}

      {/* 3D Push-Back Wrapper — flat when Map tab is active so Leaflet coordinates stay exact */}
      <div className={activeTab === 'map' ? 'no-print' : 'no-print perspective-1200'}>
        <motion.div
          animate={
            shouldPushBack && activeTab !== 'map'
              ? { scale: 0.94, rotateX: 3.5, y: 10, opacity: 0.72 }
              : { scale: 1, rotateX: 0, y: 0, opacity: 1 }
          }
          transition={{ type: 'spring', stiffness: 280, damping: 28 }}
          style={
            activeTab === 'map'
              ? undefined
              : { transformOrigin: 'center top', willChange: shouldPushBack ? 'transform' : 'auto' }
          }
          className="flex min-h-dvh"
        >
          {/* Desktop Sidebar */}
          <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r-[1.5px] border-[var(--hairline)] bg-[#FFFDF8] px-4 py-5 md:flex dark:bg-[#1D2421]">
            <div className="mb-6 flex items-center gap-2.5 px-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[1.5px] border-[#1B1917] bg-[#1B4332] text-[#FFFDF8] shadow-[0_2px_0_#1B1917]">
                <Compass className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-extrabold leading-none">
                  {APP_CONFIG.name}
                </p>
                <p className="mt-0.5 truncate font-mono text-[10px] tracking-[0.1em] text-[#635B51] uppercase dark:text-[#A69E92]">
                  {trip ? `CODE ${trip.code}` : 'Loading'}
                </p>
              </div>
            </div>

            <div className="mb-5 space-y-2">
              <TactileButton
                variant="terracotta"
                size="md"
                fullWidth
                disabled={!trip}
                onClick={openAddExpense}
              >
                <Plus className="h-4 w-4" />
                Add Expense
              </TactileButton>
              <TactileButton
                variant="brass"
                size="sm"
                fullWidth
                disabled={!trip}
                onClick={openAddMoney}
              >
                <Landmark className="h-3.5 w-3.5" />
                Add Money to Box
              </TactileButton>
            </div>

            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`relative flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                      active
                        ? 'text-[#FFFDF8]'
                        : 'text-[#635B51] hover:bg-[#EAE2D3] hover:text-[#1B1917] dark:text-[#A69E92] dark:hover:bg-[#262F2B] dark:hover:text-[#F3EDE2]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 -z-0 rounded-xl border-[1.5px] border-[#1B1917] bg-[#1B4332] shadow-[0_2px_0_#1B1917] dark:border-[#4EA882]/50 dark:bg-[#2D6A4F]"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-4 flex items-center justify-between border-t border-dashed border-[var(--hairline)] pt-4">
              <SyncStatusPill status={syncStatus} />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-[var(--hairline)] text-[#635B51] transition hover:bg-[#EAE2D3] dark:text-[#A69E92] dark:hover:bg-[#262F2B]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4 text-[#E5A93D]" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>
            </div>
          </aside>

          {/* Main Column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="pt-safe sticky top-0 z-30 border-b-[1.5px] border-[var(--hairline)] bg-[#F4EFE4]/95 dark:bg-[#141916]/95">
              <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <h1 className="truncate font-display text-lg font-extrabold tracking-tight sm:text-xl">
                    {trip ? trip.name : APP_CONFIG.name}
                  </h1>
                  <p className="truncate font-mono text-[10px] tracking-[0.06em] text-[#635B51] uppercase dark:text-[#A69E92]">
                    {trip
                      ? `${formatDateRange(trip.startDate, trip.endDate)} · ${snapshot?.members.length ?? 0} people`
                      : 'Loading...'}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <SyncStatusPill status={syncStatus} />
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="Toggle theme"
                    className="btn-tactile flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-[#1B1917] border-b-[3px] bg-[#FFFDF8] text-[#1B1917] md:hidden dark:border-[#F3EDE2]/30 dark:border-b-[#080B09] dark:bg-[#1D2421] dark:text-[#F3EDE2]"
                  >
                    {theme === 'dark' ? (
                      <Sun className="h-4 w-4 text-[#E5A93D]" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </header>

            <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-32 md:pb-10">
              <InstallBanner install={install} />

              {loadingTrip && !trip ? (
                <div className="space-y-3" aria-label="Loading trip">
                  <div className="h-36 animate-pulse rounded-3xl border border-[var(--hairline)] bg-[#EAE2D3] dark:bg-[#1D2421]" />
                  <div className="h-11 animate-pulse rounded-2xl bg-[#EAE2D3] dark:bg-[#1D2421]" />
                  <div className="h-48 animate-pulse rounded-3xl bg-[#EAE2D3] dark:bg-[#1D2421]" />
                </div>
              ) : !trip || !snapshot ? (
                <div className="ticket-card rounded-3xl p-8 text-center">
                  <h2 className="font-display text-lg font-bold">Trip not found</h2>
                  <p className="mt-1 text-xs text-[#635B51] dark:text-[#A69E92]">
                    This trip may have been deleted or belongs to another phone.
                  </p>
                  <TactileButton variant="pine" size="sm" onClick={handleSwitchTrip} className="mt-4">
                    Back to Home
                  </TactileButton>
                </div>
              ) : activeTab === 'map' ? (
                <MapTab
                  trip={trip}
                  members={snapshot.members}
                  currentMember={currentMember}
                  currentUserUid={userUid || 'local-user'}
                  checkins={snapshot.checkins}
                  isOnline={isOnline}
                  onSaveCheckIn={(ci) => upsertCheckIn(trip.id, ci)}
                  onSaveMeetingPin={(pin) => updateMeetingPin(trip.id, pin)}
                />
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, rotateY: -2 }}
                    animate={{ opacity: 1, y: 0, rotateY: 0 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, rotateY: 2 }}
                    transition={{
                      duration: reducedMotion ? 0.1 : 0.22,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    {activeTab === 'expenses' && (
                      <ExpensesTab
                        expenses={snapshot.expenses}
                        members={snapshot.members}
                        currency={trip.currency}
                        totalSpend={report.totalTripSpend}
                        poolContributed={report.pool.totalContributed}
                        poolSpent={report.pool.totalSpentFromPool}
                        poolRemaining={report.pool.remainingPool}
                        cashHolderName={cashHolderName}
                        onEditExpense={(exp) => {
                          setEditingExpense(exp);
                          setExpenseDrawerOpen(true);
                        }}
                        onDeleteExpense={(exp) => void handleDeleteExpense(exp)}
                        onOpenAdd={openAddExpense}
                        onOpenAddMoney={openAddMoney}
                      />
                    )}

                    {activeTab === 'balances' && (
                      <BalancesTab
                        trip={trip}
                        members={snapshot.members}
                        settlements={snapshot.settlements}
                        report={report}
                        cashHolderName={cashHolderName}
                        onMarkPaid={handleMarkPaid}
                        onUndoSettlement={handleUndoSettlement}
                      />
                    )}

                    {activeTab === 'budget' && (
                      <BudgetTab trip={trip} expenses={snapshot.expenses} report={report} />
                    )}

                    {activeTab === 'trip' && (
                      <TripTab
                        trip={trip}
                        members={snapshot.members}
                        currentMember={currentMember}
                        cashHolderMemberId={cashHolderMemberId}
                        expenses={snapshot.expenses}
                        settlements={snapshot.settlements}
                        report={report}
                        theme={theme}
                        onToggleTheme={toggleTheme}
                        install={install}
                        onUpdateTrip={(patch) => updateTrip(trip.id, patch)}
                        onAddMember={async (input) => {
                          await addMember(trip.id, input);
                        }}
                        onUpdateMember={(memberId, patch) => updateMember(trip.id, memberId, patch)}
                        onRemoveMember={(memberId) => removeMember(trip.id, memberId)}
                        onSelectCurrentMember={handleSelectCurrentMember}
                        onOpenAddMoney={openAddMoney}
                        onSwitchTrip={handleSwitchTrip}
                      />
                    )}
                  </motion.div>
                </AnimatePresence>
              )}
            </main>
          </div>
        </motion.div>
      </div>

      {/* Floating + Quick Action Menu (Add Expense vs Add Money to Box) */}
      <AnimatePresence>
        {quickMenuOpen && trip && (
          <div
            className="no-print fixed inset-0 z-[45] md:hidden"
            onClick={() => setQuickMenuOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#1B1917]/40"
            />
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="absolute inset-x-0 bottom-24 mx-auto flex w-[calc(100%-2rem)] max-w-xs flex-col gap-2 rounded-3xl border-[1.5px] border-[#1B1917] bg-[#FFFDF8] p-3 shadow-dock dark:border-[#F3EDE2]/30 dark:bg-[#1D2421]"
            >
              <TactileButton variant="terracotta" size="md" fullWidth onClick={openAddExpense}>
                <Receipt className="h-4 w-4" />
                Add Expense
              </TactileButton>
              <TactileButton variant="brass" size="md" fullWidth onClick={openAddMoney}>
                <Landmark className="h-4 w-4" />
                Add Money to Box
              </TactileButton>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile Floating Bottom Dock */}
      {trip && (
        <nav
          aria-label="Primary navigation"
          className="no-print fixed inset-x-0 bottom-0 z-50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        >
          <div className="mx-auto flex max-w-md items-center justify-between gap-0.5 rounded-[24px] border-[1.5px] border-[#1B1917] bg-[#FFFDF8] px-1.5 py-1.5 shadow-dock dark:border-[#F3EDE2]/30 dark:bg-[#1D2421]">
            {NAV_ITEMS.slice(0, 2).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setQuickMenuOpen(false);
                    setActiveTab(id);
                  }}
                  className={`relative flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 transition ${
                    active ? 'text-[#FFFDF8]' : 'text-[#635B51] dark:text-[#A69E92]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-dock-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-2xl bg-[#1B4332] dark:bg-[#2D6A4F]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10 whitespace-nowrap text-[9.5px] font-semibold">
                    {label}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setQuickMenuOpen((v) => !v)}
              aria-label={quickMenuOpen ? 'Close quick menu' : 'Add expense or money'}
              aria-expanded={quickMenuOpen}
              className="btn-tactile mx-0.5 -mt-6 flex h-13 w-13 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#1B1917] border-b-[5px] border-b-[#7A2918] bg-[#C84B31] text-[#FFFDF8] shadow-[0_8px_18px_-4px_rgba(27,25,23,0.45)] dark:border-[#080B09] dark:border-b-[#8F3F2A] dark:bg-[#E07A5F] dark:text-[#141916]"
            >
              {quickMenuOpen ? (
                <X className="h-6 w-6 stroke-[2.5]" />
              ) : (
                <Plus className="h-6 w-6 stroke-[2.5]" />
              )}
            </button>

            {NAV_ITEMS.slice(2).map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setQuickMenuOpen(false);
                    setActiveTab(id);
                  }}
                  className={`relative flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 transition ${
                    active ? 'text-[#FFFDF8]' : 'text-[#635B51] dark:text-[#A69E92]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-dock-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-2xl bg-[#1B4332] dark:bg-[#2D6A4F]"
                    />
                  )}
                  <Icon className="relative z-10 h-4 w-4 shrink-0" />
                  <span className="relative z-10 whitespace-nowrap text-[9.5px] font-semibold">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Add / Edit Expense Drawer */}
      {trip && snapshot && (
        <ExpenseDrawer
          open={expenseDrawerOpen}
          onClose={() => {
            setExpenseDrawerOpen(false);
            setEditingExpense(null);
          }}
          members={snapshot.members}
          currency={trip.currency}
          defaultPayerId={
            report.pool.remainingPool > 0
              ? POOL_PAYER_ID
              : currentMember?.id || snapshot.members[0]?.id || POOL_PAYER_ID
          }
          cashBoxRemaining={report.pool.remainingPool}
          editingExpense={editingExpense}
          onSave={handleSaveExpense}
          onDelete={
            editingExpense ? () => handleDeleteExpense(editingExpense) : undefined
          }
          onOpenAddMoney={openAddMoney}
        />
      )}

      {/* Add Money to Group Cash Box Drawer */}
      {trip && snapshot && (
        <AddMoneyDrawer
          open={addMoneyOpen}
          onClose={() => setAddMoneyOpen(false)}
          members={snapshot.members}
          currency={trip.currency}
          defaultMemberId={currentMember?.id || snapshot.members[0]?.id || ''}
          cashHolderMember={cashHolderMember}
          contributions={snapshot.kittyContributions}
          onAddOne={async (input) => {
            await addKittyContribution(trip.id, input);
          }}
          onAddEveryone={async (input) => {
            await addKittyContributionsForEveryone(trip.id, input);
          }}
          onDeleteContribution={async (entry) => {
            await deleteKittyContribution(trip.id, entry);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <MotionSettingsProvider>
      <ToastProvider>
        <TripSplitShell />
      </ToastProvider>
    </MotionSettingsProvider>
  );
}
