import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';

/**
 * The installed version and build number, read from the app itself (its
 * Info.plist). The build sets them, so they can be newer than app.json's,
 * which is all Constants.expoConfig knows. Expo Go reports its own, so there
 * (and on the web) the version falls back to app.json's and the build is null.
 */
const expoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export function appVersion(): string {
  const native = expoGo ? null : Application.nativeApplicationVersion;
  return native || Constants.expoConfig?.version || '';
}

export function appBuild(): string | null {
  return expoGo ? null : Application.nativeBuildVersion || null;
}
