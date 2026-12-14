import { Platform } from 'react-native';

/**
 * The few words and features that differ between iPhone and Android. Plainworth
 * looks the same on both; only what the phone itself offers changes.
 */
export const ANDROID = Platform.OS === 'android';

/** "Stays on your iPhone" / "Stays on your phone". */
export const DEVICE = ANDROID ? 'phone' : 'iPhone';

/** Where Pro is bought: "the App Store" / "Google Play". */
export const STORE = ANDROID ? 'Google Play' : 'the App Store';

/** The account a purchase belongs to. */
export const ACCOUNT = ANDROID ? 'Google account' : 'Apple ID';

/** Home Screen widgets are iPhone only for now (they're Swift, in targets/widgets). */
export const HAS_WIDGETS = !ANDROID;

/** Sync goes through iCloud, which Android doesn't have. */
export const HAS_CLOUD_SYNC = !ANDROID;

/**
 * A test APK installed by hand (tools/android_build.sh apk). It can't buy from
 * Google Play, so Settings offers a Pro switch instead, like a development build.
 */
export const TEST_BUILD = process.env.EXPO_PUBLIC_TEST_BUILD === '1';

/** Builds where Pro can be switched on without buying it. Never an App Store or Google Play copy. */
export const FAKE_PRO_ALLOWED = __DEV__ || TEST_BUILD;
