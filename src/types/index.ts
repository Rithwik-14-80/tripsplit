export type ExpenseCategory =
  | 'food'
  | 'stay'
  | 'transport'
  | 'tickets'
  | 'shopping'
  | 'misc';

export type SplitType = 'equal' | 'exact' | 'percent';

export const POOL_PAYER_ID = 'POOL' as const;

export interface MeetingPin {
  lat: number;
  lng: number;
  label: string;
  timeLabel: string;
  updatedBy: string;
  updatedAt: number;
}

export interface Trip {
  id: string;
  code: string;
  name: string;
  currency: string;
  budget: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  createdBy: string;
  createdAt: number;
  meetingPin: MeetingPin | null;
  kittyHolderMemberId?: string | null;
}

export interface Member {
  id: string;
  displayName: string;
  authUid: string | null;
  upiId: string;
  avatarColor: string;
  isManaged: boolean;
  kittyContributed: number;
  joinedAt: number;
}

export interface ExpenseSplit {
  memberId: string;
  amount: number;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  paidByMemberId: string; // memberId or 'POOL'
  splitType: SplitType;
  splits: ExpenseSplit[];
  notes: string;
  spentAt: number;
  createdBy: string;
  updatedAt: number;
}

export interface KittyContribution {
  id: string;
  memberId: string;
  amount: number;
  note: string;
  receivedByMemberId: string | null;
  contributedAt: number;
  createdBy: string;
}

export interface Settlement {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  note: string;
  settledAt: number;
  createdBy: string;
}

export interface CheckIn {
  memberId: string;
  memberName: string;
  avatarColor: string;
  lat: number;
  lng: number;
  status: string;
  note: string;
  updatedAt: number;
}

export interface JoinedTripRef {
  tripId: string;
  code: string;
  name: string;
  memberId: string;
  memberName: string;
  joinedAt: number;
}

export interface MemberBalance {
  memberId: string;
  displayName: string;
  avatarColor: string;
  upiId: string;
  isManaged: boolean;
  kittyContributed: number;
  totalPaidOutOfPocket: number;
  totalPersonalShare: number;
  totalPoolShare: number;
  totalShare: number;
  settlementsPaid: number;
  settlementsReceived: number;
  /** Leftover cash held by this member when designated as cash box holder */
  cashBoxHolding: number;
  isCashBoxHolder: boolean;
  /** Positive = gets money back, Negative = owes money */
  netBalance: number;
}

export interface DebtTransfer {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
}

export interface KittyPoolSummary {
  totalContributed: number;
  totalSpentFromPool: number;
  remainingPool: number;
}

export interface TripBalanceReport {
  memberBalances: MemberBalance[];
  transfers: DebtTransfer[];
  pool: KittyPoolSummary;
  kittyHolderMemberId: string | null;
  totalTripSpend: number;
  totalOutOfPocketSpend: number;
}

export type AppTab = 'expenses' | 'balances' | 'map' | 'budget' | 'trip';

export type SyncStatus = 'online' | 'offline' | 'syncing' | 'demo';
