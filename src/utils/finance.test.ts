import { describe, expect, it } from 'vitest';
import {
  buildUpiUri,
  calculateTripBalances,
  computeEqualSplits,
  computeExactSplits,
  computePercentSplits,
  generateTripCode,
  simplifyDebts,
  toMinorUnits,
  validateUpiId,
} from './finance';
import { POOL_PAYER_ID, type Expense, type Member, type Settlement } from '../types';

function makeMember(id: string, name: string, kittyContributed = 0, upiId = ''): Member {
  return {
    id,
    displayName: name,
    authUid: `uid-${id}`,
    upiId,
    avatarColor: '#0f766e',
    isManaged: false,
    kittyContributed,
    joinedAt: 1700000000000,
  };
}

function makeExpense(overrides: Partial<Expense> & Pick<Expense, 'id' | 'amount' | 'paidByMemberId' | 'splits'>): Expense {
  return {
    title: 'Expense',
    category: 'food',
    splitType: 'equal',
    notes: '',
    spentAt: 1700000000000,
    createdBy: 'uid-a',
    updatedAt: 1700000000000,
    ...overrides,
  };
}

describe('generateTripCode', () => {
  it('generates 6-char uppercase codes without ambiguous chars', () => {
    for (let i = 0; i < 100; i++) {
      const code = generateTripCode();
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
      expect(code).not.toMatch(/[0O1I]/);
    }
  });
});

describe('split math & rounding remainders', () => {
  it('splits ₹100 equally 3 ways summing strictly to ₹100.00', () => {
    const res = computeEqualSplits(100, ['a', 'b', 'c']);
    expect(res.valid).toBe(true);
    expect(res.splits).toEqual([
      { memberId: 'a', amount: 33.34 },
      { memberId: 'b', amount: 33.33 },
      { memberId: 'c', amount: 33.33 },
    ]);
    const sumMinor = res.splits.reduce((acc, s) => acc + toMinorUnits(s.amount), 0);
    expect(sumMinor).toBe(10000);
  });

  it('splits ₹1000 equally 7 ways summing strictly to ₹1000.00', () => {
    const ids = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7'];
    const res = computeEqualSplits(1000, ids);
    expect(res.valid).toBe(true);
    const sumMinor = res.splits.reduce((acc, s) => acc + toMinorUnits(s.amount), 0);
    expect(sumMinor).toBe(100000);
  });

  it('validates exact splits strictly equal total', () => {
    const bad = computeExactSplits(500, [
      { memberId: 'a', amount: 200 },
      { memberId: 'b', amount: 299.5 },
    ]);
    expect(bad.valid).toBe(false);

    const good = computeExactSplits(500, [
      { memberId: 'a', amount: 200.25 },
      { memberId: 'b', amount: 299.75 },
    ]);
    expect(good.valid).toBe(true);
    expect(good.splits.reduce((acc, s) => acc + toMinorUnits(s.amount), 0)).toBe(50000);
  });

  it('handles percent splits with repeating decimals summing strictly to total', () => {
    const bad = computePercentSplits(100, [
      { memberId: 'a', percent: 50 },
      { memberId: 'b', percent: 40 },
    ]);
    expect(bad.valid).toBe(false);

    const good = computePercentSplits(100, [
      { memberId: 'a', percent: 33.33 },
      { memberId: 'b', percent: 33.33 },
      { memberId: 'c', percent: 33.34 },
    ]);
    expect(good.valid).toBe(true);
    const sumMinor = good.splits.reduce((acc, s) => acc + toMinorUnits(s.amount), 0);
    expect(sumMinor).toBe(10000);
  });

  it('uses largest remainder method for uneven percent split', () => {
    const res = computePercentSplits(10, [
      { memberId: 'a', percent: 15 },
      { memberId: 'b', percent: 35 },
      { memberId: 'c', percent: 50 },
    ]);
    expect(res.valid).toBe(true);
    expect(res.splits).toEqual([
      { memberId: 'a', amount: 1.5 },
      { memberId: 'b', amount: 3.5 },
      { memberId: 'c', amount: 5 },
    ]);
  });
});

