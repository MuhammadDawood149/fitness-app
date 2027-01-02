// The big narrow headline: "713", "Goal", "Push".
import { StyleSheet } from 'react-native';
import { font, fontSize, themed } from '@/theme';
import { Text } from './Text';

type Props = {
  children: string;
  spoken?: string;
  /** For a longer title that needs more than one line. */
  small?: boolean;
};

export function Headline({ children, spoken, small = false }: Props) {
  const styles = useStyles();
  // A short word or number is as big as it can be; anything longer gets smaller, and may wrap.
  const long = small || children.length > 7;
  const longest = small || children.length > 12;
  return (
    <Text
      style={[styles.big, long && styles.medium, longest && styles.small]}
      accessibilityRole="header"
      accessibilityLabel={spoken}
      numberOfLines={long ? undefined : 1}
      adjustsFontSizeToFit={!long}
      maxFontSizeMultiplier={long ? 1.5 : 1.1}
    >
      {children}
    </Text>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    big: {
      fontFamily: font.headline,
      fontWeight: '700',
      fontSize: fontSize.hero,
      // Room for the tails of letters such as y: Android cuts off what is outside the line.
      lineHeight: fontSize.hero * 1.2,
      marginVertical: -fontSize.hero * 0.1,
      letterSpacing: -1.5,
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    medium: {
      fontSize: fontSize.big,
      lineHeight: fontSize.big * 1.2,
      letterSpacing: -1,
      marginVertical: -fontSize.big * 0.075,
    },
    small: {
      fontSize: fontSize.title,
      lineHeight: fontSize.title * 1.2,
      letterSpacing: -0.5,
      marginVertical: -fontSize.title * 0.06,
    },
  }),
);
