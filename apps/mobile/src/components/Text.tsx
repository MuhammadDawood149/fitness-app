// Text in the app's own font. Use this instead of React Native's Text.
import { StyleSheet, Text as PlainText, type TextProps } from 'react-native';
import { font } from '@/theme';

export function Text({ style, ...props }: TextProps) {
  return <PlainText {...props} style={[styles.text, style]} />;
}

const styles = StyleSheet.create({ text: { fontFamily: font.text } });
