import { Platform } from 'react-native';

export interface ThemeColors {
  parchment: string;
  paperSheet: string;
  paperFold: string;
  ink: string;
  inkMuted: string;
  inkLight: string;
  rule: string;
  ruleDark: string;
  shadow: string;
  onAccent: string;
  forest: string;
  forestLight: string;
  terracotta: string;
  terracottaLight: string;
  brass: string;
  brassLight: string;
}

export const PAPER_COLORS: ThemeColors = {
  parchment: '#E6DEC3',
  paperSheet: '#FFF8E7',
  paperFold: '#D5C7A3',
  ink: '#1A1817',
  inkMuted: '#4A433B',
  inkLight: '#6E6458',
  rule: '#1A1817',
  ruleDark: '#1A1817',
  shadow: '#1A1817',
  onAccent: '#FFF8E7',
  forest: '#3A7D44',
  forestLight: '#CBE6CE',
  terracotta: '#C84630',
  terracottaLight: '#F9D6CE',
  brass: '#D99B26',
  brassLight: '#FBECC8',
};

export const DISCO_COLORS: ThemeColors = {
  parchment: '#120B22',
  paperSheet: '#22153D',
  paperFold: '#34205C',
  ink: '#F8EEFF',
  inkMuted: '#D1BCEB',
  inkLight: '#A58AC9',
  rule: '#B5179E',
  ruleDark: '#F72585',
  shadow: '#06030D',
  onAccent: '#120B22',
  forest: '#00D4B6',
  forestLight: '#103B44',
  terracotta: '#F72585',
  terracottaLight: '#471230',
  brass: '#FFD166',
  brassLight: '#3D2E10',
};

export function getThemeColors(guideId: string): ThemeColors {
  return guideId === 'disco-dancer' ? DISCO_COLORS : PAPER_COLORS;
}

const PIXEL_MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const PAPER_FONTS = {
  serif: PIXEL_MONO,
  mono: PIXEL_MONO,
};
