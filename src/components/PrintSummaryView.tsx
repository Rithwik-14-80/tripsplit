import { APP_CONFIG } from '../config/app';
import {
  POOL_PAYER_ID,
  type Expense,
  type Member,
  type Settlement,
  type Trip,
  type TripBalanceReport,
} from '../types';
import { CATEGORY_META, formatDateRange, formatMoney, formatShortDate } from '../utils/format';

export function PrintSummaryView({
  trip,
  members,
  expenses,
  settlements,
  report,
}: {
  trip: Trip;
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  report: TripBalanceReport;
}) {
  const memberById = new Map(members.map((m) => [m.id, m.displayName]));
  const c = trip.currency;

  return (
    <div className="print-only bg-white p-2 text-[#1B1917]">
      <div className="mb-6 border-b-2 border-[#1B4332] pb-4">
        <p className="font-mono text-xs font-semibold tracking-[0.14em] text-[#1B4332] uppercase">
          {APP_CONFIG.name} Trip Summary
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold">{trip.name}</h1>
        <p className="mt-1 font-mono text-xs text-[#635B51]">
          CODE {trip.code} · {formatDateRange(trip.startDate, trip.endDate)} · {members.length}{' '}
          members
        </p>
      </div>

      <div className="print-break-avoid mb-6 grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#1B1917]/25 p-3">
          <p className="font-mono text-[10px] tracking-wider text-[#635B51] uppercase">
            Total Spent
          </p>
          <p className="font-money text-xl font-semibold">
            {formatMoney(report.totalTripSpend, c, { exact: true })}
          </p>
        </div>
        <div className="rounded-xl border border-[#1B1917]/25 p-3">
          <p className="font-mono text-[10px] tracking-wider text-[#635B51] uppercase">Budget</p>
          <p className="font-money text-xl font-semibold">{formatMoney(trip.budget, c)}</p>
        </div>
        <div className="rounded-xl border border-[#1B1917]/25 p-3">
          <p className="font-mono text-[10px] tracking-wider text-[#635B51] uppercase">
            Left in Box
          </p>
          <p className="font-money text-xl font-semibold">
            {formatMoney(report.pool.remainingPool, c, { exact: true })}
          </p>
        </div>
      </div>

      <section className="print-break-avoid mb-6">
        <h2 className="mb-2 font-display text-base font-bold">Who Pays Whom</h2>
        {report.transfers.length === 0 ? (
          <p className="text-sm text-[#635B51]">Everyone is settled up.</p>
        ) : (
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#1B1917]/30 text-left font-mono text-[10px] uppercase text-[#635B51]">
                <th className="py-1.5">From</th>
                <th className="py-1.5">To</th>
                <th className="py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {report.transfers.map((t, idx) => (
                <tr key={idx} className="border-b border-[#1B1917]/10">
                  <td className="py-1.5">{memberById.get(t.fromMemberId) ?? 'Member'}</td>
                  <td className="py-1.5">{memberById.get(t.toMemberId) ?? 'Member'}</td>
                  <td className="font-money py-1.5 text-right font-semibold">
                    {formatMoney(t.amount, c, { exact: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="mb-6">
        <h2 className="mb-2 font-display text-base font-bold">Expenses ({expenses.length})</h2>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#1B1917]/30 text-left font-mono text-[10px] uppercase text-[#635B51]">
              <th className="py-1.5">Date</th>
              <th className="py-1.5">Title</th>
              <th className="py-1.5">Category</th>
              <th className="py-1.5">Paid By</th>
              <th className="py-1.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((exp) => (
              <tr key={exp.id} className="border-b border-[#1B1917]/10">
                <td className="font-money py-1.5 whitespace-nowrap">
                  {formatShortDate(exp.spentAt)}
                </td>
                <td className="py-1.5 font-medium">{exp.title}</td>
                <td className="py-1.5">{CATEGORY_META[exp.category]?.label ?? exp.category}</td>
                <td className="py-1.5">
                  {exp.paidByMemberId === POOL_PAYER_ID
                    ? 'Group Cash Box'
                    : memberById.get(exp.paidByMemberId) ?? 'Friend'}
                </td>
                <td className="font-money py-1.5 text-right font-semibold">
                  {formatMoney(exp.amount, c, { exact: true })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {settlements.length > 0 && (
        <section className="print-break-avoid">
          <h2 className="mb-2 font-display text-base font-bold">Payments Done</h2>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1B1917]/30 text-left font-mono text-[10px] uppercase text-[#635B51]">
                <th className="py-1.5">Date</th>
                <th className="py-1.5">From to To</th>
                <th className="py-1.5">Note</th>
                <th className="py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {settlements.map((s) => (
                <tr key={s.id} className="border-b border-[#1B1917]/10">
                  <td className="font-money py-1.5">{formatShortDate(s.settledAt)}</td>
                  <td className="py-1.5">
                    {memberById.get(s.fromMemberId) ?? 'Member'} →{' '}
                    {memberById.get(s.toMemberId) ?? 'Member'}
                  </td>
                  <td className="py-1.5">{s.note || '—'}</td>
                  <td className="font-money py-1.5 text-right font-semibold">
                    {formatMoney(s.amount, c, { exact: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
