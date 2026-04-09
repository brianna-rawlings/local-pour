export const colors = {
  background: '#FAF7F2',
  surface: '#FFFFFF',
  surfaceAlt: '#F2EDE6',
  primary: '#2C1810',      // deep espresso brown
  accent: '#C47D3E',       // warm caramel
  accentLight: '#E8A96A',  // light caramel
  text: '#1A1108',
  textSecondary: '#6B5744',
  textMuted: '#9C8070',
  border: '#E5DDD4',
  rating: '#C47D3E',       // star/rating color
  error: '#C0392B',
  success: '#27AE60',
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
