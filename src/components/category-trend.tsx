import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { FormatMoney } from '@/hooks/use-money';
import { useToday } from '@/hooks/use-today';
import {
  averageOf,
  categoryMonths,
  categoryYearMonths,
  categoryYears,
  type CategoryMonth,
} from '@/lib/category-trend';
import { MONTHS, MONTHS_SHORT, parseDateKey } from '@/lib/dates';
import { shownYear } from '@/lib/insights';
import type { SpendCategory, SpendGroup } from '@/lib/types';
import { useStore } from '@/store';
import { useColors } from '@/theme';

import { BarAxis, BarChart, type Bar } from './bar-chart';
import { InsightCard } from './insight-card';
import { useInsightLock } from './insights-preview';
import { Pills } from './pills';
import { Text } from './text';
import { YearFade, YearPager } from './year-pager';

/** Spending in blue, income in green, as elsewhere in the app. */
export function useGroupColor() {
  const c = useColors();
  return (group: SpendGroup) => (group === 'income' ? c.up : c.bar);
}

/** Bars for a run of months. A month with nothing entered at all is an empty slot. */
export function categoryBars(months: CategoryMonth[], money: FormatMoney): Bar[] {
  return months.map((m) => ({
    value: m.value ?? 0,
    label: MONTHS_SHORT[m.month - 1][0],
    accessibilityLabel: `${MONTHS[m.month - 1]} ${m.year}: ${m.value == null ? 'nothing entered' : money(m.value, { whole: true })}`,
  }));
}

/** A row of pills to pick a category, scrolling sideways when there are many. */
export function CategoryPills({
  categories,
  value,
  onChange,
  locked,
}: {
  categories: SpendCategory[];
  value: string;
  onChange: (id: string) => void;
  /** Inside a card that opens Pro when tapped: shown, but not buttons of their own. */
  locked?: boolean;
}) {
  return (
    <Pills
      options={categories.map((cat) => ({ value: cat.id, label: cat.name }))}
      value={value}
      onChange={onChange}
      locked={locked}
    />
  );
}

/**
 * One category at a time, month by month for a year, like Screen Time's
 * daily bars: eating out at $150 in January and $500 by October shows at a
 * glance. Pills pick the category; swipe the chart for other years.
 */
export function CategoryCard({
  categories,
  initial,
  onPick,
}: {
  categories: SpendCategory[];
  /** The category it opens on. */
  initial?: string | null;
  /** Told when a pill picks another category. */
  onPick?: (id: string) => void;
}) {
  const lock = useInsightLock();
  const money = lock.money;
  const groupColor = useGroupColor();
  const today = useToday();
  const thisYear = parseDateKey(today).y;
  const spend = useStore((s) => s.spend);
  const spendCategories = useStore((s) => s.spendCategories);
  const hidden = useStore((s) => s.settings.hideAmounts);
  const [picked, setPicked] = useState<string | null>(initial ?? null);
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const category = categories.find((x) => x.id === picked) ?? categories[0];
  const whole = (cents: number) => money(cents, { whole: true });

  const all = categoryMonths({ spend, spendCategories }, category.id, today);
  const perYear = categoryYears(all);
  const years = perYear.map((y) => y.year).reverse();
  // Locked, it stays on the newest year: swiping to other years is part of Pro.
  const year = shownYear(years, lock.locked ? null : pickedYear, thisYear);
  const months = categoryYearMonths(all, year);
  const average = averageOf(months);
  const prev = perYear.find((y) => y.year === year - 1)?.monthly;
  let sentence: string;
  if (average == null) {
    sentence = `Nothing entered for ${category.name} yet.`;
  } else {
    const said = `${whole(average)} a month ${year === thisYear ? 'this year' : `in ${year}`}`;
    if (prev == null) sentence = `${said}.`;
    else if (average === prev || (prev > 0 && Math.abs(average / prev - 1) < 0.05))
      sentence = `${said}, same as ${year - 1}.`;
    else
      sentence = `${said}, ${average > prev ? 'up' : 'down'} ${whole(Math.abs(average - prev))} from ${year - 1}.`;
  }
  const pick = (id: string) => {
    setPicked(id);
    setAt(null);
    onPick?.(id);
  };
  const pickYear = (y: number) => {
    setPickedYear(y);
    setAt(null);
  };
  const verb = category.group === 'income' ? 'Earned' : 'Spent';
  const selected = at != null ? months[at] : null;
  // One scale for every year, so the bars read as one long chart as the years slide by.
  const scale = Math.max(0, ...all.map((m) => m.value ?? 0));
  const formatTick =
    hidden || lock.locked ? undefined : (v: number) => money(v, { compact: true, whole: true });

  return (
    <InsightCard
      label='By Category'
      sentence={lock.text(
        sentence,
        'See how each category, like eating out or rent, changes month to month.',
      )}
      note='Compares the year’s average month with the year before. Counts each month once it’s over. Swipe the chart for other years.'
      {...lock.card}
    >
      <CategoryPills
        categories={categories}
        value={category.id}
        onChange={pick}
        locked={lock.locked}
      />
      <YearFade year={year}>
        {selected ? (
          <Readout
            title={`${MONTHS[selected.month - 1]} ${selected.year}`}
            items={[
              {
                label: verb,
                value: selected.value == null ? 'Nothing entered' : whole(selected.value),
              },
            ]}
          />
        ) : (
          <Readout
            title={String(year)}
            items={average != null ? [{ label: 'Average', value: `${whole(average)}/mo` }] : []}
          />
        )}
      </YearFade>
      <YearPager
        years={years}
        value={year}
        onChange={pickYear}
        locked={lock.locked}
        render={(y) => {
          const ms = categoryYearMonths(all, y);
          return (
            <BarChart
              bars={categoryBars(ms, money)}
              color={groupColor(category.group)}
              average={averageOf(ms)}
              selected={y === year ? at : null}
              onSelect={lock.locked || y !== year ? undefined : setAt}
              height={150}
              scale={scale}
              bare
            />
          );
        }}
        axis={<BarAxis scale={scale} height={150} formatTick={formatTick} average={average} />}
      />
    </InsightCard>
  );
}


/** What's under the finger, in place of the chart's key while dragging. */
export function Readout({
  title,
  items,
}: {
  title: string;
  items: { label: string; value: string; color?: string }[];
}) {
  return (
    <View style={styles.readout}>
      <Text variant='footnote' weight='600' numberOfLines={1}>
        {title}
      </Text>
      {items.map((it) => (
        <Text
          key={it.label}
          variant='footnote'
          color='secondary'
          numberOfLines={1}
        >
          {`${it.label} `}
          <Text
            variant='footnote'
            weight='600'
            tabular
            color={it.color ?? 'text'}
          >
            {it.value}
          </Text>
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 10,
  },
});
