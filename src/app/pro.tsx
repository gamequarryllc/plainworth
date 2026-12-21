import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { CARD_GAP, CARD_INSET, CARD_RADIUS } from '@/components/insight-card';
import { MonthlyChangeCard, type Lock } from '@/components/progress-cards';
import { SampleData } from '@/components/sample';
import { Row, Section } from '@/components/list';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { DEVICES } from '@/lib/device';
import { notify } from '@/lib/dialogs';
import { haptics } from '@/lib/haptics';
import { useMoney } from '@/hooks/use-money';
import { LIFETIME_PRICE, PRO_FEATURES, type ProFeature } from '@/lib/pro';
import { purchasesAvailable } from '@/lib/purchases';
import { STORE_SHOTS } from '@/lib/store-shots';
import { buyPro, loadOffer, restorePurchases, setTestPro, useProStore } from '@/store/pro';
import { layout, useColors } from '@/theme';

/** Once Pro is owned, each feature on the sheet opens the thing itself. */
const OPENS: Record<ProFeature, Href | null> = {
  insights: '/insights',
  // Widgets are added from the Home Screen, so there's nothing in the app to open.
  widgets: null,
  'chart-values': '/',
  export: '/export',
  sync: '/settings/sync',
  profiles: '/settings/profiles',
};

/** Closes the sheet (and Settings, when it was opened from there) and goes to the feature. */
function openFeature(feature: ProFeature) {
  const to = OPENS[feature];
  if (!to) return;
  if (router.canDismiss()) router.dismissAll();
  if (feature === 'insights' || feature === 'chart-values') router.navigate(to);
  else router.push(to);
}

/** Each feature's icon sits on its own color, like the rows in Settings. */
const FEATURE_COLORS: Record<ProFeature, string> = {
  insights: '#0A84FF',
  widgets: '#30D158',
  'chart-values': '#FF9F0A',
  export: '#30B0C7',
  sync: '#5E5CE6',
  profiles: '#BF5AF2',
};

const APP_ICON = require('../../assets/images/icon.png');

const ACCOUNT = Platform.OS === 'android' ? 'Google account' : 'Apple ID';

