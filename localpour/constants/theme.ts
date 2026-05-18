export const colors = {
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EDE6',
  surfaceWarm: '#F8F3EC',
  primary: '#2C1810',      // deep espresso brown
  primaryLight: '#4A2E22', // lighter espresso
  accent: '#C47D3E',       // warm caramel
  accentLight: '#E8A96A',  // light caramel
  accentPale: '#F5E6D3',   // pale caramel tint
  text: '#1A1108',
  textSecondary: '#6B5744',
  textMuted: '#9C8070',
  border: '#E5DDD4',
  borderLight: '#EFE9E1',
  rating: '#C47D3E',       // star/rating color
  error: '#C0392B',
  success: '#27AE60',
};

export const fonts = {
  heading: 'PlayfairDisplay_700Bold',
  headingRegular: 'PlayfairDisplay_400Regular',
  body: 'Inter_400Regular',
  bodySemibold: 'Inter_600SemiBold',
  bodyMedium: 'Inter_500Medium',
};

export const typography = {
  fontSizes: {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    xxl: 30,
    xxxl: 40,
  },
  fontWeights: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const shadows = {
  sm: {
    shadowColor: '#2C1810',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#2C1810',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10,
    shadowRadius: 10,
    elevation: 4,
  },
  lg: {
    shadowColor: '#2C1810',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8,
  },
};
