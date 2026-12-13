import type { SFSymbol } from 'sf-symbols-typescript';

export interface ViewOption<K extends string> {
  key: K;
  title: string;
  icon: SFSymbol;
}

export interface ViewMenuProps<K extends string> {
  /** The menu's heading, and what VoiceOver calls the button. */
  title: string;
  options: readonly ViewOption<K>[];
  value: K;
  onChange: (key: K) => void;
}
