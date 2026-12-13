/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx}', './components/**/*.{js,jsx}', './lib/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#BA1818', dark: '#8f1111', light: '#d64545' },
        ink: { DEFAULT: '#333333', soft: '#666666', mute: '#999999' },
        paper: '#f8f8f8',
      },
      fontFamily: {
        heading: ['Heebo', 'Noto Sans Bengali', 'Hind Siliguri', 'sans-serif'],
        body: ['Arimo', 'Noto Sans Bengali', 'Hind Siliguri', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
