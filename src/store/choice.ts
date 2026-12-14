import { create } from 'zustand';

/** One "pick from a list" question waiting for an answer (Android; see ChoiceDialog). */
export type ChoiceRequest = {
  title: string;
  message?: string;
  options: { label: string; destructive?: boolean }[];
  resolve: (index: number | null) => void;
};

export const useChoice = create<{ request: ChoiceRequest | null }>(() => ({ request: null }));

/** Ask, and wait for the tap. A question still open is answered Cancel first. */
export function askChoice(opts: Omit<ChoiceRequest, 'resolve'>): Promise<number | null> {
  useChoice.getState().request?.resolve(null);
  return new Promise((resolve) => {
    useChoice.setState({
      request: {
        ...opts,
        resolve: (i) => {
          useChoice.setState({ request: null });
          resolve(i);
        },
      },
    });
  });
}
