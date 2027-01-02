// Text in the app's own font and colour. Use this instead of React Native's Text.
import type { ReactNode } from 'react';
import { StyleSheet, Text as PlainText, type TextProps } from 'react-native';
import { language } from '@/i18n/language';
import { font, fontSize, themed } from '@/theme';

export function Text({ style, ...props }: TextProps) {
  const styles = useStyles();
  const all = [styles.text, style];
  return <PlainText {...props} style={hasUrdu(props.children) ? [all, urduStyle(all)] : all} />;
}

/** Any text with an Urdu letter in it, in both languages: a user may write a name in Urdu. */
function hasUrdu(children: ReactNode): boolean {
  if (typeof children === 'string') return /[\u0600-\u06FF]/.test(children);
  if (Array.isArray(children)) return children.some(hasUrdu);
  // A component that makes the text itself, such as Trans: it uses the language of the app.
  return typeof children === 'object' && children !== null && language === 'ur';
}

/**
 * Nastaliq letters hang below each other, so a line needs about twice its text size, or Android
 * cuts them off (FR-7.5). Big headlines get smaller to make up for that.
 */
function urduStyle(style: TextProps['style']): TextProps['style'] {
  const { fontSize: size = fontSize.body, fontWeight } = StyleSheet.flatten(style) ?? {};
  const urduSize = size >= fontSize.title ? size * 0.55 : size * 0.95;
  return {
    fontFamily: font.urdu,
    fontWeight: fontWeight === '600' || fontWeight === '700' ? '700' : '400',
    fontSize: urduSize,
    lineHeight: urduSize * 2.2,
    letterSpacing: 0,
    marginVertical: 0,
  };
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: { fontFamily: font.text, fontSize: fontSize.body, color: colors.text },
  }),
);
