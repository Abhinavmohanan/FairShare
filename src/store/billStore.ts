import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import {
  DiscountSplitMode,
  ExtractedItem,
  PayerMode,
  Person,
  RoundingStep,
  SavedBill,
  SavedGroup,
  ShareSnapshot,
  TipSplitMode,
} from '@/types';
import { distributeQuantityByWeights } from '@/utils';

interface BillStore {
  // Active bill state
  merchantName: string;
  billDate: string;
  receiptImage: string | null;
  receiptTotal: number | null;
  people: Person[];
  items: ExtractedItem[];
  shares: number[][];
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  discountAmount: number;
  discountSplitMode: DiscountSplitMode;
  discountParticipantIds: string[];
  tipSplitMode: TipSplitMode;
  payerMode: PayerMode;
  paidByPersonId: string | null;
  payerAmounts: Record<string, number>;
  upiId: string;
  roundToNearest: RoundingStep;

  // Persistent presets & history
  savedGroups: SavedGroup[];
  billHistory: SavedBill[];

  // Actions
  setBillMetadata: (meta: {
    merchantName?: string;
    billDate?: string;
    receiptTotal?: number | null;
    taxAmount?: number;
    serviceCharge?: number;
    tipAmount?: number;
    discountAmount?: number;
  }) => void;
  setReceiptImage: (dataUrl: string | null) => void;
  addPerson: (name: string) => void;
  addPeopleBatch: (names: string[]) => void;
  removePerson: (personId: string) => void;
  setItems: (items: ExtractedItem[]) => void;
  updateShare: (itemIndex: number, personIndex: number, share: number) => void;
  splitItemEqually: (itemIndex: number, personIndices: number[]) => void;
  setItemRatioShares: (itemIndex: number, weights: number[]) => void;
  splitAllItemsEqually: () => void;
  clearAllShares: () => void;
  setTaxAmount: (amount: number) => void;
  setServiceCharge: (amount: number) => void;
  setTipAmount: (amount: number) => void;
  setDiscountAmount: (amount: number) => void;
  setDiscountSplitMode: (mode: DiscountSplitMode) => void;
  toggleDiscountParticipant: (personId: string) => void;
  clearDiscountParticipants: () => void;
  setTipSplitMode: (mode: TipSplitMode) => void;
  setPayerMode: (mode: PayerMode) => void;
  setPaidByPersonId: (personId: string | null) => void;
  setPayerAmount: (personId: string, amount: number) => void;
  setUpiId: (upiId: string) => void;
  setRoundToNearest: (step: RoundingStep) => void;
  reset: () => void;

  // Group presets & bill history actions
  saveCurrentGroup: (groupName: string) => void;
  loadSavedGroup: (groupId: string) => void;
  deleteSavedGroup: (groupId: string) => void;
  saveCurrentBillToHistory: () => string;
  loadBillFromHistory: (billId: string) => void;
  duplicateBillFromHistory: (billId: string) => void;
  deleteBillFromHistory: (billId: string) => void;
  importShareSnapshot: (snapshot: ShareSnapshot) => void;

  // Computed getters
  getPersonSubtotal: (personIndex: number) => number;
  getTotalSubtotal: () => number;
  getUnassignedQuantity: (itemIndex: number) => number;
  isAllItemsAssigned: () => boolean;
}

