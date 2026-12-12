import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { SFSymbol } from 'sf-symbols-typescript';

import { Icon } from '@/components/icon';
import { Row, Section } from '@/components/list';
import { Text } from '@/components/text';
import { haptics } from '@/lib/haptics';
import { setSections, type Sections } from '@/store/sections';
import { layout, useColors } from '@/theme';

const CHOICES: { title: string; subtitle: string; icon: SFSymbol; pick: Partial<Sections> }[] = [
  {
    title: 'Net Worth',
    subtitle: 'Accounts, debts and where you’re headed',
    icon: 'chart.line.uptrend.xyaxis',
    pick: { networth: true, spending: false },
  },
  {
    title: 'Net Worth and Spending',
    subtitle: 'Plus what you spend each month',
    icon: 'chart.bar',
    pick: { networth: true, spending: true },
  },
  {
    title: 'Spending',
    subtitle: 'What you spend and save each month',
    icon: 'creditcard.fill',
    pick: { networth: false, spending: true },
  },
];

/**
 * Asked on a fresh install: which parts to use. The others stay out of the
 * tab bar until they're turned on in Settings. Drawn in place of the tabs,
 * so it's the first thing seen and can't be swiped away. Only a pick marks it
 * answered, so closing the app first asks again next time.
 */
export function Welcome() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const choose = (pick: Partial<Sections>) => {
    haptics.selection();
    setSections({ ...pick, asked: true });
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 24 }}>
      <Text variant="title2" style={styles.heading}>
        What do you want to track?
      </Text>
      <Section footer="You can change this anytime in Settings.">
        {CHOICES.map((c) => (
          <Row
            key={c.title}
            title={c.title}
            subtitle={c.subtitle}
            leading={<Icon name={c.icon} size={20} color={colors.tint} />}
            onPress={() => choose(c.pick)}
          />
        ))}
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: {
    marginHorizontal: layout.margin,
    marginTop: 8,
    marginBottom: 12,
  },
});
