/** @type {import('tailwindcss').Config} */
const token = (name) => `hsl(var(--${name}))`;

module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      borderRadius: { card: '16px', control: '12px' },
      colors: {
        border: token('border'),
        input: token('input'),
        ring: token('ring'),
        background: token('background'),
        foreground: token('foreground'),
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground') },
        secondary: { DEFAULT: token('secondary'), foreground: token('secondary-foreground') },
        destructive: { DEFAULT: token('destructive'), foreground: token('destructive-foreground') },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        popover: { DEFAULT: token('popover'), foreground: token('popover-foreground') },
        card: { DEFAULT: token('card'), foreground: token('card-foreground') },
        brand: {
          DEFAULT: token('brand'),
          foreground: token('brand-foreground'),
          tint: token('brand-tint'),
        },
        'info-tint': token('info-tint'),
        emergency: '#D32F2F',
        safe: '#2E7D32',
        overdue: '#BF5B00',
        missing: '#8E1C1C',
        drill: '#1565C0',
      },
    },
  },
  plugins: [],
};
