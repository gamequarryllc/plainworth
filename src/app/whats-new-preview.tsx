import { Redirect, router } from 'expo-router';

import { WhatsNewSheet } from '@/components/whats-new';
import { STORE_SHOTS } from '@/lib/store-shots';
import { latestRelease } from '@/lib/whats-new';

/**
 * Screenshot builds only: plainworth:///whats-new-preview shows the newest
 * What's New page, for tools/ui_review.sh. Anywhere else it goes straight
 * back to the app.
 */
export default function WhatsNewPreview() {
  const release = latestRelease();
  if (!STORE_SHOTS || !release) return <Redirect href="/" />;
  return <WhatsNewSheet release={release} onDone={() => router.back()} />;
}
