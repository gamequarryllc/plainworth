import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { CategoryCard } from '@/components/category-trend';
import { PreviewFooter, useInsightsPreview } from '@/components/insights-preview';
import { Row, Section } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { useMoney } from '@/hooks/use-money';
import { useToday } from '@/hooks/use-today';
import { categoryMonths, categoryYears, chartableCategories } from '@/lib/category-trend';
import { MASK } from '@/lib/money';
import { useStore } from '@/store';

/**
 * One category, opened from Where It Went: the same month-by-month card as
 * Insights › By Category (swipe for other years), then a month on average
 * for each year against the one before.
 */
export default function CategoryTrendScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const today = useToday();
  const locked = useInsightsPreview();
  const realMoney = useMoney();
  const money = (locked ? () => MASK : realMoney) as typeof realMoney;
  const spend = useStore((s) => s.spend);
  const spendCategories = useStore((s) => s.spendCategories);
  const [picked, setPicked] = useState(params.id ?? null);
  const whole = (cents: number) => money(cents, { whole: true });

  const data = { spend, spendCategories };
  const categories = chartableCategories(data, today);
  const category = categories.find((x) => x.id === picked) ?? categories[0];
  if (!category) {
    return (
      <Screen title="By Category">
        <Section footer="Nothing entered in Spending yet." />
        <PreviewFooter />
      </Screen>
    );
  }

  const years = categoryYears(categoryMonths(data, category.id, today)).reverse();
  // Spending more is the bad direction; earning more is the good one.
  const moreIsGood = category.group === 'income';

  return (
    <Screen title={category.name}>
      <CategoryCard categories={categories} initial={category.id} onPick={setPicked} />
      {years.length ? (
        <Section header="Each Year" footer="A month on average, over the months entered, against the year before.">
          {years.map((y) => (
            <Row
              key={y.year}
              title={String(y.year)}
              subtitle={y.months < 12 ? `${y.months} ${y.months === 1 ? 'month' : 'months'}` : undefined}
              value={
                <Text variant="body" tabular numberOfLines={1}>
                  {y.change == null ? null : (
                    <Text
                      variant="subheadline"
                      tabular
                      color={
                        locked || Math.round(y.change * 100) === 0
                          ? 'secondary'
                          : y.change > 0 === moreIsGood
                            ? 'up'
                            : 'down'
                      }>
                      {locked ? '••%   ' : `${y.change < 0 ? '−' : '+'}${Math.round(Math.abs(y.change) * 100)}%   `}
                    </Text>
                  )}
                  {`${whole(y.monthly)}/mo`}
                </Text>
              }
            />
          ))}
        </Section>
      ) : null}
      <PreviewFooter />
    </Screen>
  );
}

