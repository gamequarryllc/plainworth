import type { ComponentProps } from 'react';

import type { FormatMoney } from '@/hooks/use-money';
import { MASK, sharePercents } from '@/lib/money';
import type { CategoryTotal } from '@/lib/spending';

import { CategoryRing } from './category-ring';
import { InsightCard } from './insight-card';
import { YearPager } from './year-pager';

/**
 * What was earned over a year, by source, biggest first: an Insights card with
 * the sources around a ring and every one listed under it. Draws nothing when
 * no income was entered.
 */
export function IncomeSources({
  totals,
  when,
  money,
  sentence = (answer) => answer,
  card,
  masked,
  pager,
  onPress,
}: {
  /** Opens a source's month-by-month chart. */
  onPress?: (id: string) => void;
  totals: CategoryTotal[];
  /** "this year" or "in 2025". */
  when: string;
  money: FormatMoney;
  /** For the Pro preview: picks the teaser over the answer. */
  sentence?: (answer: string, teaser: string) => string;
  card?: Partial<ComponentProps<typeof InsightCard>>;
  masked?: boolean;
  /** Swipe sideways through these years (newest first); `totals` is `value`'s. */
  pager?: {
    years: number[];
    value: number;
    onChange: (year: number) => void;
    locked?: boolean;
    totalsFor: (year: number) => CategoryTotal[];
  };
}) {
  if (!totals.length) return null;
  const sum = totals.reduce((a, t) => a + t.total, 0);
  const rows = (list: CategoryTotal[], year?: number) => {
    const shares = sharePercents(list.map((t) => t.share));
    const all = list.reduce((a, t) => a + t.total, 0);
    return (
      <CategoryRing
        total={money(all, { whole: true })}
        totalLabel={year != null ? `earned in ${year}` : `earned ${when}`}
        onPress={masked ? undefined : onPress}
        slices={list.map((t, i) => ({
          id: t.category.id,
          name: t.category.name,
          amount: t.total,
          value: money(t.total, { whole: true }),
          share: masked ? MASK : shares[i],
        }))}
      />
    );
  };
  const top = totals[0];
  const topShare = sharePercents(totals.map((t) => t.share))[0];
  return (
    <InsightCard
      label="Income"
      stat={masked ? undefined : { value: money(sum, { whole: true }), line: `earned ${when}, ${topShare} from ${top.category.name}` }}
      sentence={sentence(
        `You earned ${money(sum, { whole: true })} ${when}.`,
        'See what you earned this year, by source.',
      )}
      note={`Everything entered under Income, added up for the year. Each source’s share of the total is beside it. Tap one to see it month by month.${pager && pager.years.length > 1 ? ' Swipe for other years.' : ''}`}
      {...card}>
      {pager ? (
        <YearPager
          years={pager.years}
          value={pager.value}
          onChange={pager.onChange}
          locked={pager.locked}
          render={(y) => rows(y === pager.value ? totals : pager.totalsFor(y), y)}
        />
      ) : (
        rows(totals)
      )}
    </InsightCard>
  );
}