describe('Shared Kitty Pool accounting', () => {
  it('does not create personal debts from POOL expenses', () => {
    const members = [
      makeMember('a', 'Aarav', 5000),
      makeMember('b', 'Diya', 5000),
      makeMember('c', 'Kabir', 0),
    ];

    const expenses = [
      makeExpense({
        id: 'e1',
        title: 'Hotel Booking',
        amount: 6000,
        paidByMemberId: POOL_PAYER_ID,
        splits: [
          { memberId: 'a', amount: 2000 },
          { memberId: 'b', amount: 2000 },
          { memberId: 'c', amount: 2000 },
        ],
      }),
    ];

    const report = calculateTripBalances(members, expenses, []);
    expect(report.pool.totalContributed).toBe(10000);
    expect(report.pool.totalSpentFromPool).toBe(6000);
    expect(report.pool.remainingPool).toBe(4000);
    expect(report.totalTripSpend).toBe(6000);
    expect(report.totalOutOfPocketSpend).toBe(0);
    expect(report.transfers).toEqual([]);
    for (const mb of report.memberBalances) {
      expect(mb.netBalance).toBe(0);
      expect(mb.totalPoolShare).toBe(2000);
    }
  });
});

describe('debt simplification & settlement zeroing', () => {
  it('simplifies multi-person chains into minimum transfers summing to zero', () => {
    const members = [
      makeMember('a', 'Alice'),
      makeMember('b', 'Bob'),
      makeMember('c', 'Carol'),
      makeMember('d', 'Dave'),
    ];

    // Alice pays 400 for everyone (100 each)
    // Bob pays 200 for Bob, Carol, Dave (66.67, 66.67, 66.66)
    const exp1 = makeExpense({
      id: 'e1',
      amount: 400,
      paidByMemberId: 'a',
      splits: computeEqualSplits(400, ['a', 'b', 'c', 'd']).splits,
    });
    const exp2 = makeExpense({
      id: 'e2',
      amount: 200,
      paidByMemberId: 'b',
      splits: computeEqualSplits(200, ['b', 'c', 'd']).splits,
    });

    const report = calculateTripBalances(members, [exp1, exp2], []);
    const netSumMinor = report.memberBalances.reduce(
      (acc, mb) => acc + toMinorUnits(mb.netBalance),
      0,
    );
    expect(netSumMinor).toBe(0);
    expect(report.transfers.length).toBeLessThanOrEqual(3);

    // Apply suggested transfers as recorded settlements -> everyone zeroes out
    const settlements: Settlement[] = report.transfers.map((t, idx) => ({
      id: `s${idx}`,
      fromMemberId: t.fromMemberId,
      toMemberId: t.toMemberId,
      amount: t.amount,
      note: 'Paid via UPI',
      settledAt: 1700001000000,
      createdBy: 'uid-a',
    }));

    const after = calculateTripBalances(members, [exp1, exp2], settlements);
    expect(after.transfers).toEqual([]);
    for (const mb of after.memberBalances) {
      expect(mb.netBalance).toBe(0);
    }
  });

  it('handles fractional paise across simplifyDebts cleanly', () => {
    const transfers = simplifyDebts([
      { memberId: 'a', netBalance: 66.66 },
      { memberId: 'b', netBalance: -33.33 },
      { memberId: 'c', netBalance: -33.33 },
    ]);
    expect(transfers).toEqual([
      { fromMemberId: 'b', toMemberId: 'a', amount: 33.33 },
      { fromMemberId: 'c', toMemberId: 'a', amount: 33.33 },
    ]);
  });
});

describe('UPI validation & URI builder', () => {
  it('validates standard NPCI VPA formats', () => {
    expect(validateUpiId('aarav.k@okhdfcbank')).toBe(true);
    expect(validateUpiId('diya-99@ybl')).toBe(true);
    expect(validateUpiId('not-a-vpa')).toBe(false);
    expect(validateUpiId('a@123')).toBe(false);
    expect(validateUpiId('bad space@upi')).toBe(false);
  });

  it('encodes spaces, symbols, and normalizes amount to 2 decimals', () => {
    const uri = buildUpiUri({
      pa: 'aarav.k@okaxis',
      pn: 'Aarav Kulkarni & Co',
      am: 1250.5,
      cu: 'INR',
      tn: 'Goa Trip: Dinner + Cab!',
    });

    expect(uri).toBe(
      'upi://pay?pa=aarav.k%40okaxis&pn=Aarav%20Kulkarni%20%26%20Co&am=1250.50&cu=INR&tn=Goa%20Trip%3A%20Dinner%20%2B%20Cab!',
    );
    expect(uri).not.toContain(' ');
  });
});

