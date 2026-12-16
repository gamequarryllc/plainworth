import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { fonts, type TextVariant, type, useColors, useZoom, type Colors } from '@/theme';

type ColorName = 'text' | 'secondary' | 'tertiary' | 'tint' | 'up' | 'down' | 'warning';

export interface Props extends TextProps {
  variant?: TextVariant;
  color?: ColorName | (string & {});
  weight?: TextStyle['fontWeight'];
  /** Fixed-width digits so numbers line up. */
  tabular?: boolean;
  rounded?: boolean;
  align?: TextStyle['textAlign'];
}

/**
 * How far each size grows with the iPhone's Text Size setting. Chart labels
 * (caption) sit in fixed spots, so they grow only a little; everything else
 * grows up to half again, past which rows and charts stop fitting a phone.
 */
const MAX_SCALE: Partial<Record<TextVariant, number>> = { caption: 1.15, footnote: 1.3 };
const DEFAULT_MAX_SCALE = 1.5;

export function Text({ variant = 'body', color = 'text', weight, tabular, rounded, align, style, ...rest }: Props) {
  const c = useColors();
  const resolved = color in c ? c[color as keyof Colors] : color;
  const zoom = useZoom();
  // Every size, including one set by the caller, grows together on a big screen.
  const flat = StyleSheet.flatten([type[variant], style]) as TextStyle;
  const sized =
    zoom !== 1
      ? {
          fontSize: flat.fontSize != null ? flat.fontSize * zoom : undefined,
          lineHeight: flat.lineHeight != null ? flat.lineHeight * zoom : undefined,
        }
      : null;
  return (
    <RNText
      maxFontSizeMultiplier={MAX_SCALE[variant] ?? DEFAULT_MAX_SCALE}
      {...rest}
      style={[
        type[variant],
        { color: resolved },
        weight ? { fontWeight: weight } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        rounded && fonts.rounded ? { fontFamily: fonts.rounded } : null,
        align ? { textAlign: align } : null,
        style,
        sized,
      ]}
    />
  );
}
