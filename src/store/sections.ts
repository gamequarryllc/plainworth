import { create } from 'zustand';

import { storage } from '@/lib/storage';
import { STORE_SHOTS } from '@/lib/store-shots';
import type { Data } from '@/lib/types';

import { currentData } from './index';

/**
 * Which tabs show on this phone: Net Worth, Spending and Insights. Hiding one
 * only takes its tab away; its data stays and comes back with it. Kept apart
 * from the app's data, so it's never part of a backup or a sync.
 */
export interface Sections {
  networth: boolean;
  spending: boolean;
  insights: boolean;
  /** False until the first-open question has been answered (or skipped). */
  asked: boolean;
}

export type Section = 'networth' | 'spending' | 'insights';

const KEY = 'plainworth.sections';

const ALL: Sections = { networth: true, spending: true, insights: true, asked: true };

function hasNetWorth(data: Data): boolean {
  return data.accounts.length > 0;
}

function hasSpending(data: Data): boolean {
  return Object.values(data.spend).some((month) => Object.keys(month).length > 0);
}

/** Never leaves the app without Net Worth or Spending. */
export function normalizeSections(s: Partial<Sections>): Sections {
  const out = { ...ALL, ...s };
  if (!out.networth && !out.spending) out.networth = true;
  return out;
}

function readSections(): Sections {
  if (STORE_SHOTS) return ALL;
  let saved: string | null;
  try {
    saved = storage.read(KEY);
  } catch {
    return ALL;
  }
  if (saved != null) {
    try {
      return normalizeSections(JSON.parse(saved) as Partial<Sections>);
    } catch {
      return ALL;
    }
  }
  // Someone already using Plainworth keeps every tab and is never asked.
  // A fresh install starts with Net Worth and Insights, and asks once.
  const data = currentData();
  const first: Sections =
    hasNetWorth(data) || hasSpending(data) ? ALL : { networth: true, spending: false, insights: true, asked: false };
  save(first);
  return first;
}

function save(s: Sections) {
  storage.write(KEY, JSON.stringify(s)).catch(() => {});
}

const useSectionsStore = create<Sections>(() => readSections());

export function useSections(): Sections {
  return useSectionsStore();
}

export function useShown(section: Section): boolean {
  return useSectionsStore((s) => s[section]);
}

export function getSections(): Sections {
  return useSectionsStore.getState();
}

export function setSections(patch: Partial<Sections>) {
  const next = normalizeSections({ ...useSectionsStore.getState(), ...patch });
  useSectionsStore.setState(next);
  save(next);
}

/** After a restore: any part with data in the backup shows again, so nothing restored is out of sight. */
export function showSectionsWithData(data: Data) {
  const patch: Partial<Sections> = {};
  if (hasNetWorth(data)) patch.networth = true;
  if (hasSpending(data)) patch.spending = true;
  if (Object.keys(patch).length) setSections(patch);
}

/** Asks the first-open question again (development only). */
export function resetSectionsQuestion() {
  setSections({ asked: false });
}
