import { Tabs } from 'expo-router';
import { StyleSheet, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SFSymbol } from 'sf-symbols-typescript';

import { useSections } from '@/store/sections';
import { useColors } from '@/theme';

import { Icon } from './icon';

/** Height of the bar's buttons, above the home indicator. */
const BAR_HEIGHT = 56;

/**
 * A solid bar docked flat along the bottom edge (owner, Dec 13, copying his
 * reference app): opaque gray, full width, icon over label, the selected tab
 * tinted blue. Pages end above it, so nothing ever shows through.
 *
 * Tabs turned off in Settings are left out; their data stays. With only one
 * tab left there's nothing to switch between, so the bar goes away and the
 * page fills the screen. Tapping the open tab again goes back to its first
 * page, then to the top (see useTapToTop in screen.tsx).
 */
export default function AppTabs() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  // Phones with a home button have no bottom inset; keep the labels off the edge.
  const bottom = Math.max(insets.bottom, 8);
  const shown = useSections();
  const visible = [shown.networth, shown.spending, shown.insights].filter(Boolean).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.background },
        tabBarActiveTintColor: c.tint,
        tabBarInactiveTintColor: c.secondary,
        tabBarLabelPosition: 'below-icon',
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: styles.label,
        tabBarStyle:
          visible < 2
            ? { display: 'none' }
            : {
                backgroundColor: c.tabBar,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: c.tabBarLine,
                height: BAR_HEIGHT + bottom,
                paddingBottom: bottom,
                paddingTop: 7,
                elevation: 0,
                shadowOpacity: 0,
              },
      }}>
      <Tabs.Screen
        name="(networth)"
        options={{
          title: 'Net Worth',
          href: shown.networth ? undefined : null,
          tabBarIcon: tabIcon('chart.line.uptrend.xyaxis'),
        }}
      />
      <Tabs.Screen
        name="spending"
        options={{
          title: 'Spending',
          href: shown.spending ? undefined : null,
          tabBarIcon: tabIcon('creditcard', 'creditcard.fill'),
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          href: shown.insights ? undefined : null,
          tabBarIcon: tabIcon('chart.pie', 'chart.pie.fill'),
        }}
      />
    </Tabs>
  );
}

function tabIcon(name: SFSymbol, selected: SFSymbol = name) {
  return function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <Icon name={focused ? selected : name} size={25} color={color} weight="medium" />;
  };
}

const styles = StyleSheet.create({
  label: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
  },
});
