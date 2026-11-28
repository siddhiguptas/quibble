export type MascotVariant = 'quibble' | 'clause' | 'slouch' | 'dread' | 'relay';

export interface MascotProps {
  variant: MascotVariant;
  size?: number | string;
  trackMouse?: boolean;
  className?: string;
  onClick?: () => void;
  badge?: string;
  roleTitle?: string;
  expression?: 'default' | 'suspicious' | 'panicked' | 'sleepy' | 'smug';
  pupilOffset?: { readonly x: number; readonly y: number };
  blinkScaleY?: number;
  disableAnimation?: boolean;
  colorTheme?: 'light' | 'dark';
}

export interface EyeState {
  offsetX: number;
  offsetY: number;
  isBlinking: boolean;
}
