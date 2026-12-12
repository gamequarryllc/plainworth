import { router } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import { useEffect } from 'react';

import { useSections } from '@/store/sections';
import { useColors } from '@/theme';

/**
 * The system tab bar (Liquid Glass on iOS 26). Tabs turned off in Settings
 * are left out; their data stays. With only one tab left there's nothing to
 * switch between, so the bar goes away and the page fills the screen.
 */
export default function AppTabs() {
  const c = useColors();
  const shown = useSections();
  const visible = [shown.networth, shown.spending, shown.insights].filter(Boolean).length;

  // A fresh install asks once which parts to use.
  useEffect(() => {
    if (!shown.asked) router.push('/welcome');
  }, [shown.asked]);

  return (
    <NativeTabs tintColor={c.tint} hidden={visible < 2}>
      <NativeTabs.Trigger name="(networth)" hidden={!shown.networth}>
        <NativeTabs.Trigger.Label>Net Worth</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="chart.line.uptrend.xyaxis" md="show_chart" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="spending" hidden={!shown.spending}>
        <NativeTabs.Trigger.Label>Spending</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'creditcard', selected: 'creditcard.fill' }} md="credit_card" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="insights" hidden={!shown.insights}>
        <NativeTabs.Trigger.Label>Insights</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'chart.pie', selected: 'chart.pie.fill' }} md="pie_chart" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
