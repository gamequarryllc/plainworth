import Constants, { ExecutionEnvironment } from 'expo-constants';
import { create } from 'zustand';

import { isTestStore } from '@/lib/purchases';
import { storage } from '@/lib/storage';
import { STORE_SHOTS } from '@/lib/store-shots';
import { latestRelease, releaseToShow, type WhatsNewRelease } from '@/lib/whats-new';

import { currentData } from './index';
import { getSections } from './sections';

/**
 * The last app version opened on this phone, so What's New shows once after
 * an update. Kept on this phone only, apart from the user's data, so it's
 * never part of a backup or a sync (each phone is updated on its own).
 */
const KEY = 'plainworth.lastVersion';
/** The build number that went with it. Only TestFlight looks at it (see below). */
const BUILD_KEY = 'plainworth.lastBuild';
/** Written on the very first launch (see review-prompt). Missing means this is it, or an install from before 1.2. */
const LAUNCHED = 'plainworth.launched';

/** The installed version (the build sets it, so it can be newer than app.json's). Expo Go reports its own. */
export function installedVersion(): string {
  const native =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ? null : Constants.nativeApplicationVersion;
  return native ?? Constants.expoConfig?.version ?? '';
}

export const useWhatsNew = create<{ release: WhatsNewRelease | null }>(() => ({ release: null }));

/**
 * Called once at launch, before the launch is noted. Shows What's New when this
 * version has notes the person hasn't seen, and remembers the version either
 * way. A fresh install (nothing saved yet) or one still on the first-open
 * pages only remembers it: those pages already show what Plainworth does.
 */
export function checkWhatsNew() {
  if (STORE_SHOTS) return;
  const current = installedVersion();
  if (!current) return;
  const build = Constants.nativeBuildVersion ?? '';
  let lastSeen: string | null;
  let lastBuild: string | null;
  let launchedBefore: boolean;
  try {
    lastSeen = storage.read(KEY);
    lastBuild = storage.read(BUILD_KEY);
    launchedBefore = storage.read(LAUNCHED) != null;
  } catch {
    return;
  }
  if (lastSeen === current && lastBuild === build) return;
  storage.write(KEY, current).catch(() => {});
  storage.write(BUILD_KEY, build).catch(() => {});

  const data = currentData();
  const hasData = data.accounts.length > 0 || Object.values(data.spend).some((m) => Object.keys(m).length > 0);
  const freshInstall = (!launchedBefore && !hasData) || !getSections().asked;
  const release = releaseToShow(current, lastSeen, { freshInstall });
  if (release) {
    useWhatsNew.setState({ release });
    return;
  }
  // TestFlight only: a new build of the same version shows this version's
  // notes once too, so each test build can check what an App Store update
  // will show. App Store copies only ever look at the version.
  if (freshInstall || lastSeen !== current || lastBuild === build) return;
  const notes = releaseToShow(current, null, { freshInstall: false });
  if (!notes || notes.version !== current) return;
  isTestStore().then((testStore) => {
    if (testStore) useWhatsNew.setState({ release: notes });
  });
}

/** Shows the newest notes again (TestFlight). */
export function showWhatsNew() {
  useWhatsNew.setState({ release: latestRelease() });
}

export function closeWhatsNew() {
  useWhatsNew.setState({ release: null });
}