const initialActiveState = {
  merchantName: '',
  billDate: '',
  receiptImage: null as string | null,
  receiptTotal: null as number | null,
  people: [] as Person[],
  items: [] as ExtractedItem[],
  shares: [] as number[][],
  taxAmount: 0,
  serviceCharge: 0,
  tipAmount: 0,
  discountAmount: 0,
  discountSplitMode: 'proportional' as DiscountSplitMode,
  discountParticipantIds: [] as string[],
  tipSplitMode: 'proportional' as TipSplitMode,
  payerMode: 'single' as PayerMode,
  paidByPersonId: null as string | null,
  payerAmounts: {} as Record<string, number>,
  upiId: '',
  roundToNearest: 0 as RoundingStep,
};

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export const useBillStore = create<BillStore>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialActiveState,
        savedGroups: [],
        billHistory: [],

        setBillMetadata: (meta) =>
          set((state) => ({
            merchantName: meta.merchantName !== undefined ? meta.merchantName : state.merchantName,
            billDate: meta.billDate !== undefined ? meta.billDate : state.billDate,
            receiptTotal:
              meta.receiptTotal !== undefined ? meta.receiptTotal : state.receiptTotal,
            taxAmount:
              meta.taxAmount !== undefined ? Math.max(0, meta.taxAmount) : state.taxAmount,
            serviceCharge:
              meta.serviceCharge !== undefined
                ? Math.max(0, meta.serviceCharge)
                : state.serviceCharge,
            tipAmount:
              meta.tipAmount !== undefined ? Math.max(0, meta.tipAmount) : state.tipAmount,
            discountAmount:
              meta.discountAmount !== undefined
                ? Math.max(0, meta.discountAmount)
                : state.discountAmount,
          })),

        setReceiptImage: (dataUrl) => set({ receiptImage: dataUrl }),

        addPerson: (name: string) => {
          const trimmed = name.trim();
          if (!trimmed) return;
          set((state) => {
            if (state.people.some((p) => p.name.toLowerCase() === trimmed.toLowerCase())) {
              return state;
            }
            const newPerson: Person = { id: makeId(), name: trimmed };
            const newPeople = [...state.people, newPerson];
            const newShares = state.shares.map((itemShares) => [...itemShares, 0]);
            return {
              people: newPeople,
              shares: newShares,
              paidByPersonId: state.paidByPersonId ?? newPerson.id,
            };
          });
        },

        addPeopleBatch: (names: string[]) => {
          set((state) => {
            const existingLower = new Set(state.people.map((p) => p.name.toLowerCase()));
            const additions: Person[] = [];
            for (const raw of names) {
              const trimmed = raw.trim();
              if (!trimmed) continue;
              if (existingLower.has(trimmed.toLowerCase())) continue;
              existingLower.add(trimmed.toLowerCase());
              additions.push({ id: makeId(), name: trimmed });
            }
            if (additions.length === 0) return state;

            const newPeople = [...state.people, ...additions];
            const newShares = state.shares.map((row) => [
              ...row,
              ...new Array(additions.length).fill(0),
            ]);
            return {
              people: newPeople,
              shares: newShares,
              paidByPersonId: state.paidByPersonId ?? newPeople[0]?.id ?? null,
            };
          });
        },

        removePerson: (personId: string) => {
          set((state) => {
            const personIndex = state.people.findIndex((p) => p.id === personId);
            if (personIndex === -1) return state;

            const newPeople = state.people.filter((p) => p.id !== personId);
            const newShares = state.shares.map((itemShares) =>
              itemShares.filter((_, index) => index !== personIndex)
            );
            const nextPayer =
              state.paidByPersonId === personId
                ? newPeople[0]?.id ?? null
                : state.paidByPersonId;
            const nextAmounts = { ...state.payerAmounts };
            delete nextAmounts[personId];

            return {
              people: newPeople,
              shares: newShares,
              paidByPersonId: nextPayer,
              payerAmounts: nextAmounts,
              discountParticipantIds: state.discountParticipantIds.filter(
                (id) => id !== personId
              ),
            };
          });
        },

        setItems: (items: ExtractedItem[]) => {
          set((state) => {
            const newShares = items.map((_, idx) => {
              const prevRow = state.shares[idx];
              if (prevRow && prevRow.length === state.people.length) {
                return [...prevRow];
              }
              return new Array(state.people.length).fill(0);
            });

            return { items, shares: newShares };
          });
        },

        updateShare: (itemIndex: number, personIndex: number, share: number) => {
          set((state) => {
            const newShares = state.shares.map((row) => [...row]);
            if (!newShares[itemIndex]) {
              newShares[itemIndex] = new Array(state.people.length).fill(0);
            }
            newShares[itemIndex][personIndex] = Math.max(0, Math.round(share * 100) / 100);
            return { shares: newShares };
          });
        },

        splitItemEqually: (itemIndex: number, personIndices: number[]) => {
          set((state) => {
            const item = state.items[itemIndex];
            if (!item || state.people.length === 0) return state;
            const indexSet = new Set(personIndices);
            const weights = state.people.map((_, idx) => (indexSet.has(idx) ? 1 : 0));
            const distributed = distributeQuantityByWeights(item.quantity, weights);
            const newShares = state.shares.map((row) => [...row]);
            newShares[itemIndex] = distributed;
            return { shares: newShares };
          });
        },

        setItemRatioShares: (itemIndex: number, weights: number[]) => {
          set((state) => {
            const item = state.items[itemIndex];
            if (!item || state.people.length === 0) return state;
            const distributed = distributeQuantityByWeights(item.quantity, weights);
            const newShares = state.shares.map((row) => [...row]);
            newShares[itemIndex] = distributed;
            return { shares: newShares };
          });
        },

        splitAllItemsEqually: () => {
          set((state) => {
            if (state.people.length === 0) return state;
            const weights = new Array(state.people.length).fill(1);
            const newShares = state.items.map((item) =>
              distributeQuantityByWeights(item.quantity, weights)
            );
            return { shares: newShares };
          });
        },

        clearAllShares: () => {
          set((state) => ({
            shares: state.items.map(() => new Array(state.people.length).fill(0)),
          }));
        },

        setTaxAmount: (amount: number) => set({ taxAmount: Math.max(0, amount) }),
        setServiceCharge: (amount: number) => set({ serviceCharge: Math.max(0, amount) }),
        setTipAmount: (amount: number) => set({ tipAmount: Math.max(0, amount) }),
        setDiscountAmount: (amount: number) => set({ discountAmount: Math.max(0, amount) }),
        setDiscountSplitMode: (mode: DiscountSplitMode) => set({ discountSplitMode: mode }),
        toggleDiscountParticipant: (personId: string) =>
          set((state) => {
            const exists = state.discountParticipantIds.includes(personId);
            const next = exists
              ? state.discountParticipantIds.filter((id) => id !== personId)
              : [...state.discountParticipantIds, personId];
            return { discountParticipantIds: next };
          }),
        clearDiscountParticipants: () => set({ discountParticipantIds: [] }),
        setTipSplitMode: (mode: TipSplitMode) => set({ tipSplitMode: mode }),
        setPayerMode: (mode: PayerMode) => set({ payerMode: mode }),
        setPaidByPersonId: (personId: string | null) => set({ paidByPersonId: personId }),
        setPayerAmount: (personId: string, amount: number) =>
          set((state) => ({
            payerAmounts: {
              ...state.payerAmounts,
              [personId]: Math.max(0, Math.round(amount * 100) / 100),
            },
          })),
        setUpiId: (upiId: string) => set({ upiId }),
        setRoundToNearest: (step: RoundingStep) => set({ roundToNearest: step }),

        reset: () =>
          set({
            ...initialActiveState,
            billDate: new Date().toISOString().split('T')[0],
          }),

        saveCurrentGroup: (groupName: string) => {
          const trimmed = groupName.trim();
          const { people, savedGroups } = get();
          if (!trimmed || people.length === 0) return;

          const group: SavedGroup = {
            id: makeId(),
            name: trimmed,
            memberNames: people.map((p) => p.name),
            createdAt: new Date().toISOString(),
          };
          set({ savedGroups: [group, ...savedGroups].slice(0, 12) });
        },

        loadSavedGroup: (groupId: string) => {
          const group = get().savedGroups.find((g) => g.id === groupId);
          if (!group) return;
          get().addPeopleBatch(group.memberNames);
        },

        deleteSavedGroup: (groupId: string) => {
          set((state) => ({
            savedGroups: state.savedGroups.filter((g) => g.id !== groupId),
          }));
        },

        saveCurrentBillToHistory: () => {
          const state = get();
          const id = makeId();
          const entry: SavedBill = {
            id,
            merchantName: state.merchantName.trim() || 'Untitled Bill',
            billDate: state.billDate || new Date().toISOString().split('T')[0],
            savedAt: new Date().toISOString(),
            items: state.items,
            people: state.people,
            shares: state.shares,
            taxAmount: state.taxAmount,
            serviceCharge: state.serviceCharge,
            tipAmount: state.tipAmount,
            discountAmount: state.discountAmount,
            discountSplitMode: state.discountSplitMode,
            discountParticipantIds: state.discountParticipantIds,
            receiptTotal: state.receiptTotal,
            tipSplitMode: state.tipSplitMode,
            payerMode: state.payerMode,
            paidByPersonId: state.paidByPersonId,
            payerAmounts: state.payerAmounts,
            upiId: state.upiId,
            roundToNearest: state.roundToNearest,
          };
          set({
            billHistory: [entry, ...state.billHistory].slice(0, 20),
          });
          return id;
        },

        loadBillFromHistory: (billId: string) => {
          const entry = get().billHistory.find((b) => b.id === billId);
          if (!entry) return;
          set({
            merchantName: entry.merchantName,
            billDate: entry.billDate,
            receiptImage: null,
            receiptTotal: entry.receiptTotal,
            items: entry.items,
            people: entry.people,
            shares: entry.shares,
            taxAmount: entry.taxAmount,
            serviceCharge: entry.serviceCharge,
            tipAmount: entry.tipAmount,
            discountAmount: entry.discountAmount,
            discountSplitMode: entry.discountSplitMode || 'proportional',
            discountParticipantIds: entry.discountParticipantIds || [],
            tipSplitMode: entry.tipSplitMode,
            payerMode: entry.payerMode || 'single',
            paidByPersonId: entry.paidByPersonId,
            payerAmounts: entry.payerAmounts || {},
            upiId: entry.upiId,
            roundToNearest: entry.roundToNearest,
          });
        },

        duplicateBillFromHistory: (billId: string) => {
          const entry = get().billHistory.find((b) => b.id === billId);
          if (!entry) return;
          set({
            merchantName: `${entry.merchantName} (Copy)`,
            billDate: new Date().toISOString().split('T')[0],
            receiptImage: null,
            receiptTotal: entry.receiptTotal,
            items: entry.items.map((i) => ({ ...i })),
            people: entry.people.map((p) => ({ ...p })),
            shares: entry.shares.map((r) => [...r]),
            taxAmount: entry.taxAmount,
            serviceCharge: entry.serviceCharge,
            tipAmount: entry.tipAmount,
            discountAmount: entry.discountAmount,
            discountSplitMode: entry.discountSplitMode || 'proportional',
            discountParticipantIds: entry.discountParticipantIds || [],
            tipSplitMode: entry.tipSplitMode,
            payerMode: entry.payerMode || 'single',
            paidByPersonId: entry.paidByPersonId,
            payerAmounts: { ...(entry.payerAmounts || {}) },
            upiId: entry.upiId,
            roundToNearest: entry.roundToNearest,
          });
        },

        deleteBillFromHistory: (billId: string) => {
          set((state) => ({
            billHistory: state.billHistory.filter((b) => b.id !== billId),
          }));
        },

        importShareSnapshot: (snapshot: ShareSnapshot) => {
          set({
            merchantName: snapshot.merchantName || '',
            billDate: snapshot.billDate || '',
            receiptImage: null,
            receiptTotal: snapshot.receiptTotal ?? null,
            items: snapshot.items || [],
            people: snapshot.people || [],
            shares: snapshot.shares || [],
            taxAmount: snapshot.taxAmount || 0,
            serviceCharge: snapshot.serviceCharge || 0,
            tipAmount: snapshot.tipAmount || 0,
            discountAmount: snapshot.discountAmount || 0,
            discountSplitMode: snapshot.discountSplitMode || 'proportional',
            discountParticipantIds: snapshot.discountParticipantIds || [],
            tipSplitMode: snapshot.tipSplitMode || 'proportional',
            payerMode: snapshot.payerMode || 'single',
            paidByPersonId: snapshot.paidByPersonId ?? null,
            payerAmounts: snapshot.payerAmounts || {},
            upiId: snapshot.upiId || '',
            roundToNearest: snapshot.roundToNearest || 0,
          });
        },

        getPersonSubtotal: (personIndex: number) => {
          const { items, shares } = get();
          return items.reduce((total, item, itemIndex) => {
            const personShare = shares[itemIndex]?.[personIndex] || 0;
            return total + personShare * item.unit_price;
          }, 0);
        },

        getTotalSubtotal: () => {
          const { people } = get();
          return people.reduce((total, _, personIndex) => {
            return total + get().getPersonSubtotal(personIndex);
          }, 0);
        },

        getUnassignedQuantity: (itemIndex: number) => {
          const { items, shares } = get();
          const item = items[itemIndex];
          if (!item) return 0;
          const assignedQuantity =
            shares[itemIndex]?.reduce((sum, share) => sum + share, 0) || 0;
          return Math.round((item.quantity - assignedQuantity) * 100) / 100;
        },

        isAllItemsAssigned: () => {
          const { items } = get();
          if (items.length === 0) return false;
          return items.every((_, itemIndex) => {
            return Math.abs(get().getUnassignedQuantity(itemIndex)) < 0.01;
          });
        },
      }),
      {
        name: 'fairshare-bill-store-v2',
        partialize: (state) => ({
          merchantName: state.merchantName,
          billDate: state.billDate,
          receiptImage: state.receiptImage,
          receiptTotal: state.receiptTotal,
          people: state.people,
          items: state.items,
          shares: state.shares,
          taxAmount: state.taxAmount,
          serviceCharge: state.serviceCharge,
          tipAmount: state.tipAmount,
          discountAmount: state.discountAmount,
          discountSplitMode: state.discountSplitMode,
          discountParticipantIds: state.discountParticipantIds,
          tipSplitMode: state.tipSplitMode,
          payerMode: state.payerMode,
          paidByPersonId: state.paidByPersonId,
          payerAmounts: state.payerAmounts,
          upiId: state.upiId,
          roundToNearest: state.roundToNearest,
          savedGroups: state.savedGroups,
          billHistory: state.billHistory,
        }),
      }
    )
  )
);
