import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { AVATAR_COLORS } from '../config/app';
import type {
  CheckIn,
  Expense,
  ExpenseCategory,
  ExpenseSplit,
  KittyContribution,
  MeetingPin,
  Member,
  Settlement,
  SplitType,
  Trip,
} from '../types';
import { generateTripCode, roundCurrency } from '../utils/finance';
import {
  DEMO_TRIP_ID,
  getDemoUid,
  loadDemoDatabase,
  saveDemoDatabase,
  type DemoTripBundle,
} from './demoData';
import { db, ensureAnonymousAuth, isFirebaseConfigured } from './firebase';

export interface TripDataSnapshot {
  trip: Trip | null;
  members: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  checkins: CheckIn[];
  kittyContributions: KittyContribution[];
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export interface AddKittyContributionInput {
  memberId: string;
  amount: number;
  note?: string;
  receivedByMemberId: string | null;
}

export interface AddKittyForEveryoneInput {
  memberIds: string[];
  amountPerPerson: number;
  note?: string;
  receivedByMemberId: string | null;
}

export interface CreateTripInput {
  name: string;
  budget: number;
  startDate: string;
  endDate: string;
  currency: string;
  creatorName: string;
  creatorUpiId: string;
  creatorKitty?: number;
}

export interface JoinTripInput {
  displayName: string;
  upiId: string;
  kittyContributed?: number;
}

export interface AddMemberInput {
  displayName: string;
  upiId?: string;
  isManaged: boolean;
  kittyContributed?: number;
  avatarColor?: string;
}

export interface ExpenseInput {
  title: string;
  amount: number;
  category: ExpenseCategory;
  paidByMemberId: string;
  splitType: SplitType;
  splits: ExpenseSplit[];
  notes: string;
  spentAt: number;
}

export interface SettlementInput {
  fromMemberId: string;
  toMemberId: string;
  amount: number;
  note: string;
}

// Pub-sub for local Demo Mode updates
const demoListeners = new Map<string, Set<() => void>>();

function notifyDemo(tripId: string): void {
  const listeners = demoListeners.get(tripId);
  if (!listeners) return;
  for (const cb of listeners) cb();
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function pickAvatarColor(index: number): string {
  return AVATAR_COLORS[index % AVATAR_COLORS.length];
}

export async function getCurrentUserUid(): Promise<string> {
  if (isFirebaseConfigured) {
    const user = await ensureAnonymousAuth();
    if (user) return user.uid;
  }
  return getDemoUid();
}

export function getDefaultDemoTripRef(): {
  tripId: string;
  code: string;
  name: string;
  memberId: string;
  memberName: string;
  joinedAt: number;
} | null {
  if (isFirebaseConfigured) return null;
  const demoDb = loadDemoDatabase();
  const bundle = demoDb.trips[DEMO_TRIP_ID];
  if (!bundle) return null;
  const member = bundle.members[0];
  if (!member) return null;
  return {
    tripId: bundle.trip.id,
    code: bundle.trip.code,
    name: bundle.trip.name,
    memberId: member.id,
    memberName: member.displayName,
    joinedAt: member.joinedAt,
  };
}

export async function createTrip(
  input: CreateTripInput,
): Promise<{ trip: Trip; member: Member }> {
  const uid = await getCurrentUserUid();
  const now = Date.now();
  const code = generateTripCode();
  const cleanName = input.name.trim();
  const cleanBudget = roundCurrency(Math.max(0, input.budget || 0));
  const cleanCreatorName = input.creatorName.trim();
  const cleanUpi = input.creatorUpiId.trim();
  const cleanKitty = roundCurrency(Math.max(0, input.creatorKitty || 0));

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const tripId = makeLocalId('trip');
    const memberId = makeLocalId('m');
    const trip: Trip = {
      id: tripId,
      code,
      name: cleanName,
      currency: input.currency || '₹',
      budget: cleanBudget,
      startDate: input.startDate,
      endDate: input.endDate,
      createdBy: uid,
      createdAt: now,
      meetingPin: null,
      kittyHolderMemberId: memberId,
    };
    const member: Member = {
      id: memberId,
      displayName: cleanCreatorName,
      authUid: uid,
      upiId: cleanUpi,
      avatarColor: pickAvatarColor(0),
      isManaged: false,
      kittyContributed: cleanKitty,
      joinedAt: now,
    };
    const initialContributions: KittyContribution[] =
      cleanKitty > 0
        ? [
            {
              id: makeLocalId('kc'),
              memberId,
              amount: cleanKitty,
              note: 'Starting money',
              receivedByMemberId: memberId,
              contributedAt: now,
              createdBy: uid,
            },
          ]
        : [];
    demoDb.trips[tripId] = {
      trip,
      members: [member],
      expenses: [],
      settlements: [],
      checkins: [],
      kittyContributions: initialContributions,
    };
    saveDemoDatabase(demoDb);
    return { trip, member };
  }

  // Ensure code uniqueness in Firestore
  let uniqueCode = code;
  for (let attempt = 0; attempt < 4; attempt++) {
    const existing = await getDocs(
      query(collection(db, 'trips'), where('code', '==', uniqueCode), limit(1)),
    );
    if (existing.empty) break;
    uniqueCode = generateTripCode();
  }

  const tripRef = doc(collection(db, 'trips'));
  const memberRef = doc(collection(db, 'trips', tripRef.id, 'members'));

  const tripData = {
    code: uniqueCode,
    name: cleanName,
    currency: input.currency || '₹',
    budget: cleanBudget,
    startDate: input.startDate,
    endDate: input.endDate,
    createdBy: uid,
    createdAt: now,
    meetingPin: null,
    kittyHolderMemberId: memberRef.id,
  };

  const memberData = {
    displayName: cleanCreatorName,
    authUid: uid,
    upiId: cleanUpi,
    avatarColor: pickAvatarColor(0),
    isManaged: false,
    kittyContributed: cleanKitty,
    joinedAt: now,
  };

  const batch = writeBatch(db);
  batch.set(tripRef, tripData);
  batch.set(memberRef, memberData);

  if (cleanKitty > 0) {
    const contribRef = doc(collection(db, 'trips', tripRef.id, 'kittyContributions'));
    batch.set(contribRef, {
      memberId: memberRef.id,
      amount: cleanKitty,
      note: 'Starting money',
      receivedByMemberId: memberRef.id,
      contributedAt: serverTimestamp(),
      createdBy: uid,
    });
  }

  await batch.commit();

  return {
    trip: { id: tripRef.id, ...tripData },
    member: { id: memberRef.id, ...memberData },
  };
}

export async function findTripByCode(rawCode: string): Promise<Trip | null> {
  const code = rawCode.trim().toUpperCase();
  if (code.length !== 6) return null;

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const found = Object.values(demoDb.trips).find(
      (bundle) => bundle.trip.code.toUpperCase() === code,
    );
    return found ? found.trip : null;
  }

