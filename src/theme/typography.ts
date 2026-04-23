import type { TextStyle } from 'react-native';

export const typography = {
  displayLg: { fontSize: 40, lineHeight: 44, fontWeight: '800' } satisfies TextStyle,
  display: { fontSize: 32, lineHeight: 36, fontWeight: '700' } satisfies TextStyle,
  h1: { fontSize: 24, lineHeight: 28, fontWeight: '700' } satisfies TextStyle,
  h2: { fontSize: 20, lineHeight: 24, fontWeight: '700' } satisfies TextStyle,
  h3: { fontSize: 17, lineHeight: 22, fontWeight: '600' } satisfies TextStyle,
  body: { fontSize: 15, lineHeight: 20, fontWeight: '400' } satisfies TextStyle,
  bodyBold: { fontSize: 15, lineHeight: 20, fontWeight: '600' } satisfies TextStyle,
  caption: { fontSize: 13, lineHeight: 16, fontWeight: '500' } satisfies TextStyle,
  label: { fontSize: 12, lineHeight: 14, fontWeight: '600', letterSpacing: 0.4 } satisfies TextStyle,
  mono: { fontSize: 13, lineHeight: 16, fontFamily: 'Courier' } satisfies TextStyle,
};
