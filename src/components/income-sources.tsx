import type { ComponentProps } from 'react';

import type { FormatMoney } from '@/hooks/use-money';
import { MASK, sharePercents } from '@/lib/money';
import type { CategoryTotal } from '@/lib/spending';
import { useColors } from '@/theme';

import { InsightCard, RankRow } from './insight-card';
import { YearPager } from './year-pager';

/**
 * What was earned over a year, by source, biggest first: an Insights card.
 * Draws nothing when no income was entered.
 */
export function IncomeSources({
  totals,
  when,
  money,
  sentence = (answer) => answer,
  card,
  masked,
  pager,
}: {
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
  const c = useColors();
  if (!totals.length) return null;
  const sum = totals.reduce((a, t) => a + t.total, 0);
  const rows = (list: CategoryTotal[]) => {
    const shares = sharePercents(list.map((t) => t.share));
    return list.map((t, i) => (
      <RankRow
        key={t.category.id}
        title={t.category.name}
        value={money(t.total, { whole: true })}
        share={t.share / list[0].share}
        color={c.up}
        note={masked ? MASK : shares[i]}
      />
    ));
  };
  return (
    <InsightCard
      label="Income"
      sentence={sentence(
        `You earned ${money(sum, { whole: true })} ${when}.`,
        'See what you earned this year, by source.',
      )}
      note={`Everything entered under Income, added up for the year. Each source’s share of the total is beside its bar.${pager && pager.years.length > 1 ? ' Swipe for other years.' : ''}`}
      {...card}>
      {pager ? (
        <YearPager
          years={pager.years}
          value={pager.value}
          onChange={pager.onChange}
          locked={pager.locked}
          render={(y) => rows(y === pager.value ? totals : pager.totalsFor(y))}
        />
      ) : (
        rows(totals)
      )}
    </InsightCard>
  );
}
