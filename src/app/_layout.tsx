import '@/global.css';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { configureReanimatedLogger, ReanimatedLogLevel } from 'react-native-reanimated';

import { ChoiceDialog } from '@/components/choice-dialog';
import { LockGate } from '@/components/lock-gate';
import { FirstOpen } from '@/components/welcome';
import { WhatsNew } from '@/components/whats-new';
import { useStackOptions } from '@/components/stack-options';
import { syncReminders, useReminderTaps } from '@/lib/notifications';
import { STORE_SHOTS } from '@/lib/store-shots';
import type { Reminder } from '@/lib/types';
import { flushSave, foldSameNames, useStore } from '@/store';
import { startPro } from '@/store/pro';
import { hideSample } from '@/store/sample-hidden';
import { getSections, useSections, type Sections } from '@/store/sections';
import { noteLaunch } from '@/store/review-prompt';
import { startSync } from '@/store/sync';
import { checkWhatsNew } from '@/store/whats-new';
import { startWidgets, syncWidgets } from '@/store/widgets';
import { useColors } from '@/theme';

// The swipe rows' library (Gesture Handler's Swipeable) reads its own animated
// values while drawing, which only trips Reanimated's strict-mode warning in
// development. It's harmless, so keep warnings but turn the strict check off.
configureReanimatedLogger({ level: ReanimatedLogLevel.warn, strict: false });

// App Store screenshot builds open filled with the sample, as real data.
if (STORE_SHOTS) {
  useStore.getState().loadSampleData(36);
  hideSample();
  // An emergency fund that follows the two cash accounts, for its screenshot.
  const { accounts, updateSettings } = useStore.getState();
  const cash = accounts.filter((a) => a.name === 'High-Yield Savings' || a.name === 'Checking').map((a) => a.id);
  updateSettings({
    emergencyFund: { saved: [], accounts: cash, account: cash[0], situation: 'self', months: 9 },
  });
}

/** The reminder asks for balances, so it's off while Net Worth is hidden. */
function reminderInUse(reminder: Reminder, shown: Sections): Reminder {
  return shown.networth ? reminder : { ...reminder, on: false };
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  const stackOptions = useStackOptions();

  useEffect(() => {
    // Before noteLaunch, which marks this launch as not the first.
    checkWhatsNew();
    noteLaunch();
    startPro();
    startSync();
    foldSameNames();
    startWidgets();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushSave();
      // Top up the reminders each time the app comes back.
      else {
        syncReminders(reminderInUse(useStore.getState().settings.reminder, getSections()), getSections().spending);
        // A new day or month changes what the widgets say.
        syncWidgets();
      }
    });
    return () => sub.remove();
  }, []);

  const reminder = useStore((s) => s.settings.reminder);
  const shown = useSections();
  useEffect(() => {
    syncReminders(reminderInUse(reminder, shown), shown.spending);
  }, [reminder, shown]);
  useReminderTaps();

  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: { ...base.colors, primary: c.tint, background: c.background, card: c.background, text: c.text },
  };

  const modal = { presentation: 'modal' as const };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={theme}>
        <Stack screenOptions={stackOptions}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="account-form" options={modal} />
          <Stack.Screen name="update" options={modal} />
          <Stack.Screen name="update-all" options={modal} />
          <Stack.Screen name="entry" options={modal} />
          <Stack.Screen name="category-picker" options={modal} />
          <Stack.Screen name="category-form" options={modal} />
          <Stack.Screen name="spend-category-form" options={modal} />
          <Stack.Screen name="settings" options={{ ...modal, headerShown: false }} />
          <Stack.Screen name="pro" options={modal} />
          <Stack.Screen name="share" options={modal} />
          <Stack.Screen name="export" options={modal} />
          <Stack.Screen name="goal" options={modal} />
          <Stack.Screen name="spending-goal" options={modal} />
          <Stack.Screen name="emergency-fund" options={modal} />
          <Stack.Screen name="import" options={modal} />
          <Stack.Screen name="welcome-preview" options={{ presentation: 'fullScreenModal', headerShown: false }} />
          <Stack.Screen name="whats-new-preview" options={{ presentation: 'fullScreenModal', headerShown: false }} />
        </Stack>
        <FirstOpen />
        <WhatsNew />
        <LockGate />
        {Platform.OS === 'android' ? <ChoiceDialog /> : null}
        <StatusBar style="auto" />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
