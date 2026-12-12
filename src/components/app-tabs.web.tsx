import { useGlobalSearchParams } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui';
import { Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Welcome } from '@/components/welcome';
import { STORE_SHOTS } from '@/lib/store-shots';
import { useSections } from '@/store/sections';
import { useColors } from '@/theme';

import { Icon } from './icon';
import { Text } from './text';

/** Browser preview stand-in for the iOS tab bar. */
export default function AppTabs() {
  const shown = useSections();
  // Screenshot builds only: plainworth:///?welcome=2 shows that page of the first-open pages.
  const params = useGlobalSearchParams<{ welcome?: string; pick?: string }>();
  const shot = STORE_SHOTS ? params : {};
  const visible = [shown.networth, shown.spending, shown.insights].filter(Boolean).length;
  if (!shown.asked || shot.welcome != null)
    return <Welcome key={shot.welcome} start={Number(shot.welcome) || 0} picked={shot.pick != null} />;
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <Bar style={visible < 2 ? { display: 'none' } : undefined}>
        <TabTrigger name="networth" href="/" asChild>
          <TabButton icon="chart.line.uptrend.xyaxis" hidden={!shown.networth}>Net Worth</TabButton>
        </TabTrigger>
        <TabTrigger name="spending" href="/spending" asChild>
          <TabButton icon="creditcard" hidden={!shown.spending}>Spending</TabButton>
        </TabTrigger>
        <TabTrigger name="insights" href="/insights" asChild>
          <TabButton icon="chart.pie" hidden={!shown.insights}>Insights</TabButton>
        </TabTrigger>
        </Bar>
      </TabList>
    </Tabs>
  );
}

function Bar({ style, ...props }: TabListProps) {
  const c = useColors();
  return <View {...props} style={[styles.bar, { backgroundColor: c.card, borderTopColor: c.separator }, style]} />;
}

function TabButton({ children, isFocused, icon, hidden, ...props }: TabTriggerSlotProps & { icon: SFSymbol; hidden?: boolean }) {
  const c = useColors();
  if (hidden) return null;
  const color = isFocused ? c.tint : c.secondary;
  return (
    <Pressable {...(props as PressableProps)} style={styles.button}>
      <View style={styles.inner}>
        <Icon name={icon} size={24} color={color} />
        <Text variant="caption" weight="500" color={color}>
          {children}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingBottom: 20,
    paddingTop: 6,
  },
  button: {
    flex: 1,
  },
  inner: {
    alignItems: 'center',
    gap: 2,
  },
});
