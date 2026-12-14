import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Icon } from '@/components/icon';
import { Row, Section } from '@/components/list';
import { Screen } from '@/components/screen';
import { SwipeGroup, SwipeRow } from '@/components/swipe-row';
import { haptics } from '@/lib/haptics';
import type { CategoryKind } from '@/lib/types';
import { useStore } from '@/store';
import { pickCategory } from '@/store/category-pick';
import { useColors } from '@/theme';

const KINDS: { kind: CategoryKind; title: string }[] = [
  { kind: 'asset', title: 'Assets' },
  { kind: 'liability', title: 'Liabilities' },
];

/**
 * The Category list for New/Edit Account (?selected=), on a sheet of its own
 * so the keyboard never covers it. Tap one to pick it, swipe one to rename or
 * delete it, or add a new one, which is picked as soon as it's saved.
 */
export default function CategoryPickerScreen() {
  const params = useLocalSearchParams<{ selected?: string }>();
  const c = useColors();
  const categories = useStore((s) => s.nwCategories);
  const [swipes] = useState(() => new SwipeGroup());
  const [madeFrom, setMadeFrom] = useState<string[] | null>(null);

  const choose = (id: string) => {
    haptics.selection();
    pickCategory(id);
    router.back();
  };
  const made = madeFrom ? categories.find((x) => !madeFrom.includes(x.id)) : undefined;
  useEffect(() => {
    if (!made) return;
    pickCategory(made.id);
    router.back();
  }, [made]);

  return (
    <Screen
      form
      title="Category"
      left={[{ label: 'Close', icon: 'xmark', onPress: () => router.back() }]}>
      {KINDS.map(({ kind, title }) => (
        <Section
          key={kind}
          header={title}
          footer={kind === 'liability' ? 'Swipe a category to rename or delete it.' : undefined}>
          {categories
            .filter((x) => x.kind === kind)
            .sort((a, b) => a.order - b.order)
            .map((x) => (
              <SwipeRow
                key={x.id}
                group={swipes}
                actions={[
                  {
                    label: 'Edit',
                    color: '#8E8E93',
                    onPress: (close) => {
                      close();
                      router.push({ pathname: '/category-form', params: { id: x.id } });
                    },
                  },
                ]}>
                <Row
                  title={x.name}
                  chevron={false}
                  accessory={
                    x.id === params.selected ? (
                      <Icon name="checkmark" size={17} weight="semibold" color={c.tint} />
                    ) : null
                  }
                  onPress={() => choose(x.id)}
                />
              </SwipeRow>
            ))}
          <Row
            title={`New ${kind === 'asset' ? 'Asset' : 'Liability'} Category`}
            titleColor="tint"
            chevron={false}
            onPress={() => {
              setMadeFrom(categories.map((x) => x.id));
              router.push({ pathname: '/category-form', params: { kind } });
            }}
          />
        </Section>
      ))}
    </Screen>
  );
}
