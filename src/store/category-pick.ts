import { create } from 'zustand';

/**
 * Hands the category picked on the Category sheet back to the account form
 * that opened it. The form takes it and clears it.
 */
export const useCategoryPick = create<{ picked: string | null }>(() => ({ picked: null }));

export function pickCategory(id: string) {
  useCategoryPick.setState({ picked: id });
}