  await ensureAnonymousAuth();
  const snap = await getDocs(
    query(collection(db, 'trips'), where('code', '==', code), limit(1)),
  );
  if (snap.empty) return null;
  const docSnap = snap.docs[0];
  return { id: docSnap.id, ...(docSnap.data() as Omit<Trip, 'id'>) };
}

export async function joinTrip(tripId: string, input: JoinTripInput): Promise<Member> {
  const uid = await getCurrentUserUid();
  const now = Date.now();
  const cleanName = input.displayName.trim();
  const cleanUpi = input.upiId.trim();
  const cleanKitty = roundCurrency(Math.max(0, input.kittyContributed || 0));

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) throw new Error('Trip not found.');

    // Reuse existing member if same auth UID already joined
    const existing = bundle.members.find((m) => m.authUid === uid);
    if (existing) {
      return existing;
    }

    const member: Member = {
      id: makeLocalId('m'),
      displayName: cleanName,
      authUid: uid,
      upiId: cleanUpi,
      avatarColor: pickAvatarColor(bundle.members.length),
      isManaged: false,
      kittyContributed: cleanKitty,
      joinedAt: now,
    };
    bundle.members.push(member);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return member;
  }

  const membersSnap = await getDocs(collection(db, 'trips', tripId, 'members'));
  const existingDoc = membersSnap.docs.find((d) => d.data().authUid === uid);
  if (existingDoc) {
    return { id: existingDoc.id, ...(existingDoc.data() as Omit<Member, 'id'>) };
  }

  const memberData = {
    displayName: cleanName,
    authUid: uid,
    upiId: cleanUpi,
    avatarColor: pickAvatarColor(membersSnap.size),
    isManaged: false,
    kittyContributed: cleanKitty,
    joinedAt: now,
  };
  const ref = await addDoc(collection(db, 'trips', tripId, 'members'), memberData);
  return { id: ref.id, ...memberData };
}

