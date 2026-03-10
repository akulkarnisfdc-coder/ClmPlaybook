/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        dark: {
          900: '#0a0c10',
          800: '#0f1117',
          750: '#141720',
          700: '#1a1f2e',
          600: '#232838',
          500: '#2d3347',
          400: '#3d4558',
        },
        brand: {
          500: '#6366f1',
          600: '#5558e3',
          400: '#818cf8',
        },
      },
    },
  },
  plugins: [],
};
