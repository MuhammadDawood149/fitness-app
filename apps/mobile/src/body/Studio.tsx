// The soft light behind the 3D body.
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '@/theme';

export function Studio() {
  const { studioTop, studioBottom, studioLight } = useColors();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
      <Defs>
        <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={studioTop} />
          <Stop offset="1" stopColor={studioBottom} />
        </LinearGradient>
        <RadialGradient id="light" cx="72%" cy="34%" rx="110%" ry="55%">
          <Stop offset="0" stopColor={studioLight} />
          <Stop offset="1" stopColor={studioLight} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#wall)" />
      <Rect width="100%" height="100%" fill="url(#light)" />
    </Svg>
  );
}
