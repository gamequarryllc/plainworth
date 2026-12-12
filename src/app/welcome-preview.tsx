import { Redirect, useLocalSearchParams } from 'expo-router';

import { Welcome } from '@/components/welcome';
import { STORE_SHOTS } from '@/lib/store-shots';

/**
 * Screenshot builds only: plainworth:///welcome-preview?page=2 shows that page
 * of the first-open pages (add &pick=1 for both choices ticked; page=5 is
 * the example step after Continue), for
 * tools/ui_review.sh. Anywhere else it goes straight back to the app.
 */
export default function WelcomePreview() {
  const { page, pick } = useLocalSearchParams<{ page?: string; pick?: string }>();
  if (!STORE_SHOTS) return <Redirect href="/" />;
  return <Welcome key={`${page}-${pick}`} start={Math.min(Number(page) || 0, 4)} picked={pick != null} exploring={page === '5'} />;
}