/** The Plainworth Pro sheet: what Pro adds, the lifetime offer, and Restore Purchases. */
export default function ProScreen() {
  const c = useColors();
  const { feature, free } = useLocalSearchParams<{ feature?: ProFeature; free?: string }>();
  // Screenshot builds have Pro on; ?free=1 shows the sheet as someone without it sees it.
  const owned = useProStore((s) => s.source);
  const source = STORE_SHOTS && free != null ? null : owned;
  // The feature that was tapped goes first.
  const features = [...PRO_FEATURES].sort((a, b) => Number(b.key === feature) - Number(a.key === feature));

  const offer = useProStore((s) => s.offer);
  const [busy, setBusy] = useState(false);
  // The store's price, in the buyer's currency, once it loads.
  const price = offer?.price ?? LIFETIME_PRICE;

  useEffect(() => {
    if (purchasesAvailable && !source) loadOffer();
  }, [source]);

  const buy = async () => {
    if (!purchasesAvailable) {
      if (__DEV__) {
        // Expo Go and the web can't buy anything: a test build just switches Pro on.
        setTestPro(true);
        haptics.success();
      } else {
        notify('Purchases aren’t available', 'This copy of Plainworth can’t reach the App Store.');
      }
      return;
    }
    setBusy(true);
    try {
      const current = offer ?? (await loadOffer());
      if (!current) {
        notify('Couldn’t reach the App Store', 'Check your connection and try again.');
        return;
      }
      const res = await buyPro(current);
      if (res.result === 'bought') haptics.success();
      else if (res.result === 'pending')
        notify('Waiting for approval', 'Pro turns on by itself as soon as the purchase is approved.');
      else if (res.result === 'failed') notify('Purchase didn’t go through', res.message ?? 'Nothing was charged. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const onRestore = async () => {
    setBusy(true);
    try {
      await restorePurchases();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="Plainworth Pro"
      right={[{ label: 'Done', icon: 'checkmark', variant: 'done', onPress: () => router.back() }]}>
      <View style={styles.top}>
        <Image source={APP_ICON} style={styles.appIcon} accessibilityIgnoresInvertColors />
        <Text variant="title1" align="center" style={styles.title}>
          Plainworth Pro
        </Text>
        <Text variant="body" color="secondary" align="center">
          {source ? 'Thank you for supporting Plainworth.' : 'Pay once. Yours for good.'}
        </Text>
      </View>

      {source ? null : (
        // A real Insights card, read from the sample, so the sheet shows what Pro looks like.
        <View pointerEvents="none">
          <SampleData recent>
            <Example />
          </SampleData>
          <Text variant="caption" color="tertiary" align="center" style={styles.exampleNote}>
            Example numbers
          </Text>
        </View>
      )}

      <View style={[styles.features, { backgroundColor: c.card }]}>
        {features.map((f, i) => {
          const open = source && OPENS[f.key] ? () => openFeature(f.key) : undefined;
          return (
            <Pressable
              key={f.key}
              onPress={open}
              disabled={!open}
              accessibilityRole={open ? 'button' : undefined}
              style={({ pressed }) => [styles.feature, pressed && { backgroundColor: c.cardPressed }]}>
              <View style={[styles.badge, { backgroundColor: FEATURE_COLORS[f.key] }]}>
                <Icon name={f.icon} size={16} weight="semibold" color="#FFFFFF" />
              </View>
              <View style={[styles.featureText, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.separator }]}>
                <View style={styles.flex}>
                  <Text variant="body" weight="600">
                    {f.title}
                  </Text>
                  <Text variant="subheadline" color="secondary">
                    {f.short}
                  </Text>
                </View>
                {open ? <Icon name="chevron.right" size={12} weight="semibold" color={c.tertiary} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {source ? (
        <Section
          cards
          footer={
            source === 'test'
              ? 'Turned on for testing. Nothing was bought. Switch it off in Settings › Developer.'
              : `Pro stays with your ${ACCOUNT}, including everything added to Pro later.`
          }>
          <Row
            leading={<Icon name="checkmark.seal.fill" size={20} color={c.up} />}
            title="You have Plainworth Pro"
            value={source === 'test' ? 'Test' : 'Lifetime'}
          />
        </Section>
      ) : (
        <View style={styles.offer}>
          <Button title={`Unlock Pro · ${price}`} onPress={buy} disabled={busy} style={styles.buy} />
          <Text variant="footnote" color="secondary" align="center" style={styles.offerText}>
            One payment, no subscription. Includes everything added to Pro later, on any {DEVICES} signed in to your{' '}
            {ACCOUNT}.
          </Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={onRestore}
            disabled={busy}
            style={({ pressed }) => [styles.restore, pressed && { opacity: 0.5 }]}>
            <Text variant="subheadline" weight="500" color="tint">
              Restore Purchases
            </Text>
          </Pressable>
          {busy ? <ActivityIndicator style={styles.dev} /> : null}
          {__DEV__ && !purchasesAvailable ? (
            <Text variant="caption" color="tertiary" align="center" style={styles.dev}>
              Test build: Unlock turns Pro on without charging anything.
            </Text>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

/** The Monthly Change card as Pro users see it, unlocked, reading the sample around it. */
function Example() {
  const money = useMoney();
  const lock: Lock = { locked: false, money, card: {}, text: (answer) => answer };
  return <MonthlyChangeCard lock={lock} />;
}

const styles = StyleSheet.create({
  top: {
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
    marginBottom: 6,
    marginHorizontal: layout.margin * 2,
  },
  appIcon: {
    width: 76,
    height: 76,
    borderRadius: 17,
    borderCurve: 'continuous',
    marginBottom: 8,
  },
  title: {
    marginTop: 2,
  },
  exampleNote: {
    marginTop: 6,
  },
  features: {
    marginTop: CARD_GAP + 4,
    marginHorizontal: CARD_INSET,
    borderRadius: CARD_RADIUS,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: layout.margin,
    gap: 12,
  },
  badge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingRight: layout.margin,
  },
  flex: {
    flex: 1,
  },
  offer: {
    marginTop: 22,
    marginHorizontal: CARD_INSET,
  },
  offerText: {
    marginTop: 4,
    marginHorizontal: layout.margin * 2,
  },
  buy: {
    marginTop: 0,
  },
  restore: {
    alignSelf: 'center',
    marginTop: 16,
  },
  dev: {
    marginTop: 14,
    marginHorizontal: layout.margin * 2,
  },
});
