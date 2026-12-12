import { useGlobalSearchParams } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';

import { Welcome } from '@/components/welcome';
import { STORE_SHOTS } from '@/lib/store-shots';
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
  // Screenshot builds only: plainworth:///?welcome=2 shows that page of the first-open pages.
  const params = useGlobalSearchParams<{ welcome?: string; pick?: string }>();
  const shot = STORE_SHOTS ? params : {};
  const visible = [shown.networth, shown.spending, shown.insights].filter(Boolean).length;

  // A fresh install asks which parts to use before showing anything else.
  if (!shown.asked || shot.welcome != null)
    return <Welcome key={shot.welcome} start={Number(shot.welcome) || 0} picked={shot.pick != null} />;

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
