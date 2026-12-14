import { router } from 'expo-router';

import { haptics } from '@/lib/haptics';
import { profileLabel } from '@/lib/profiles';
import { useStore } from '@/store';
import { useProfiles } from '@/store/profile-list';
import { switchProfile } from '@/store/profiles';

import type { HeaderItem, MenuItem } from './header-actions';

/**
 * The top buttons every tab shares. `left` is just the gear that opens
 * Settings. `menu` is the section every tab's ••• menu starts with: Hide
 * Amounts (handy when someone can see the screen) and, once there's more than
 * one profile, a submenu to switch between them. They're used now and then,
 * not all the time, so they stay out of the always-on buttons (owner, Dec 13).
 */
export function useTabButtons(): { left: HeaderItem[]; menu: MenuItem[] } {
  const hidden = useStore((s) => s.settings.hideAmounts);
  const updateSettings = useStore((s) => s.updateSettings);
  const profiles = useProfiles((s) => s.list);
  const active = useProfiles((s) => s.active);
  const left: HeaderItem[] = [{ label: 'Settings', icon: 'gearshape', onPress: () => router.push('/settings') }];
  const items: MenuItem[] = [
    {
      label: 'Hide Amounts',
      icon: 'eye.slash',
      isOn: hidden,
      onPress: () => updateSettings({ hideAmounts: !hidden }),
    },
  ];
  if (profiles.length > 1) {
    items.push({
      label: 'Profiles',
      icon: 'person.crop.circle',
      items: [
        ...profiles.map((p) => ({
          label: profileLabel(p, profiles),
          isOn: p.id === active,
          onPress: () => {
            if (p.id === active) return;
            haptics.selection();
            switchProfile(p.id);
          },
        })),
        {
          inline: true,
          items: [
            {
              label: 'Edit Profiles',
              icon: 'person.2' as const,
              onPress: () => router.push('/settings/profiles', { withAnchor: true }),
            },
          ],
        },
      ],
    });
  }
  return { left, menu: [{ inline: true, items }] };
}

/** The ••• button at the top right: the shared section first, then the page's own options. */
export function moreButton(shared: MenuItem[], own: MenuItem[] = []): HeaderItem {
  return { label: 'More', icon: 'ellipsis', menu: [...shared, ...own] };
}
