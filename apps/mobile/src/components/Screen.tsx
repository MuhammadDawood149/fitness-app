// The frame around every screen: safe area (notch, status bar), padding, scrolling when the
// keyboard is open on small phones (NFR-0.12: 5 to 7 inch screens).
//
// With a `hero`, the top of the screen has a big headline and shows the 3D body behind it. The
// rest lies on a sheet with round corners, which slides over the body when you scroll.
import { useRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  type ScrollViewInstance,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { DESIGN_SCREEN, useBody, useStage, type BodyWish } from '@/body/stage';
import { fontSize, radius, spacing, themed } from '@/theme';
import { Headline } from './Headline';

export type Hero = {
  /** The row at the top, such as Back or the name of the user. */
  top?: ReactNode;
  title: string;
  /** What screen readers say instead of the title. */
  spokenTitle?: string;
  /** Next to the body, below the title. */
  notes?: ReactNode;
  /** What the 3D body does. Keep it in a constant or useMemo. */
  body: BodyWish;
  /** Where the sheet starts, on the design's screen of 850 points. */
  height?: number;
};

type Props = {
  children: ReactNode;
  centered?: boolean;
  /** Stays visible at the bottom while the rest scrolls. */
  footer?: ReactNode;
  hero?: Hero;
};

/** Head and shoulders at the right, looking over the sheet. */
export const BUST: BodyWish = { x: 312, feetY: 712, size: 320, turn: -0.42 };
const SHORT_HERO = 296;
/** Room below the box that is typed in, so a hint or the next line shows too. */
const BELOW_INPUT = 64;

export function Screen({ children, centered = false, footer, hero }: Props) {
  const styles = useStyles();
  const { height } = useWindowDimensions();
  const { failed } = useStage();
  const { bottom } = useSafeAreaInsets();
  const scroller = useRef<ScrollViewInstance>(null);
  const scrolled = useRef(0);
  useBody(hero?.body ?? null);
  const bodyShown = hero !== undefined && !failed;
  // Without the body there is no reason for a tall top.
  const heroHeight = failed ? SHORT_HERO * 0.7 : (hero?.height ?? SHORT_HERO);
  /** The keyboard opened and made the screen shorter: brings the box that is typed in into view. */
  function showInput() {
    const input = TextInput.State.currentlyFocusedInput();
    const list = scroller.current?.getNativeScrollRef();
    if (!input || !list) return;
    list.measureInWindow((_x, top, _w, listHeight) =>
      input.measureInWindow((_ix, inputTop, _iw, inputHeight) => {
        const hidden = inputTop + inputHeight + BELOW_INPUT - (top + listHeight);
        if (hidden > 0) scroller.current?.scrollTo({ y: scrolled.current + hidden });
      }),
    );
  }

  return (
    <SafeAreaView style={[styles.safe, bodyShown && styles.clear]}>
      {/* The sheet goes on behind the phone's own bar, or the body's feet show there. */}
      {hero ? <View style={[styles.below, { height: bottom }]} /> : null}
      {/* Newer Android versions lay the keyboard over the app, like iPhones do. */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          ref={scroller}
          onLayout={showInput}
          onScroll={({ nativeEvent }) => (scrolled.current = nativeEvent.contentOffset.y)}
          scrollEventThrottle={16}
          contentContainerStyle={hero ? styles.grow : [styles.content, centered && styles.centered]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {hero ? (
            <>
              <View
                style={[styles.hero, { minHeight: (heroHeight / DESIGN_SCREEN.height) * height }]}
              >
                {hero.top ? <View style={styles.top}>{hero.top}</View> : null}
                <View style={hero.body.size < BUST.size && styles.beside}>
                  <Headline spoken={hero.spokenTitle}>{hero.title}</Headline>
                </View>
                {hero.notes ? <View style={styles.notes}>{hero.notes}</View> : null}
              </View>
              <View style={[styles.content, styles.sheet]}>{children}</View>
            </>
          ) : (
            children
          )}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = themed((colors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    clear: { backgroundColor: 'transparent' },
    flex: { flex: 1 },
    grow: { flexGrow: 1 },
    content: { flexGrow: 1, padding: spacing.lg, gap: spacing.md },
    centered: { justifyContent: 'center' },
    hero: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
    top: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    /** Next to the whole body, instead of above the head. */
    beside: { maxWidth: '56%' },
    notes: { maxWidth: '52%', gap: spacing.xs, marginTop: spacing.xs },
    sheet: {
      borderTopLeftRadius: radius.sheet,
      borderTopRightRadius: radius.sheet,
      backgroundColor: colors.background,
    },
    footer: { backgroundColor: colors.background },
    below: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: colors.background,
    },
  }),
);

/** Text next to the body. */
export const useHeroText = themed((colors) =>
  StyleSheet.create({
    line: { fontSize: fontSize.body, color: colors.text, lineHeight: 23 },
    small: { fontSize: fontSize.small, color: colors.textMuted, lineHeight: 20 },
  }),
);
