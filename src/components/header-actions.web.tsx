import { Stack } from 'expo-router';

import { InlineHeaderButtons } from './header-buttons';
import type { HeaderActionsProps } from './header-actions.types';

export type { HeaderItem, MenuItem } from './header-actions.types';
export { InlineHeaderButtons } from './header-buttons';

/** Browser preview stand-in for the native toolbar buttons and pull-down menus. */
export function HeaderActions({ left, right }: HeaderActionsProps) {
  return (
    <>
      {left?.length ? (
        <Stack.Toolbar placement="left" asChild>
          <InlineHeaderButtons items={left} side="left" />
        </Stack.Toolbar>
      ) : null}
      {right?.length ? (
        <Stack.Toolbar placement="right" asChild>
          <InlineHeaderButtons items={right} />
        </Stack.Toolbar>
      ) : null}
    </>
  );
}