export async function updateTrip(
  tripId: string,
  patch: Partial<
    Pick<Trip, 'name' | 'budget' | 'currency' | 'startDate' | 'endDate' | 'kittyHolderMemberId'>
  >,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.trip = { ...bundle.trip, ...patch };
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }
  await updateDoc(doc(db, 'trips', tripId), patch);
}

export async function updateMeetingPin(
  tripId: string,
  pin: MeetingPin | null,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.trip = { ...bundle.trip, meetingPin: pin };
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }
  await updateDoc(doc(db, 'trips', tripId), { meetingPin: pin });
}

export async function addMember(tripId: string, input: AddMemberInput): Promise<Member> {
  const uid = input.isManaged ? null : await getCurrentUserUid();
  const now = Date.now();
  const cleanName = input.displayName.trim();
  const cleanUpi = (input.upiId || '').trim();
  const cleanKitty = roundCurrency(Math.max(0, input.kittyContributed || 0));

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) throw new Error('Trip not found.');
    const member: Member = {
      id: makeLocalId('m'),
      displayName: cleanName,
      authUid: uid,
      upiId: cleanUpi,
      avatarColor: input.avatarColor || pickAvatarColor(bundle.members.length),
      isManaged: input.isManaged,
      kittyContributed: cleanKitty,
      joinedAt: now,
    };
    bundle.members.push(member);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return member;
  }

  const membersSnap = await getDocs(collection(db, 'trips', tripId, 'members'));
  const memberData = {
    displayName: cleanName,
    authUid: uid,
    upiId: cleanUpi,
    avatarColor: input.avatarColor || pickAvatarColor(membersSnap.size),
    isManaged: input.isManaged,
    kittyContributed: cleanKitty,
    joinedAt: now,
  };
  const ref = await addDoc(collection(db, 'trips', tripId, 'members'), memberData);
  return { id: ref.id, ...memberData };
}

export async function updateMember(
  tripId: string,
  memberId: string,
  patch: Partial<Pick<Member, 'displayName' | 'upiId' | 'kittyContributed' | 'avatarColor'>>,
): Promise<void> {
  const cleanPatch: typeof patch = { ...patch };
  if (cleanPatch.kittyContributed !== undefined) {
    cleanPatch.kittyContributed = roundCurrency(Math.max(0, cleanPatch.kittyContributed));
  }
  if (cleanPatch.displayName !== undefined) {
    cleanPatch.displayName = cleanPatch.displayName.trim();
  }
  if (cleanPatch.upiId !== undefined) {
    cleanPatch.upiId = cleanPatch.upiId.trim();
  }

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.members = bundle.members.map((m) =>
      m.id === memberId ? { ...m, ...cleanPatch } : m,
    );
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }

  await updateDoc(doc(db, 'trips', tripId, 'members', memberId), cleanPatch);
}

