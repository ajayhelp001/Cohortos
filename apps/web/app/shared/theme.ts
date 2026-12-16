import { type CSSProperties } from 'react';
import { lightness } from './color';
import { type Branding } from './types';
export const base = {
  displayName: 'CohortOS',
  name: 'CohortOS',
  tagline: 'Teach better. Manage smarter.',
  primary: '#635BDF',
  secondary: '#8270F5',
  logoUrl: null,
  id: '',
  slug: '',
};
export function foreground(brand: Branding, key: 'primary' | 'secondary') {
  const custom = key === 'primary' ? brand.primaryText : brand.secondaryText;
  return custom ?? (lightness(brand[key]) > 0.25 ? '#111111' : '#FFFFFF');
}
export function brandTheme(brand: Branding) {
  return {
    '--brand': brand.primary,
    '--brand2': brand.secondary,
    '--ink': foreground(brand, 'primary'),
    '--ink2': foreground(brand, 'secondary'),
  } as CSSProperties;
}
