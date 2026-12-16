import { useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent } from 'react-native';

import { layout } from '@/theme';

/**
 * How wide a block actually is, for things that size themselves from it (big
 * amounts, table columns). Measured, because on an iPad a sheet or a page
 * column is narrower than the window. Until the first layout it's a guess:
 * the window, but no wider than a page's column.
 */
export function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const window = useWindowDimensions().width;
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? Math.min(window, layout.readable);
  return [width, (e) => setMeasured(Math.round(e.nativeEvent.layout.width))];
}
