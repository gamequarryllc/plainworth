import { Host, Image, Menu, Section, Toggle } from '@expo/ui/swift-ui';
import { buttonStyle, menuIndicator, menuStyle, padding } from '@expo/ui/swift-ui/modifiers';
import { useColorScheme } from 'react-native';

import { haptics } from '@/lib/haptics';
import { useColors } from '@/theme';

import type { ViewMenuProps } from './view-menu.types';

/**
 * A small button showing the current view's icon; tapping it opens a menu of
 * the other ways to show the same chart, checkmark on the current one, like
 * the view menus in Stocks and Photos.
 */
export function ViewMenu<K extends string>({ title, options, value, onChange }: ViewMenuProps<K>) {
  const c = useColors();
  const scheme = useColorScheme();
  const current = options.find((o) => o.key === value) ?? options[0];
  return (
    <Host style={styles.host} alignment="trailing" colorScheme={scheme === 'dark' ? 'dark' : 'light'}>
      <Menu
        label={
          <Image
            systemName={current.icon}
            size={14}
            color={c.tint}
            modifiers={[padding({ vertical: 4, leading: 10, trailing: 2 })]}
          />
        }
        modifiers={[menuStyle('button'), buttonStyle('plain'), menuIndicator('hidden')]}>
        <Section title={title}>
          {options.map((o) => (
            <Toggle
              key={o.key}
              label={o.title}
              systemImage={o.icon}
              isOn={o.key === value}
              onIsOnChange={() => {
                haptics.selection();
                onChange(o.key);
              }}
            />
          ))}
        </Section>
      </Menu>
    </Host>
  );
}

const styles = {
  host: { width: 34, height: 22, marginVertical: -4 },
};