export async function removeMember(tripId: string, memberId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.members = bundle.members.filter((m) => m.id !== memberId);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }
  await deleteDoc(doc(db, 'trips', tripId, 'members', memberId));
}

export async function addExpense(tripId: string, input: ExpenseInput): Promise<Expense> {
  const uid = await getCurrentUserUid();
  const now = Date.now();
  const expenseData = {
    title: input.title.trim(),
    amount: roundCurrency(input.amount),
    category: input.category,
    paidByMemberId: input.paidByMemberId,
    splitType: input.splitType,
    splits: input.splits.map((s) => ({
      memberId: s.memberId,
      amount: roundCurrency(s.amount),
    })),
    notes: input.notes.trim(),
    spentAt: input.spentAt,
    createdBy: uid,
    updatedAt: now,
  };

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) throw new Error('Trip not found.');
    const expense: Expense = { id: makeLocalId('exp'), ...expenseData };
    bundle.expenses.push(expense);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return expense;
  }

  const ref = await addDoc(collection(db, 'trips', tripId, 'expenses'), expenseData);
  return { id: ref.id, ...expenseData };
}

export async function updateExpense(
  tripId: string,
  expenseId: string,
  input: ExpenseInput,
): Promise<void> {
  const now = Date.now();
  const patch = {
    title: input.title.trim(),
    amount: roundCurrency(input.amount),
    category: input.category,
    paidByMemberId: input.paidByMemberId,
    splitType: input.splitType,
    splits: input.splits.map((s) => ({
      memberId: s.memberId,
      amount: roundCurrency(s.amount),
    })),
    notes: input.notes.trim(),
    spentAt: input.spentAt,
    updatedAt: now,
  };

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.expenses = bundle.expenses.map((e) =>
      e.id === expenseId ? { ...e, ...patch } : e,
    );
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }

  await updateDoc(doc(db, 'trips', tripId, 'expenses', expenseId), patch);
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.expenses = bundle.expenses.filter((e) => e.id !== expenseId);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }
  await deleteDoc(doc(db, 'trips', tripId, 'expenses', expenseId));
}

export async function recordSettlement(
  tripId: string,
  input: SettlementInput,
): Promise<Settlement> {
  const uid = await getCurrentUserUid();
  const now = Date.now();
  const data = {
    fromMemberId: input.fromMemberId,
    toMemberId: input.toMemberId,
    amount: roundCurrency(input.amount),
    note: input.note.trim(),
    settledAt: now,
    createdBy: uid,
  };

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) throw new Error('Trip not found.');
    const settlement: Settlement = { id: makeLocalId('set'), ...data };
    bundle.settlements.push(settlement);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return settlement;
  }

  const ref = await addDoc(collection(db, 'trips', tripId, 'settlements'), data);
  return { id: ref.id, ...data };
}

export async function deleteSettlement(tripId: string, settlementId: string): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.settlements = bundle.settlements.filter((s) => s.id !== settlementId);
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }
  await deleteDoc(doc(db, 'trips', tripId, 'settlements', settlementId));
}

function normalizeTimestampMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

/**
 * Adds a single person's deposit into the Group Cash Box using writeBatch + increment()
 * (never runTransaction) so offline queuing keeps working seamlessly.
 */
