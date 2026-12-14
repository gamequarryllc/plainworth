import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

import { useColors } from '@/theme';

type Options = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

/**
 * Shared look for every stack: native headers, minimal back button, grouped background.
 * The top bar looks solid and stays put: nothing shows through it as the page
 * scrolls (owner, Dec 12). iOS keeps its usual layout (the page runs under the
 * bar); Screen covers that strip with the page's color (see TopCover).
 */
export function useStackOptions(): Options {
  const c = useColors();
  return {
    contentStyle: { backgroundColor: c.background },
    headerBackButtonDisplayMode: 'minimal',
    headerTintColor: c.tint,
    headerTitleStyle: { color: c.text },
    headerLargeTitleShadowVisible: false,
    headerShadowVisible: false,
    // No blur under the bar: Screen lays the page's own color behind it instead.
    scrollEdgeEffects: { top: 'hidden' },
  };
}
