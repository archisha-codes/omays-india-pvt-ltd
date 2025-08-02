/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      keyframes: {
        smoke1: {
          '0%': { opacity: '0.5', transform: 'translateY(0px) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-20px) scale(1.5)' },
        },
        smoke2: {
          '0%': { opacity: '0.3', transform: 'translateY(0px) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-30px) scale(1.7)' },
        },
        smoke3: {
          '0%': { opacity: '0.4', transform: 'translateY(0px) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-25px) scale(1.6)' },
        },
      },
      animation: {
        smoke1: 'smoke1 1.2s ease-out infinite',
        smoke2: 'smoke2 1.5s ease-out infinite',
        smoke3: 'smoke3 1.3s ease-out infinite',
      },
    },
  },
  plugins: [],
};
