// Text in the app's own font and colour. Use this instead of React Native's Text.
import { StyleSheet, Text as PlainText, type TextProps } from 'react-native';
import { font, fontSize, themed } from '@/theme';

export function Text({ style, ...props }: TextProps) {
  const styles = useStyles();
  return <PlainText {...props} style={[styles.text, style]} />;
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    text: { fontFamily: font.text, fontSize: fontSize.body, color: colors.text },
  }),
);
