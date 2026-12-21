import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { layout } from '@/theme';

import { Text } from './text';

/**
 * The top of an Insights page: what it all adds up to, big, with a short
 * colored line or two beside it, then the summary figures under it. Sits on
 * the page itself, not in a card, so it reads as the page's headline.
 */
export function PageSummary({
  label,
  value,
  parts,
  children,
}: {
  label: string;
  value: string;
  /** Short pieces under the number, split by a dot, like "+$2,140 in December · +$31,800 this year". */
  parts: { text: string; color?: 'up' | 'down' | 'text' | 'secondary' }[];
  children?: ReactNode;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Text variant="footnote" weight="600" color="secondary" style={styles.label}>
          {label.toUpperCase()}
        </Text>
        <Text rounded tabular numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={styles.value}>
          {value}
        </Text>
        {parts.length ? (
          <Text variant="subheadline" color="secondary" numberOfLines={2}>
            {parts.map((p, i) => (
              <Text key={i} variant="subheadline" color={p.color ?? 'secondary'}>
                {i > 0 ? <Text variant="subheadline" color="secondary">{'  ·  '}</Text> : null}
                {p.text}
              </Text>
            ))}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 12,
  },
  top: {
    paddingHorizontal: layout.margin + 4,
    paddingBottom: 10,
  },
  label: {
    letterSpacing: 0.4,
  },
  value: {
    fontSize: 40,
    lineHeight: 48,
    fontWeight: '700',
  },
});
