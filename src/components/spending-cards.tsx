import { router } from 'expo-router';
import { useState } from 'react';

import { useToday } from '@/hooks/use-today';
import { parseDateKey } from '@/lib/dates';
import { shownYear, spendingYear, spendingYears } from '@/lib/insights';
import { MASK, sharePercents } from '@/lib/money';
import { useStore } from '@/store';

import { CategoryRing } from './category-ring';
import { InsightCard } from './insight-card';
import type { Lock } from './progress-cards';
import { YearPager } from './year-pager';

/**
 * Where a year's spending went: every category around a ring, like the Apple
 * Card spending ring in Wallet, a month on average, each listed under it. Tap
 * one for its month-by-month chart; swipe for other years.
 */
export function WhereItWentCard({ lock }: { lock: Lock }) {
  const money = lock.money;
  const today = useToday();
  const spend = useStore((s) => s.spend);
  const spendCategories = useStore((s) => s.spendCategories);
  const data = { spend, spendCategories };
  const whole = (cents: number) => money(cents, { whole: true });
  const thisYear = parseDateKey(today).y;
  const years = spendingYears(data, today);
  const [picked, setPicked] = useState<number | null>(null);
  // Locked, it stays on the newest year: swiping to other years is part of Pro.
  const year = shownYear(years, lock.locked ? null : picked, thisYear);
  const sp = spendingYear(data, year, today);
  // Only drawn when some year has spending, and `year` is one of those.
  const top = sp?.categories[0];
  if (!sp || !top) return null;
  const when = year === thisYear ? "this year" : `in ${year}`;
  const openCategory = (id: string) =>
    router.push({ pathname: "/insights/category", params: { id } });
  const topShare = sharePercents(sp.categories.map((x) => x.share))[0];
  return (
    <InsightCard
      label="Where It Went"
      stat={{ value: topShare, line: `went to ${top.category.name} ${when}` }}
      sentence={lock.text(
        `${top.category.name} took ${sharePercents(sp.categories.map((x) => x.share))[0]} of your spending ${when}.`,
        "See where every dollar went, by category.",
      )}
      note={`Each category a month, on average over the months entered, and its share of your spending. Tap one to see it month by month.${years.length > 1 ? " Swipe for other years." : ""}`}
      {...lock.card}
    >
      <YearPager
        years={years}
        value={year}
        onChange={setPicked}
        locked={lock.locked}
        render={(y) => {
          const cur = y === year ? sp : spendingYear(data, y, today);
          if (!cur || !cur.categories.length) return null;
          const shares = sharePercents(cur.categories.map((x) => x.share));
          return (
            <CategoryRing
              total={whole(cur.monthly)}
              totalLabel="a month"
              onPress={lock.locked ? undefined : openCategory}
              slices={cur.categories.map((x, i) => ({
                id: x.category.id,
                name: x.category.name,
                amount: x.total,
                value: whole(x.monthly),
                share: lock.locked ? MASK : shares[i],
              }))}
            />
          );
        }}
      />
    </InsightCard>
  );
}
