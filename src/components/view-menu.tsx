import { Pressable, StyleSheet } from 'react-native';

import { choose } from '@/lib/dialogs';
import { useColors } from '@/theme';

import { Icon } from './icon';
import type { ViewMenuProps } from './view-menu.types';

/** Android and web: the same small icon, picking from a list of choices. */
export function ViewMenu<K extends string>({ title, options, value, onChange }: ViewMenuProps<K>) {
  const c = useColors();
  const current = options.find((o) => o.key === value) ?? options[0];
  const pick = async () => {
    const i = await choose({
      title,
      options: options.map((o) => ({ label: o.key === value ? `✓ ${o.title}` : o.title })),
    });
    if (i != null) onChange(options[i].key);
  };
  return (
    <Pressable
      onPress={pick}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${current.title}`}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.5 }]}>
      <Icon name={current.icon} size={14} color={c.tint} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingLeft: 10, alignSelf: 'center' },
});
