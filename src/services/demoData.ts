import { APP_CONFIG } from '../config/app';
import {
  POOL_PAYER_ID,
  type CheckIn,
  type Expense,
  type KittyContribution,
  type Member,
  type Settlement,
  type Trip,
} from '../types';
import { computeEqualSplits } from '../utils/finance';

export interface DemoTripBundle {
  trip: Trip;
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  checkins: CheckIn[];
  kittyContributions?: KittyContribution[];
}

export interface DemoDatabase {
  trips: Record<string, DemoTripBundle>;
}

export const DEMO_TRIP_ID = 'demo-goa-weekend';
export const DEMO_TRIP_CODE = 'VAG426';

export function getDemoUid(): string {
  try {
    let uid = localStorage.getItem(APP_CONFIG.storageKeys.demoUid);
    if (!uid) {
      uid = `demo-user-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(APP_CONFIG.storageKeys.demoUid, uid);
    }
    return uid;
  } catch {
    return 'demo-user-local';
  }
}

function isoDateOffset(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createSeedDemoDatabase(ownerUid: string): DemoDatabase {
  const now = Date.now();
  const dayMs = 86_400_000;

  const members: Member[] = [
    {
      id: 'm-aarav',
      displayName: 'Aarav',
      authUid: 'demo-aarav',
      upiId: 'aarav.sharma@okhdfcbank',
      avatarColor: '#1B4332',
      isManaged: false,
      kittyContributed: 5000,
      joinedAt: now - 3 * dayMs,
    },
    {
      id: 'm-diya',
      displayName: 'Diya',
      authUid: 'demo-diya',
      upiId: 'diya.mehta@ybl',
      avatarColor: '#C84B31',
      isManaged: false,
      kittyContributed: 5000,
      joinedAt: now - 3 * dayMs + 60_000,
    },
    {
      id: 'm-kabir',
      displayName: 'Kabir',
      authUid: 'demo-kabir',
      upiId: 'kabir.nair@okicici',
      avatarColor: '#3A5A6E',
      isManaged: false,
      kittyContributed: 5000,
      joinedAt: now - 3 * dayMs + 120_000,
    },
    {
      id: 'm-dadi',
      displayName: 'Dadi (Offline)',
      authUid: null,
      upiId: '',
      avatarColor: '#B87414',
      isManaged: true,
      kittyContributed: 0,
      joinedAt: now - 3 * dayMs + 180_000,
    },
  ];

  const allIds = members.map((m) => m.id);
  const adultsIds = ['m-aarav', 'm-diya', 'm-kabir'];

  const expenses: Expense[] = [
    {
      id: 'exp-1',
      title: 'Villa Advance',
      amount: 9000,
      category: 'stay',
      paidByMemberId: POOL_PAYER_ID,
      splitType: 'equal',
      splits: computeEqualSplits(9000, allIds).splits,
      notes: 'Paid from Group Cash Box',
      spentAt: now - 2 * dayMs + 3_600_000,
      createdBy: ownerUid,
      updatedAt: now - 2 * dayMs + 3_600_000,
    },
    {
      id: 'exp-2',
      title: 'Airport Taxi & Toll',
      amount: 1650,
      category: 'transport',
      paidByMemberId: 'm-aarav',
      splitType: 'equal',
      splits: computeEqualSplits(1650, allIds).splits,
      notes: 'Innova Crysta from Mopa airport',
      spentAt: now - 2 * dayMs + 18_000_000,
      createdBy: ownerUid,
      updatedAt: now - 2 * dayMs + 18_000_000,
    },
    {
      id: 'exp-3',
      title: 'Seafood Dinner at Britto’s',
      amount: 3420,
      category: 'food',
      paidByMemberId: 'm-diya',
      splitType: 'equal',
      splits: computeEqualSplits(3420, allIds).splits,
      notes: 'Prawn curry, fish thali & fresh lime soda',
      spentAt: now - 1 * dayMs + 7_200_000,
      createdBy: 'demo-diya',
      updatedAt: now - 1 * dayMs + 7_200_000,
    },
    {
      id: 'exp-4',
      title: 'Water Sports Combo',
      amount: 4500,
      category: 'tickets',
      paidByMemberId: 'm-kabir',
      splitType: 'equal',
      splits: computeEqualSplits(4500, adultsIds).splits,
      notes: 'Parasailing + jet ski (Dadi relaxed at shack)',
      spentAt: now - 1 * dayMs + 28_800_000,
      createdBy: 'demo-kabir',
      updatedAt: now - 1 * dayMs + 28_800_000,
    },
    {
      id: 'exp-5',
      title: 'Breakfast & Coffee',
      amount: 1280,
      category: 'food',
      paidByMemberId: POOL_PAYER_ID,
      splitType: 'equal',
      splits: computeEqualSplits(1280, allIds).splits,
      notes: 'Croissants, filter coffee & fresh fruit',
      spentAt: now - 6 * 3_600_000,
      createdBy: ownerUid,
      updatedAt: now - 6 * 3_600_000,
    },
    {
      id: 'exp-6',
      title: 'Anjuna Flea Market Souvenirs',
      amount: 1900,
      category: 'shopping',
      paidByMemberId: 'm-aarav',
      splitType: 'exact',
      splits: [
        { memberId: 'm-aarav', amount: 600 },
        { memberId: 'm-diya', amount: 800 },
        { memberId: 'm-dadi', amount: 500 },
      ],
      notes: 'Cashews, tote bags & shell crafts',
      spentAt: now - 2 * 3_600_000,
      createdBy: ownerUid,
      updatedAt: now - 2 * 3_600_000,
    },
  ];

  const settlements: Settlement[] = [
    {
      id: 'set-1',
      fromMemberId: 'm-diya',
      toMemberId: 'm-aarav',
      amount: 500,
      note: 'Partial UPI settlement',
      settledAt: now - 3_600_000,
      createdBy: 'demo-diya',
    },
  ];

  const checkins: CheckIn[] = [
    {
      memberId: 'm-aarav',
      memberName: 'Aarav',
      avatarColor: '#1B4332',
      lat: 15.5553,
      lng: 73.7517,
      status: 'Exploring',
      note: 'Near Baga beach lane, picking up sunscreen',
      updatedAt: now - 11 * 60_000,
    },
    {
      memberId: 'm-diya',
      memberName: 'Diya',
      avatarColor: '#C84B31',
      lat: 15.5439,
      lng: 73.7553,
      status: 'Eating',
      note: 'Grabbing cold coffee at Calangute cafe',
      updatedAt: now - 24 * 60_000,
    },
    {
      memberId: 'm-kabir',
      memberName: 'Kabir',
      avatarColor: '#3A5A6E',
      lat: 15.568,
      lng: 73.748,
      status: 'At Hotel',
      note: 'Resting with Dadi by the pool',
      updatedAt: now - 42 * 60_000,
    },
  ];

  const kittyContributions: KittyContribution[] = [
    {
      id: 'kc-1',
      memberId: 'm-aarav',
      amount: 5000,
      note: 'Starting trip money',
      receivedByMemberId: 'm-aarav',
      contributedAt: now - 3 * dayMs + 300_000,
      createdBy: 'demo-aarav',
    },
    {
      id: 'kc-2',
      memberId: 'm-diya',
      amount: 5000,
      note: 'Starting trip money',
      receivedByMemberId: 'm-aarav',
      contributedAt: now - 3 * dayMs + 360_000,
      createdBy: 'demo-diya',
    },
    {
      id: 'kc-3',
      memberId: 'm-kabir',
      amount: 5000,
      note: 'Starting trip money',
      receivedByMemberId: 'm-aarav',
      contributedAt: now - 3 * dayMs + 420_000,
      createdBy: 'demo-kabir',
    },
  ];

  const trip: Trip = {
    id: DEMO_TRIP_ID,
    code: DEMO_TRIP_CODE,
    name: 'Goa Beach Weekend',
    currency: '₹',
    budget: 25000,
    startDate: isoDateOffset(-1),
    endDate: isoDateOffset(2),
    createdBy: ownerUid,
    createdAt: now - 3 * dayMs,
    kittyHolderMemberId: 'm-aarav',
    meetingPin: {
      lat: 15.5568,
      lng: 73.7501,
      label: 'Sunset Shack Main Gate',
      timeLabel: '6:30 PM',
      updatedBy: 'Aarav',
      updatedAt: now - 90 * 60_000,
    },
  };

  return {
    trips: {
      [DEMO_TRIP_ID]: { trip, members, expenses, settlements, checkins, kittyContributions },
    },
  };
}

export function loadDemoDatabase(): DemoDatabase {
  try {
    const raw = localStorage.getItem(APP_CONFIG.storageKeys.demoStore);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoDatabase;
      if (parsed && typeof parsed === 'object' && parsed.trips) {
        return parsed;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  const seeded = createSeedDemoDatabase(getDemoUid());
  saveDemoDatabase(seeded);
  return seeded;
}

export function saveDemoDatabase(db: DemoDatabase): void {
  try {
    localStorage.setItem(APP_CONFIG.storageKeys.demoStore, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}
