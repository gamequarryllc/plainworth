import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useChoice } from '@/store/choice';
import { useColors } from '@/theme';

import { Text } from './text';

/**
 * Android's list dialog. Android's own alert holds at most three buttons, so a
 * longer list of choices (a view menu, a reminder's day) is drawn here instead:
 * the title, the choices as full-width rows, and Cancel, in the app's colors.
 * Mounted once at the root; `choose()` in lib/dialogs opens it on Android.
 */
export function ChoiceDialog() {
  const c = useColors();
  const { height } = useWindowDimensions();
  const request = useChoice((s) => s.request);
  const cancel = () => request?.resolve(null);

  return (
    <Modal visible={request != null} transparent animationType="fade" onRequestClose={cancel} statusBarTranslucent navigationBarTranslucent>
      <Pressable style={styles.scrim} onPress={cancel} accessibilityLabel="Cancel">
        {request ? (
          <Pressable style={[styles.card, { backgroundColor: c.card, maxHeight: height * 0.8 }]} onPress={() => {}}>
            <Text variant="title3" style={styles.title}>
              {request.title}
            </Text>
            {request.message ? (
              <Text variant="subheadline" color="secondary" style={styles.message}>
                {request.message}
              </Text>
            ) : null}
            <ScrollView style={styles.list} bounces={false}>
              {request.options.map((o, i) => (
                <Pressable
                  key={`${i}-${o.label}`}
                  accessibilityRole="button"
                  onPress={() => request.resolve(i)}
                  android_ripple={{ color: c.fillStrong }}
                  style={styles.option}>
                  <Text variant="body" color={o.destructive ? 'down' : 'text'}>
                    {o.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            <View style={styles.actions}>
              <Pressable accessibilityRole="button" onPress={cancel} hitSlop={8} style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.5 }]}>
                <Text variant="callout" weight="600" color="tint">
                  Cancel
                </Text>
              </Pressable>
            </View>
          </Pressable>
        ) : null}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 26,
    paddingTop: 22,
    paddingBottom: 10,
    overflow: 'hidden',
  },
  title: { marginHorizontal: 24 },
  message: { marginHorizontal: 24, marginTop: 8 },
  list: { marginTop: 12, flexGrow: 0 },
  option: { paddingHorizontal: 24, paddingVertical: 13 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingTop: 6 },
  cancel: { paddingHorizontal: 12, paddingVertical: 10 },
});
