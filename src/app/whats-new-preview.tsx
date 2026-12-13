import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { WhatsNewSheet } from '@/components/whats-new';
import { STORE_SHOTS } from '@/lib/store-shots';
import { latestRelease } from '@/lib/whats-new';

/**
 * Screenshot builds only: plainworth:///whats-new-preview?page=2 shows that
 * page of the newest What's New (add &free=1 to see it as a free user does), for tools/ui_review.sh. Anywhere else it
 * goes straight back to the app.
 */
export default function WhatsNewPreview() {
  const { page, free } = useLocalSearchParams<{ page?: string; free?: string }>();
  const release = latestRelease();
  if (!STORE_SHOTS || !release) return <Redirect href="/" />;
  return <WhatsNewSheet key={`${page}-${free}`} free={free != null} release={release} start={Math.min(Number(page) || 0, release.items.length - 1)} onDone={() => router.back()} />;
}
