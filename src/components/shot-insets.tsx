import { useGlobalSearchParams } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STORE_SHOTS } from '@/lib/store-shots';

import { Text } from './text';

/**
 * Layout review builds only (tools/ui_review.sh, link `?insets=1`): prints the
 * window size and the system's safe area insets, so a review picture of a new
 * device (like the iPhone Duo) shows what the app is told. Never in a store build.
 */
export function ShotInsets() {
  const on = useGlobalSearchParams<{ insets?: string }>().insets;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  if (!STORE_SHOTS || !on) return null;
  return (
    <View pointerEvents="none" style={styles.box}>
      <Text variant="footnote" weight="700" color="#FFFFFF">
        {`window ${Math.round(width)}x${Math.round(height)} · insets T${insets.top} R${insets.right} B${insets.bottom} L${insets.left}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'absolute', left: 60, right: 60, top: '45%', backgroundColor: '#C00', padding: 8, zIndex: 9999 },
});
