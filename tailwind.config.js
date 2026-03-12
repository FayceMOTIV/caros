export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        base: '#090A0F',
        surface: '#141720',
        primary: { DEFAULT: '#2563EB', hover: '#1D4ED8' },
        border: '#1F2937',
      }
    }
  },
  plugins: [require('@tailwindcss/forms')]
}
