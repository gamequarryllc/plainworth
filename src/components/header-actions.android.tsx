import { Stack } from 'expo-router';

import { InlineHeaderButtons } from './header-buttons';
import type { HeaderActionsProps } from './header-actions.types';

export type { HeaderItem, MenuItem } from './header-actions.types';
export { InlineHeaderButtons } from './header-buttons';

/**
 * Android's top bar buttons. The native toolbar items (Stack.Toolbar) are iOS
 * only, so the same buttons and menus are drawn by the app and handed to the
 * bar as its left and right parts. A left button takes the back arrow's place,
 * as on iOS, where those pages are sheets with Cancel at the top left.
 */
export function HeaderActions({ left, right }: HeaderActionsProps) {
  return (
    <Stack.Screen
      options={{
        headerLeft: left?.length ? () => <InlineHeaderButtons items={left} side="left" /> : undefined,
        headerRight: right?.length ? () => <InlineHeaderButtons items={right} /> : undefined,
      }}
    />
  );
}