export async function addKittyContribution(
  tripId: string,
  input: AddKittyContributionInput,
): Promise<KittyContribution> {
  const uid = await getCurrentUserUid();
  const amount = roundCurrency(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Please enter an amount greater than 0.');
  }
  const cleanNote = (input.note || '').trim().slice(0, 300);
  const now = Date.now();

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) throw new Error('Could not find this trip.');
    const entry: KittyContribution = {
      id: makeLocalId('kc'),
      memberId: input.memberId,
      amount,
      note: cleanNote,
      receivedByMemberId: input.receivedByMemberId ?? null,
      contributedAt: now,
      createdBy: uid,
    };
    bundle.kittyContributions = [entry, ...(bundle.kittyContributions || [])];
    bundle.members = bundle.members.map((m) =>
      m.id === input.memberId
        ? { ...m, kittyContributed: roundCurrency((m.kittyContributed || 0) + amount) }
        : m,
    );
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return entry;
  }

  try {
    const batch = writeBatch(db);
    const contribRef = doc(collection(db, 'trips', tripId, 'kittyContributions'));
    const memberRef = doc(db, 'trips', tripId, 'members', input.memberId);

    batch.set(contribRef, {
      memberId: input.memberId,
      amount,
      note: cleanNote,
      receivedByMemberId: input.receivedByMemberId ?? null,
      contributedAt: serverTimestamp(),
      createdBy: uid,
    });
    batch.update(memberRef, {
      kittyContributed: increment(amount),
    });

    await batch.commit();

    return {
      id: contribRef.id,
      memberId: input.memberId,
      amount,
      note: cleanNote,
      receivedByMemberId: input.receivedByMemberId ?? null,
      contributedAt: now,
      createdBy: uid,
    };
  } catch (err) {
    console.error('[TripSplit] addKittyContribution failed:', err);
    throw new Error('Could not save money to the cash box. Please check your connection and try again.');
  }
}

/**
 * Adds the same deposit amount for every checked friend in ONE atomic writeBatch.
 */
export async function addKittyContributionsForEveryone(
  tripId: string,
  input: AddKittyForEveryoneInput,
): Promise<KittyContribution[]> {
  const uid = await getCurrentUserUid();
  const amount = roundCurrency(input.amountPerPerson);
  const uniqueIds = Array.from(new Set(input.memberIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Pick at least one person.');
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Please enter an amount greater than 0.');
  }
  const cleanNote = (input.note || '').trim().slice(0, 300);
  const now = Date.now();

  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) throw new Error('Could not find this trip.');
    const created: KittyContribution[] = uniqueIds.map((memberId, idx) => ({
      id: makeLocalId(`kc${idx}`),
      memberId,
      amount,
      note: cleanNote,
      receivedByMemberId: input.receivedByMemberId ?? null,
      contributedAt: now + idx,
      createdBy: uid,
    }));
    bundle.kittyContributions = [...created.reverse(), ...(bundle.kittyContributions || [])];
    const idSet = new Set(uniqueIds);
    bundle.members = bundle.members.map((m) =>
      idSet.has(m.id)
        ? { ...m, kittyContributed: roundCurrency((m.kittyContributed || 0) + amount) }
        : m,
    );
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return created;
  }

  try {
    const batch = writeBatch(db);
    const created: KittyContribution[] = [];

    for (const memberId of uniqueIds) {
      const contribRef = doc(collection(db, 'trips', tripId, 'kittyContributions'));
      const memberRef = doc(db, 'trips', tripId, 'members', memberId);

      batch.set(contribRef, {
        memberId,
        amount,
        note: cleanNote,
        receivedByMemberId: input.receivedByMemberId ?? null,
        contributedAt: serverTimestamp(),
        createdBy: uid,
      });
      batch.update(memberRef, {
        kittyContributed: increment(amount),
      });

      created.push({
        id: contribRef.id,
        memberId,
        amount,
        note: cleanNote,
        receivedByMemberId: input.receivedByMemberId ?? null,
        contributedAt: now,
        createdBy: uid,
      });
    }

    await batch.commit();
    return created;
  } catch (err) {
    console.error('[TripSplit] addKittyContributionsForEveryone failed:', err);
    throw new Error('Could not save money for everyone. Please check your connection and try again.');
  }
}

/**
 * Deletes a cash-box contribution and atomically subtracts it from the member's total.
 */
