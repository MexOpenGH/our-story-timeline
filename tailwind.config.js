/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,html}', './public/legacy-template.html'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Noto Sans Lao"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Lao"', 'system-ui', 'sans-serif'],
      },
      colors: {
        obsidian: '#0D0B0A',
        espresso: '#161210',
        charcoal: '#1F1A17',
        cream: '#F4EFEA',
        sand: '#C8BBAE',
        rosegold: '#D8A48F',
        amberGlow: '#E6B88A',
      },
      animation: {
        'pulse-slow': 'pulse 6s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        float: 'float 8s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
      },
    },
  },
  plugins: [],
};
