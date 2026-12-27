export interface ThemeColors {
  background: string;
  chrome: string;
  surface: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  separator: string;
  primary: string;
  primaryText: string;
  primaryPressed: string;
  primarySoft: string;
  onPrimary: string;
  onDestructive: string;
  good: string;
  goodSoft: string;
  dueSoon: string;
  dueSoonText: string;
  dueSoonSoft: string;
  overdue: string;
  overdueSoft: string;
  tabBar: string;
  tabBarBorder: string;
  backdrop: string;
  shadow: string;
  inputBackground: string;
  switchThumb: string;
}

export const DARK_COLORS: ThemeColors = {
  background: '#252C37',
  chrome: '#1D232C',
  surface: '#2D3644',
  surfaceSecondary: '#343E4E',
  surfaceElevated: '#2D3644',
  text: '#F4F6F8',
  textSecondary: '#9BA6B5',
  textTertiary: '#738092',
  border: '#3A4556',
  separator: '#3A4556',
  primary: '#F8C61E',
  primaryText: '#F8C61E',
  primaryPressed: '#DFB012',
  primarySoft: 'rgba(248, 198, 30, 0.14)',
  onPrimary: '#252C37',
  onDestructive: '#FFFFFF',
  good: '#22C55E',
  goodSoft: 'rgba(34, 197, 94, 0.14)',
  dueSoon: '#F97316',
  dueSoonText: '#F97316',
  dueSoonSoft: 'rgba(249, 115, 22, 0.14)',
  overdue: '#EF4444',
  overdueSoft: 'rgba(239, 68, 68, 0.14)',
  tabBar: '#1D232C',
  tabBarBorder: '#3A4556',
  backdrop: 'rgba(13, 17, 23, 0.72)',
  shadow: '#000000',
  inputBackground: '#343E4E',
  switchThumb: '#F4F6F8',
};

export const LIGHT_COLORS: ThemeColors = {
  background: '#F4F6F8',
  chrome: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceSecondary: '#E8EDF2',
  surfaceElevated: '#FFFFFF',
  text: '#252C37',
  textSecondary: '#5B6778',
  textTertiary: '#8592A3',
  border: '#DCE2EA',
  separator: '#E6EBF1',
  primary: '#F8C61E',
  primaryText: '#A16207',
  primaryPressed: '#DFB012',
  primarySoft: 'rgba(248, 198, 30, 0.18)',
  onPrimary: '#252C37',
  onDestructive: '#FFFFFF',
  good: '#16A34A',
  goodSoft: '#DCFCE7',
  dueSoon: '#F97316',
  dueSoonText: '#EA580C',
  dueSoonSoft: '#FFEDD5',
  overdue: '#EF4444',
  overdueSoft: '#FEE2E2',
  tabBar: '#FFFFFF',
  tabBarBorder: '#DCE2EA',
  backdrop: 'rgba(37, 44, 55, 0.45)',
  shadow: '#252C37',
  inputBackground: '#E8EDF2',
  switchThumb: '#FFFFFF',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const RADIUS = {
  sm: 10,
  md: 12,
  card: 16,
  sheet: 24,
  pill: 999,
} as const;