export async function deleteKittyContribution(
  tripId: string,
  entry: KittyContribution,
): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    bundle.kittyContributions = (bundle.kittyContributions || []).filter((c) => c.id !== entry.id);
    bundle.members = bundle.members.map((m) =>
      m.id === entry.memberId
        ? {
            ...m,
            kittyContributed: roundCurrency(Math.max(0, (m.kittyContributed || 0) - entry.amount)),
          }
        : m,
    );
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }

  try {
    const batch = writeBatch(db);
    const contribRef = doc(db, 'trips', tripId, 'kittyContributions', entry.id);
    const memberRef = doc(db, 'trips', tripId, 'members', entry.memberId);

    batch.delete(contribRef);
    batch.update(memberRef, {
      kittyContributed: increment(-roundCurrency(entry.amount)),
    });

    await batch.commit();
  } catch (err) {
    console.error('[TripSplit] deleteKittyContribution failed:', err);
    throw new Error('Could not remove that money entry. Please try again.');
  }
}

export async function upsertCheckIn(tripId: string, checkIn: CheckIn): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    const demoDb = loadDemoDatabase();
    const bundle = demoDb.trips[tripId];
    if (!bundle) return;
    const idx = bundle.checkins.findIndex((c) => c.memberId === checkIn.memberId);
    if (idx >= 0) {
      bundle.checkins[idx] = checkIn;
    } else {
      bundle.checkins.push(checkIn);
    }
    saveDemoDatabase(demoDb);
    notifyDemo(tripId);
    return;
  }

  await setDoc(doc(db, 'trips', tripId, 'checkins', checkIn.memberId), {
    memberName: checkIn.memberName,
    avatarColor: checkIn.avatarColor,
    lat: checkIn.lat,
    lng: checkIn.lng,
    status: checkIn.status,
    note: checkIn.note,
    updatedAt: checkIn.updatedAt,
  });
}

function sortBundle(bundle: DemoTripBundle): TripDataSnapshot {
  return {
    trip: bundle.trip,
    members: [...bundle.members]
      .map((m) => ({ ...m, kittyContributed: roundCurrency(m.kittyContributed || 0) }))
      .sort((a, b) => a.joinedAt - b.joinedAt),
    expenses: [...bundle.expenses].sort((a, b) => b.spentAt - a.spentAt),
    settlements: [...bundle.settlements].sort((a, b) => b.settledAt - a.settledAt),
    checkins: [...bundle.checkins].sort((a, b) => b.updatedAt - a.updatedAt),
    kittyContributions: [...(bundle.kittyContributions || [])].sort(
      (a, b) => b.contributedAt - a.contributedAt,
    ),
    fromCache: false,
    hasPendingWrites: false,
  };
}

