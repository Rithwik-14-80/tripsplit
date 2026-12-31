import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Landmark, Scale, Undo2 } from 'lucide-react';
import { CURRENCY_OPTIONS } from '../../config/app';
import type { DebtTransfer, Member, Settlement, Trip, TripBalanceReport } from '../../types';
import { formatDateTime, formatMoney } from '../../utils/format';
import { Avatar } from '../ui/Avatar';
import {
  FlipSettlementPass,
  RollingCurrency,
  RubberStampBadge,
  TiltTicketCard,
} from '../ui3d';

export function BalancesTab({
  trip,
  members,
  settlements,
  report,
  cashHolderName,
  onMarkPaid,
  onUndoSettlement,
}: {
  trip: Trip;
  members: Member[];
  settlements: Settlement[];
  report: TripBalanceReport;
  cashHolderName: string;
  onMarkPaid: (transfer: DebtTransfer) => Promise<void>;
  onUndoSettlement: (settlementId: string) => Promise<void>;
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [recentlyStamped, setRecentlyStamped] = useState<string | null>(null);
  const [showHowCalc, setShowHowCalc] = useState(false);

  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const currencyCode = useMemo(
    () => CURRENCY_OPTIONS.find((c) => c.symbol === trip.currency)?.code || 'INR',
    [trip.currency],
  );

  const totalToSettle = useMemo(
    () => report.transfers.reduce((acc, t) => acc + t.amount, 0),
    [report.transfers],
  );

  const handleMarkPaid = async (t: DebtTransfer) => {
    const key = `${t.fromMemberId}-${t.toMemberId}-${t.amount}`;
    setBusyKey(key);
    try {
      await onMarkPaid(t);
      setRecentlyStamped(`${t.fromMemberId}-${t.toMemberId}`);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Balance Summary Card */}
      <TiltTicketCard className="overflow-hidden rounded-3xl border-[1.5px] border-[#1B1917] bg-[#FFFDF8] shadow-ticket dark:border-[#F3EDE2]/25 dark:bg-[#1D2421]">
        <div className="flex items-center justify-between border-b border-[var(--hairline)] bg-[#1B4332] px-5 py-2.5 text-[#FFFDF8]">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] uppercase">
            <Scale className="h-3.5 w-3.5 text-[#E5A93D]" />
            Pay Back Summary
          </span>
          <span className="font-mono text-[10px] font-semibold text-[#FFFDF8]/80 uppercase">
            {report.transfers.length === 0 ? 'All Even' : `${report.transfers.length} Left`}
          </span>
        </div>

        <div className="grid grid-cols-2 divide-x divide-dashed divide-[var(--hairline)] px-2 py-4">
          <div className="px-3">
            <p className="text-[11px] font-medium text-[#635B51] dark:text-[#A69E92]">
              Left to Pay Back
            </p>
            <p className="mt-0.5 text-xl font-extrabold text-[#1B1917] sm:text-2xl dark:text-[#F3EDE2]">
              <RollingCurrency value={totalToSettle} currency={trip.currency} exact />
            </p>
          </div>
          <div className="px-3">
            <p className="text-[11px] font-medium text-[#84530C] dark:text-[#E5B863]">
              Money Left in Box
            </p>
            <p
              className={`mt-0.5 text-xl font-extrabold sm:text-2xl ${
                report.pool.remainingPool < 0
                  ? 'text-[#A63232] dark:text-[#DF6B6B]'
                  : 'text-[#246A4F] dark:text-[#4EA882]'
              }`}
            >
              <RollingCurrency value={report.pool.remainingPool} currency={trip.currency} />
            </p>
          </div>
        </div>
      </TiltTicketCard>

      {/* Who Pays Whom */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2 px-1">
          <div>
            <h3 className="font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
              Who Pays Whom
            </h3>
            <p className="text-[11px] text-[#635B51] dark:text-[#A69E92]">
              Fewest payments to finish the trip
            </p>
          </div>
          {report.transfers.length > 0 && (
            <span className="shrink-0 font-mono text-[10px] font-semibold text-[#1B4332] uppercase dark:text-[#4EA882]">
              Flip for QR
            </span>
          )}
        </div>

        {report.transfers.length === 0 ? (
          <div className="ticket-card flex items-center justify-between gap-4 rounded-2xl px-5 py-5">
            <div>
              <p className="font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
                All Even ✓
              </p>
              <p className="mt-0.5 text-xs text-[#635B51] dark:text-[#A69E92]">
                Nobody needs to pay anything right now.
              </p>
            </div>
            <RubberStampBadge label="All Even" sublabel="Zero Due" tone="emerald" />
          </div>
        ) : (
          <div className="space-y-3">
            {report.transfers.map((t) => {
              const key = `${t.fromMemberId}-${t.toMemberId}-${t.amount}`;
              return (
                <FlipSettlementPass
                  key={key}
                  transfer={t}
                  fromMember={memberById.get(t.fromMemberId)}
                  toMember={memberById.get(t.toMemberId)}
                  currency={trip.currency}
                  currencyCode={currencyCode}
                  tripName={trip.name}
                  busy={busyKey === key}
                  onMarkPaid={handleMarkPaid}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* Group Cash Box Breakdown */}
      <section className="ticket-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] bg-[#F7EACD] px-4 py-2.5 text-[#5E3C08] dark:bg-[#382B14] dark:text-[#E5B863]">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
            <Landmark className="h-3.5 w-3.5" />
            Group Cash Box
          </span>
          <span className="text-[11px] font-medium">
            Cash held by <strong>{cashHolderName}</strong>
          </span>
        </div>
        <div className="grid grid-cols-3 divide-x divide-dashed divide-[var(--hairline)] p-3 text-center">
          <div>
            <p className="text-[10px] font-medium text-[#635B51] dark:text-[#A69E92]">
              Put in Box
            </p>
            <p className="font-money mt-0.5 text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
              {formatMoney(report.pool.totalContributed, trip.currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-[#635B51] dark:text-[#A69E92]">
              Spent from Box
            </p>
            <p className="font-money mt-0.5 text-sm font-semibold text-[#C84B31] dark:text-[#E07A5F]">
              {formatMoney(report.pool.totalSpentFromPool, trip.currency)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-[#635B51] dark:text-[#A69E92]">
              Left in Box
            </p>
            <p
              className={`font-money mt-0.5 text-sm font-semibold ${
                report.pool.remainingPool < 0
                  ? 'text-[#A63232] dark:text-[#DF6B6B]'
                  : 'text-[#246A4F] dark:text-[#4EA882]'
              }`}
            >
              {formatMoney(report.pool.remainingPool, trip.currency)}
            </p>
          </div>
        </div>
      </section>

      {/* Every Person's Mini Slip */}
      <section className="space-y-2.5">
        <div className="px-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
              Everyone&apos;s Summary
            </h3>
            <button
              type="button"
              onClick={() => setShowHowCalc((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#1B4332] dark:text-[#4EA882]"
            >
              How was this calculated?
              {showHowCalc ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          {showHowCalc && (
            <p className="mt-1.5 rounded-xl border border-dashed border-[var(--hairline)] bg-[#EAE2D3]/60 px-3 py-2 text-xs leading-relaxed text-[#635B51] dark:bg-[#1D2421] dark:text-[#A69E92]">
              We compare what you put in vs. what you used (and deduct leftover cash you are
              holding).
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          {report.memberBalances.map((mb) => {
            const totalPutIn = mb.kittyContributed + mb.totalPaidOutOfPocket;
            const isPositive = mb.netBalance > 0;
            const isNegative = mb.netBalance < 0;

            return (
              <div key={mb.memberId} className="ticket-card overflow-hidden rounded-2xl">
                {/* Person header */}
                <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--hairline)] bg-[#EAE2D3]/45 px-4 py-2.5 dark:bg-[#262F2B]/55">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={mb.displayName} color={mb.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-[#1B1917] dark:text-[#F3EDE2]">
                        {mb.displayName}
                      </p>
                      {mb.isCashBoxHolder && (
                        <p className="text-[10px] font-semibold text-[#84530C] dark:text-[#E5B863]">
                          Holding the Cash
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4 Clear Mini-Slip Rows */}
                <div className="space-y-2 px-4 py-3 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-[#635B51] dark:text-[#A69E92]">
                        Money put in
                      </span>
                      {mb.kittyContributed > 0 && mb.totalPaidOutOfPocket > 0 && (
                        <span className="font-money ml-1.5 text-[10px] text-[#635B51]/80 dark:text-[#A69E92]/80">
                          ({formatMoney(mb.kittyContributed, trip.currency)} box +{' '}
                          {formatMoney(mb.totalPaidOutOfPocket, trip.currency)} own)
                        </span>
                      )}
                    </div>
                    <span className="font-money shrink-0 font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
                      {formatMoney(totalPutIn, trip.currency)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-[#635B51] dark:text-[#A69E92]">
                      Their share used
                    </span>
                    <span className="font-money shrink-0 font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
                      {formatMoney(mb.totalShare, trip.currency)}
                    </span>
                  </div>

                  {mb.isCashBoxHolder && (
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-[#84530C] dark:text-[#E5B863]">
                        Cash box holding
                      </span>
                      <span className="font-money shrink-0 font-semibold text-[#84530C] dark:text-[#E5B863]">
                        {formatMoney(mb.cashBoxHolding, trip.currency)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 border-t border-dashed border-[var(--hairline)] pt-2.5">
                    <span className="text-xs font-bold text-[#1B1917] dark:text-[#F3EDE2]">
                      Result
                    </span>
                    {isPositive ? (
                      <span className="font-money inline-flex items-center rounded-full border border-[#246A4F]/40 bg-[#DCE8E1] px-3 py-1 text-xs font-semibold text-[#1B4332] dark:border-[#4EA882]/50 dark:bg-[#1E3329] dark:text-[#7BC4A3]">
                        Gets back {formatMoney(mb.netBalance, trip.currency, { exact: true })}
                      </span>
                    ) : isNegative ? (
                      <span className="font-money inline-flex items-center rounded-full border border-[#A63232]/40 bg-[#F5DEDE] px-3 py-1 text-xs font-semibold text-[#872525] dark:border-[#DF6B6B]/50 dark:bg-[#361D1D] dark:text-[#E18E8E]">
                        Needs to pay {formatMoney(Math.abs(mb.netBalance), trip.currency, { exact: true })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-[var(--hairline)] bg-[#EAE2D3] px-3 py-1 text-xs font-semibold text-[#1B4332] dark:bg-[#262F2B] dark:text-[#7BC4A3]">
                        All even ✓
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Past Payments History */}
      {settlements.length > 0 && (
        <section className="space-y-2">
          <h3 className="px-1 font-mono text-[11px] font-semibold tracking-[0.12em] text-[#635B51] uppercase dark:text-[#A69E92]">
            Payments Done ({settlements.length})
          </h3>
          <div className="ticket-card divide-y divide-dashed divide-[var(--hairline)] overflow-hidden rounded-2xl">
            {settlements.map((s) => {
              const from = memberById.get(s.fromMemberId)?.displayName || 'Friend';
              const to = memberById.get(s.toMemberId)?.displayName || 'Friend';
              const shouldSlam = recentlyStamped === `${s.fromMemberId}-${s.toMemberId}`;
              return (
                <div key={s.id} className="flex items-center justify-between gap-2 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
                      {from} paid {to}{' '}
                      <span className="font-money font-semibold text-[#246A4F] dark:text-[#4EA882]">
                        {formatMoney(s.amount, trip.currency, { exact: true })}
                      </span>
                    </p>
                    <p className="font-mono truncate text-[10px] text-[#635B51] dark:text-[#A69E92]">
                      {formatDateTime(s.settledAt)}
                      {s.note ? ` · ${s.note}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <RubberStampBadge label="Paid" tone="emerald" size="sm" animate={shouldSlam} />
                    <button
                      type="button"
                      onClick={() => void onUndoSettlement(s.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--hairline)] bg-[#EAE2D3]/60 px-2 py-1 font-mono text-[10px] font-semibold text-[#635B51] uppercase transition hover:bg-[#F5DEDE] hover:text-[#A63232] dark:bg-[#262F2B] dark:text-[#A69E92]"
                    >
                      <Undo2 className="h-3 w-3" />
                      Undo
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
