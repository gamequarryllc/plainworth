import { Children, createContext, Fragment, isValidElement, useContext, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { layout } from '@/theme';

/**
 * What the page around a component knows about its width (set by Screen).
 * `wide`: the page is wider than its content column (an iPad, an unfolded
 * phone), so square edge-to-edge cards become rounded boxes floating in the
 * column, like the account rows. `columns`: the page asked for cards side by
 * side and there's room for two.
 */
export const WideContext = createContext({ wide: false, columns: false });

export function useWide() {
  return useContext(WideContext);
}

/** Inset from the column's edges, the same as the account rows. */
const INSET = 10;

/**
 * The look every edge-to-edge card (lists, Insights cards, tables) takes on a
 * wide page: inset, rounded, outlined on all four sides. Nothing on a phone.
 */
export function useCardShape() {
  return useWide().wide ? styles.shape : null;
}

/**
 * Cards one under the other, or in two columns when the page has room. The
 * first `lead` cards keep the full width (a headline). Cards go left, right,
 * left, right, so the order still reads across and down.
 */
export function CardGrid({ children, lead = 0 }: { children: ReactNode; lead?: number }) {
  const { columns } = useWide();
  if (!columns) return <>{children}</>;
  const cards = flatten(children);
  const top = cards.slice(0, lead);
  const rest = cards.slice(lead);
  return (
    <>
      {top}
      <View style={styles.columns}>
        <View style={styles.column}>{rest.filter((_, i) => i % 2 === 0)}</View>
        <View style={styles.column}>{rest.filter((_, i) => i % 2 === 1)}</View>
      </View>
    </>
  );
}

/** Children with fragments opened up and nothing-to-show left out. */
function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((child) =>
    isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment
      ? flatten(child.props.children)
      : [child],
  );
}

const styles = StyleSheet.create({
  shape: {
    marginHorizontal: INSET,
    borderRadius: 12,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
});

export const WIDE_MAX = layout.readable;