export function subscribeTripData(
  tripId: string,
  onUpdate: (snapshot: TripDataSnapshot) => void,
  onError: (err: Error) => void,
): () => void {
  if (!isFirebaseConfigured || !db) {
    const emit = () => {
      const demoDb = loadDemoDatabase();
      const bundle = demoDb.trips[tripId];
      if (!bundle) {
        onUpdate({
          trip: null,
          members: [],
          expenses: [],
          settlements: [],
          checkins: [],
          kittyContributions: [],
          fromCache: false,
          hasPendingWrites: false,
        });
        return;
      }
      onUpdate(sortBundle(bundle));
    };

    let set = demoListeners.get(tripId);
    if (!set) {
      set = new Set();
      demoListeners.set(tripId, set);
    }
    set.add(emit);
    emit();

    return () => {
      set?.delete(emit);
    };
  }

  const state: TripDataSnapshot = {
    trip: null,
    members: [],
    expenses: [],
    settlements: [],
    checkins: [],
    kittyContributions: [],
    fromCache: false,
    hasPendingWrites: false,
  };

  const metaFlags = new Map<string, { fromCache: boolean; pending: boolean }>();
  const emit = () => {
    let fromCache = false;
    let hasPendingWrites = false;
    for (const f of metaFlags.values()) {
      if (f.fromCache) fromCache = true;
      if (f.pending) hasPendingWrites = true;
    }
    onUpdate({
      ...state,
      members: [...state.members],
      expenses: [...state.expenses],
      settlements: [...state.settlements],
      checkins: [...state.checkins],
      kittyContributions: [...state.kittyContributions],
      fromCache,
      hasPendingWrites,
    });
  };

  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'trips', tripId),
      { includeMetadataChanges: true },
      (snap) => {
        metaFlags.set('trip', {
          fromCache: snap.metadata.fromCache,
          pending: snap.metadata.hasPendingWrites,
        });
        state.trip = snap.exists()
          ? { id: snap.id, ...(snap.data() as Omit<Trip, 'id'>) }
          : null;
        emit();
      },
      (err) => onError(err),
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'trips', tripId, 'members'),
      { includeMetadataChanges: true },
      (snap) => {
        metaFlags.set('members', {
          fromCache: snap.metadata.fromCache,
          pending: snap.metadata.hasPendingWrites,
        });
        state.members = snap.docs
          .map((d) => {
            const raw = d.data() as Omit<Member, 'id'>;
            return {
              id: d.id,
              ...raw,
              kittyContributed: roundCurrency(raw.kittyContributed || 0),
            };
          })
          .sort((a, b) => a.joinedAt - b.joinedAt);
        emit();
      },
      (err) => onError(err),
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'trips', tripId, 'expenses'),
      { includeMetadataChanges: true },
      (snap) => {
        metaFlags.set('expenses', {
          fromCache: snap.metadata.fromCache,
          pending: snap.metadata.hasPendingWrites,
        });
        state.expenses = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
          .sort((a, b) => b.spentAt - a.spentAt);
        emit();
      },
      (err) => onError(err),
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'trips', tripId, 'settlements'),
      { includeMetadataChanges: true },
      (snap) => {
        metaFlags.set('settlements', {
          fromCache: snap.metadata.fromCache,
          pending: snap.metadata.hasPendingWrites,
        });
        state.settlements = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Settlement, 'id'>) }))
          .sort((a, b) => b.settledAt - a.settledAt);
        emit();
      },
      (err) => onError(err),
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'trips', tripId, 'checkins'),
      { includeMetadataChanges: true },
      (snap) => {
        metaFlags.set('checkins', {
          fromCache: snap.metadata.fromCache,
          pending: snap.metadata.hasPendingWrites,
        });
        state.checkins = snap.docs
          .map((d) => ({ memberId: d.id, ...(d.data() as Omit<CheckIn, 'memberId'>) }))
          .sort((a, b) => b.updatedAt - a.updatedAt);
        emit();
      },
      (err) => onError(err),
    ),
  );

  unsubs.push(
    onSnapshot(
      collection(db, 'trips', tripId, 'kittyContributions'),
      { includeMetadataChanges: true },
      (snap) => {
        metaFlags.set('kittyContributions', {
          fromCache: snap.metadata.fromCache,
          pending: snap.metadata.hasPendingWrites,
        });
        state.kittyContributions = snap.docs
          .map((d) => {
            const raw = d.data();
            return {
              id: d.id,
              memberId: String(raw.memberId || ''),
              amount: roundCurrency(Number(raw.amount) || 0),
              note: typeof raw.note === 'string' ? raw.note : '',
              receivedByMemberId:
                typeof raw.receivedByMemberId === 'string' ? raw.receivedByMemberId : null,
              contributedAt: normalizeTimestampMs(raw.contributedAt),
              createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : '',
            } as KittyContribution;
          })
          .sort((a, b) => b.contributedAt - a.contributedAt);
        emit();
      },
      (err) => {
        console.error('[TripSplit] kittyContributions listener error:', err);
        onError(new Error('Could not load cash box history.'));
      },
    ),
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}
