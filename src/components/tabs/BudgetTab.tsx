import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, PieChart as PieIcon, TrendingUp } from 'lucide-react';
import type { Expense, ExpenseCategory, Trip, TripBalanceReport } from '../../types';
import { roundCurrency } from '../../utils/finance';
import { CATEGORY_META, formatMoney, formatShortDate, getTripDayMetrics } from '../../utils/format';
import { RollingCurrency, TiltTicketCard } from '../ui3d';

const PAPER_TOOLTIP_STYLE = {
  backgroundColor: '#FFFDF8',
  border: '1.5px solid #1B1917',
  borderRadius: '12px',
  boxShadow: '0 3px 0 #1B1917',
  color: '#1B1917',
  fontFamily: '"IBM Plex Mono", monospace',
  fontSize: '12px',
};

export function BudgetTab({
  trip,
  expenses,
  report,
}: {
  trip: Trip;
  expenses: Expense[];
  report: TripBalanceReport;
}) {
  const [barMode, setBarMode] = useState<'day' | 'member'>('day');

  const metrics = useMemo(
    () => getTripDayMetrics(trip, report.totalTripSpend),
    [trip, report.totalTripSpend],
  );

  const categoryData = useMemo(() => {
    const sums = new Map<ExpenseCategory, number>();
    for (const exp of expenses) {
      sums.set(exp.category, roundCurrency((sums.get(exp.category) || 0) + exp.amount));
    }
    return Array.from(sums.entries())
      .map(([cat, value]) => ({
        category: cat,
        name: CATEGORY_META[cat]?.label.split(' ')[0] || cat,
        value,
        color: CATEGORY_META[cat]?.color || '#635B51',
      }))
      .sort((a, b) => b.value - a.value);
  }, [expenses]);

  const perDayData = useMemo(() => {
    const map = new Map<string, { label: string; sortKey: number; amount: number }>();
    for (const exp of expenses) {
      const d = new Date(exp.spentAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const existing = map.get(key);
      if (existing) {
        existing.amount = roundCurrency(existing.amount + exp.amount);
      } else {
        map.set(key, {
          label: formatShortDate(exp.spentAt),
          sortKey: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
          amount: roundCurrency(exp.amount),
        });
      }
    }
    return Array.from(map.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map(({ label, amount }) => ({ name: label, amount }));
  }, [expenses]);

  const perMemberData = useMemo(
    () =>
      report.memberBalances.map((mb) => ({
        name: mb.displayName.split(' ')[0],
        amount: mb.totalShare,
        color: mb.avatarColor,
      })),
    [report.memberBalances],
  );

  const meterPercent = Math.min(100, Math.max(0, metrics.percentUsed));
  const overBudget = trip.budget > 0 && metrics.percentUsed >= 100;
  const nearBudget = trip.budget > 0 && metrics.percentUsed >= 80 && metrics.percentUsed < 100;

  return (
    <div className="space-y-4">
      {/* Warning Banners */}
      {overBudget && (
        <div className="flex items-start gap-2.5 rounded-2xl border-[1.5px] border-[#A63232] bg-[#F5DEDE] px-4 py-3 text-[#6E1C1C] shadow-ticket-soft dark:bg-[#361D1D] dark:text-[#F2B5B5]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A63232] dark:text-[#DF6B6B]" />
          <div className="text-xs leading-snug">
            <p className="font-mono font-semibold uppercase tracking-[0.06em]">
              Budget Exceeded ({metrics.percentUsed.toFixed(0)}%)
            </p>
            <p className="mt-0.5">
              Over your target by{' '}
              <strong className="font-money">
                {formatMoney(Math.abs(metrics.remaining), trip.currency)}
              </strong>
              .
            </p>
          </div>
        </div>
      )}
      {nearBudget && (
        <div className="flex items-start gap-2.5 rounded-2xl border-[1.5px] border-[#A86D14] bg-[#F7EACD] px-4 py-3 text-[#5E3C08] shadow-ticket-soft dark:border-[#E5A93D]/60 dark:bg-[#382B14] dark:text-[#F2D591]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#A86D14] dark:text-[#E5A93D]" />
          <div className="text-xs leading-snug">
            <p className="font-mono font-semibold uppercase tracking-[0.06em]">
              Getting Close to Budget ({metrics.percentUsed.toFixed(0)}%)
            </p>
            <p className="mt-0.5">
              Only{' '}
              <strong className="font-money">
                {formatMoney(metrics.remaining, trip.currency)}
              </strong>{' '}
              remaining in your trip budget.
            </p>
          </div>
        </div>
      )}

      {/* Hero Boarding-Gate Progress Meter */}
      <TiltTicketCard className="ticket-card rounded-3xl p-5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] font-semibold tracking-[0.12em] text-[#635B51] uppercase dark:text-[#A69E92]">
              Trip Budget
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#1B1917] dark:text-[#F3EDE2]">
              <RollingCurrency value={report.totalTripSpend} currency={trip.currency} />
            </p>
            <p className="font-money text-xs text-[#635B51] dark:text-[#A69E92]">
              of {trip.budget > 0 ? formatMoney(trip.budget, trip.currency) : 'no budget set'}
            </p>
          </div>
          {trip.budget > 0 && (
            <span
              className={`rounded-md border-[1.5px] px-2.5 py-1 font-mono text-xs font-semibold ${
                overBudget
                  ? 'border-[#A63232] bg-[#F5DEDE] text-[#872525] dark:bg-[#361D1D] dark:text-[#E18E8E]'
                  : nearBudget
                    ? 'border-[#A86D14] bg-[#F7EACD] text-[#7A4E0B] dark:bg-[#382B14] dark:text-[#E5B863]'
                    : 'border-[#1B4332] bg-[#DCE8E1] text-[#1B4332] dark:bg-[#1E3329] dark:text-[#7BC4A3]'
              }`}
            >
              {metrics.percentUsed.toFixed(0)}%
            </span>
          )}
        </div>

        {/* Notched Fuel Gauge Track */}
        <div className="relative mt-4">
          <div className="h-5 w-full overflow-hidden rounded-lg border-[1.5px] border-[#1B1917] bg-[#EAE2D3] p-0.5 dark:border-[#F3EDE2]/35 dark:bg-[#141916]">
            <div
              className={`h-full rounded-[5px] transition-all duration-500 ${
                overBudget
                  ? 'bg-[#A63232] dark:bg-[#DF6B6B]'
                  : nearBudget
                    ? 'bg-[#D99126] dark:bg-[#E5A93D]'
                    : 'bg-[#1B4332] dark:bg-[#4EA882]'
              }`}
              style={{ width: `${trip.budget > 0 ? meterPercent : 0}%` }}
            />
          </div>
          {/* Notched scale ticks */}
          <div className="mt-1 flex justify-between font-mono text-[9px] text-[#635B51] dark:text-[#A69E92]">
            <span>0%</span>
            <span>25%</span>
            <span>50%</span>
            <span>80%</span>
            <span>100%</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3]/60 p-2.5 dark:bg-[#141916]/60">
            <p className="font-mono text-[9px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
              {metrics.remaining >= 0 ? 'Remaining' : 'Over By'}
            </p>
            <p
              className={`font-money mt-0.5 text-sm font-semibold ${
                metrics.remaining < 0
                  ? 'text-[#A63232] dark:text-[#DF6B6B]'
                  : 'text-[#1B1917] dark:text-[#F3EDE2]'
              }`}
            >
              {trip.budget > 0
                ? formatMoney(Math.abs(metrics.remaining), trip.currency)
                : '—'}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3]/60 p-2.5 dark:bg-[#141916]/60">
            <p className="font-mono text-[9px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
              Daily Avg
            </p>
            <p className="font-money mt-0.5 text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
              {formatMoney(metrics.dailyAverage, trip.currency)}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--hairline)] bg-[#EAE2D3]/60 p-2.5 dark:bg-[#141916]/60">
            <p className="font-mono text-[9px] font-semibold tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
              Projected
            </p>
            <p className="font-money mt-0.5 flex items-center justify-center gap-0.5 text-sm font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
              <TrendingUp className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#4EA882]" />
              {formatMoney(metrics.projectedSpend, trip.currency)}
            </p>
          </div>
        </div>
        <p className="mt-2.5 text-center font-mono text-[10px] tracking-[0.08em] text-[#635B51] uppercase dark:text-[#A69E92]">
          Day {metrics.elapsedDays} of {metrics.totalDays}
        </p>
      </TiltTicketCard>

      {/* Category Donut Chart */}
      <div className="ticket-card rounded-3xl p-5">
        <div className="mb-3 flex items-center gap-2">
          <PieIcon className="h-4 w-4 text-[#C84B31] dark:text-[#E07A5F]" />
          <h3 className="font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            Spend by Category
          </h3>
        </div>

        {categoryData.length === 0 ? (
          <p className="py-10 text-center text-xs text-[#635B51]">
            Log expenses to chart your category breakdown.
          </p>
        ) : (
          <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {categoryData.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} stroke="#FFFDF8" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) => formatMoney(value, trip.currency)}
                    contentStyle={PAPER_TOOLTIP_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-2">
              {categoryData.map((item) => {
                const pct =
                  report.totalTripSpend > 0
                    ? Math.round((item.value / report.totalTripSpend) * 100)
                    : 0;
                return (
                  <div key={item.category} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-[4px] border border-[#1B1917]/40"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-[#1B1917] dark:text-[#F3EDE2]">
                        {item.name}
                      </span>
                    </div>
                    <div className="font-money font-semibold text-[#1B1917] dark:text-[#F3EDE2]">
                      {formatMoney(item.value, trip.currency)}{' '}
                      <span className="font-normal text-[#635B51] dark:text-[#A69E92]">
                        ({pct}%)
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bar Chart: Per Day / Per Member */}
      <div className="ticket-card rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#1B1917] dark:text-[#F3EDE2]">
            {barMode === 'day' ? 'Spent per Day' : 'Share per Person'}
          </h3>
          <div className="flex rounded-xl border border-[var(--hairline)] bg-[#EAE2D3] p-0.5 font-mono text-[10px] font-semibold uppercase dark:bg-[#141916]">
            <button
              type="button"
              onClick={() => setBarMode('day')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                barMode === 'day'
                  ? 'bg-[#1B4332] text-[#FFFDF8]'
                  : 'text-[#635B51] dark:text-[#A69E92]'
              }`}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setBarMode('member')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                barMode === 'member'
                  ? 'bg-[#1B4332] text-[#FFFDF8]'
                  : 'text-[#635B51] dark:text-[#A69E92]'
              }`}
            >
              Member
            </button>
          </div>
        </div>

        {(barMode === 'day' ? perDayData : perMemberData).length === 0 ? (
          <p className="py-10 text-center text-xs text-[#635B51]">No spending data yet.</p>
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barMode === 'day' ? perDayData : perMemberData}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 4" stroke="#635B51" strokeOpacity={0.22} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  padding={{ left: 16, right: 16 }}
                  tick={{ fontSize: 11, fill: '#635B51', fontFamily: '"IBM Plex Mono", monospace' }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#635B51', fontFamily: '"IBM Plex Mono", monospace' }}
                />
                <Tooltip
                  formatter={(value: number) => formatMoney(value, trip.currency)}
                  contentStyle={PAPER_TOOLTIP_STYLE}
                />
                <Bar
                  dataKey="amount"
                  barSize={40}
                  radius={[6, 6, 0, 0]}
                  fill="#1B4332"
                  stroke="#1B1917"
                  strokeWidth={1}
                >
                  {barMode === 'member' &&
                    perMemberData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} stroke="#1B1917" strokeWidth={1} />
                    ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
