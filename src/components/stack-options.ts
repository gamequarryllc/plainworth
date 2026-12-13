import type { ComponentProps } from 'react';
import type { Stack } from 'expo-router';

import { useColors } from '@/theme';

type Options = NonNullable<ComponentProps<typeof Stack>['screenOptions']>;

/**
 * Shared look for every stack: native headers, minimal back button, grouped background.
 * The top bar is solid in the page's color and stays put: nothing shows through
 * it as the page scrolls (Alex, Dec 12). It keeps iOS's layout, with the page
 * running under the bar, so only its look changes.
 */
export function useStackOptions(): Options {
  const c = useColors();
  return {
    contentStyle: { backgroundColor: c.background },
    headerBackButtonDisplayMode: 'minimal',
    headerTintColor: c.tint,
    headerTitleStyle: { color: c.text },
    headerLargeTitleStyle: { color: c.text },
    headerLargeTitleShadowVisible: false,
    headerTransparent: true,
    headerStyle: { backgroundColor: c.background },
    headerLargeStyle: { backgroundColor: c.background },
    headerShadowVisible: false,
    scrollEdgeEffects: { top: 'hidden' },
  };
}
