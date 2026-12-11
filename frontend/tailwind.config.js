/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#05080f',
          900: '#070c17',
          850: '#0a1122',
          800: '#0d1628',
          700: '#131f38',
          600: '#1b2a4a',
          500: '#24365e',
          400: '#33487a',
        },
        brand: {
          DEFAULT: '#2563eb',
          light: '#3b82f6',
          dark: '#1d4ed8',
          glow: '#60a5fa',
        },
        accent: {
          DEFAULT: '#22d3ee',
          soft: '#67e8f9',
        },
        pitch: {
          DEFAULT: '#16a34a',
          light: '#4ade80',
        },
        danger: '#ef4444',
        warn: '#f59e0b',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Barlow Condensed"', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 10px 40px -18px rgba(2, 6, 23, 0.95)',
        glow: '0 0 0 1px rgba(37, 99, 235, 0.4), 0 12px 40px -12px rgba(37, 99, 235, 0.55)',
      },
      backgroundImage: {
        'grid-fade':
          'linear-gradient(180deg, rgba(37,99,235,0.14) 0%, rgba(5,8,15,0) 55%), radial-gradient(1200px 600px at 10% -10%, rgba(34,211,238,0.14), transparent 60%)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.6)', opacity: '0' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateX(-10px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.45s ease-out both',
        'fade-in': 'fade-in 0.4s ease-out both',
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-in': 'slide-in 0.35s ease-out both',
      },
    },
  },
  plugins: [],
};