describe('Group Cash Box (holder accounting)', () => {
  it('sets Put in Box = ₹25,000 and Left in Box = ₹25,000 for 5 friends × ₹5,000', () => {
    const members = [
      makeMember('a', 'Aarav', 5000),
      makeMember('b', 'Diya', 5000),
      makeMember('c', 'Kabir', 5000),
      makeMember('d', 'Ramesh', 5000),
      makeMember('e', 'Teja', 5000),
    ];

    const report = calculateTripBalances(members, [], [], 'a');
    expect(report.pool.totalContributed).toBe(25000);
    expect(report.pool.totalSpentFromPool).toBe(0);
    expect(report.pool.remainingPool).toBe(25000);
    expect(report.kittyHolderMemberId).toBe('a');

    const netSumMinor = report.memberBalances.reduce(
      (acc, mb) => acc + toMinorUnits(mb.netBalance),
      0,
    );
    expect(netSumMinor).toBe(0);
    expect(report.memberBalances.find((m) => m.memberId === 'a')?.cashBoxHolding).toBe(25000);
    expect(report.memberBalances.find((m) => m.memberId === 'b')?.cashBoxHolding).toBe(0);
  });

  it('updates Left in Box and member balance by ₹1,000 when one person adds money, summing to ₹0', () => {
    const baseMembers = [
      makeMember('a', 'Aarav', 5000),
      makeMember('b', 'Diya', 5000),
      makeMember('c', 'Kabir', 5000),
    ];
    const before = calculateTripBalances(baseMembers, [], [], 'a');
    const beforeDiya = before.memberBalances.find((m) => m.memberId === 'b')!.netBalance;

    const updatedMembers = baseMembers.map((m) =>
      m.id === 'b' ? { ...m, kittyContributed: m.kittyContributed + 1000 } : m,
    );
    const after = calculateTripBalances(updatedMembers, [], [], 'a');
    const afterDiya = after.memberBalances.find((m) => m.memberId === 'b')!.netBalance;

    expect(after.pool.remainingPool).toBe(before.pool.remainingPool + 1000);
    expect(afterDiya).toBe(beforeDiya + 1000);
    const netSumMinor = after.memberBalances.reduce(
      (acc, mb) => acc + toMinorUnits(mb.netBalance),
      0,
    );
    expect(netSumMinor).toBe(0);
  });

  it('subtracts money cleanly when a contribution is undone/deleted', () => {
    const withExtra = [
      makeMember('a', 'Aarav', 5000),
      makeMember('b', 'Diya', 7000),
    ];
    const afterUndo = [
      makeMember('a', 'Aarav', 5000),
      makeMember('b', 'Diya', 5000),
    ];
    const r1 = calculateTripBalances(withExtra, [], [], 'a');
    const r2 = calculateTripBalances(afterUndo, [], [], 'a');

    expect(r1.pool.totalContributed).toBe(12000);
    expect(r2.pool.totalContributed).toBe(10000);
    expect(r2.pool.remainingPool).toBe(10000);
    expect(r2.memberBalances.reduce((acc, m) => acc + toMinorUnits(m.netBalance), 0)).toBe(0);
  });

  it('shifts Cash box holding cleanly when switching who holds the cash box', () => {
    const members = [
      makeMember('a', 'Aarav', 5000),
      makeMember('b', 'Diya', 5000),
      makeMember('c', 'Kabir', 5000),
    ];
    const expense = makeExpense({
      id: 'e1',
      amount: 6000,
      paidByMemberId: POOL_PAYER_ID,
      splits: computeEqualSplits(6000, ['a', 'b', 'c']).splits,
    });

    const heldByA = calculateTripBalances(members, [expense], [], 'a');
    const heldByC = calculateTripBalances(members, [expense], [], 'c');

    expect(heldByA.memberBalances.find((m) => m.memberId === 'a')?.cashBoxHolding).toBe(9000);
    expect(heldByA.memberBalances.find((m) => m.memberId === 'c')?.cashBoxHolding).toBe(0);
    expect(heldByA.memberBalances.find((m) => m.memberId === 'a')?.isCashBoxHolder).toBe(true);

    expect(heldByC.memberBalances.find((m) => m.memberId === 'a')?.cashBoxHolding).toBe(0);
    expect(heldByC.memberBalances.find((m) => m.memberId === 'c')?.cashBoxHolding).toBe(9000);
    expect(heldByC.memberBalances.find((m) => m.memberId === 'c')?.isCashBoxHolder).toBe(true);

    expect(heldByA.memberBalances.reduce((acc, m) => acc + toMinorUnits(m.netBalance), 0)).toBe(0);
    expect(heldByC.memberBalances.reduce((acc, m) => acc + toMinorUnits(m.netBalance), 0)).toBe(0);
  });
});
