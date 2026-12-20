/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: { DEFAULT: '#FFF8EE', deep: '#F8EBD5' },
        blush: '#FCE7F3',
        petal: { DEFAULT: '#F9B4CD', deep: '#D9789E' },
        sage: { DEFAULT: '#BFD6B5', deep: '#86A97C' },
        wood: { DEFAULT: '#D9A87A', light: '#F1DEC3', deep: '#8B6242' },
        honey: '#FFE7A8',
        lavender: '#C9C5F2',
        ink: '#5E4636',
        night: '#2E2A5C',
      },
      fontFamily: {
        sans: ['Nunito', 'ui-rounded', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};