export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        peach: {
          50: '#f0fdf4',
          100: '#e8f5e9',
          200: '#c8e6c9',
          300: '#a5d6a7',
          400: '#66bb6a',
          500: '#2f8d46',
          600: '#277a3c',
          700: '#1e622f',
          800: '#164a23',
          900: '#0e3217',
        },
        gfg: {
          50: '#f0fdf4',
          100: '#e8f5e9',
          200: '#c8e6c9',
          300: '#a5d6a7',
          400: '#66bb6a',
          500: '#2f8d46',
          600: '#277a3c',
          700: '#1e622f',
          800: '#164a23',
          900: '#0e3217',
        },
      },
      boxShadow: {
        '2xs': '0 1px 2px 0 rgba(17, 24, 39, 0.04)',
        'xs': '0 1px 3px 0 rgba(17, 24, 39, 0.06), 0 1px 2px -1px rgba(17, 24, 39, 0.04)',
        'glass': '0 1px 3px rgba(17, 24, 39, 0.04), 0 10px 28px -6px rgba(47, 141, 70, 0.07)',
        'green-glow': '0 8px 22px -6px rgba(47, 141, 70, 0.42)',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        modalIn: {
          '0%': { opacity: '0', transform: 'scale(0.97) translateY(6px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        floatSlow: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -10px, 0)' },
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.28s ease-out both',
        'modal-in': 'modalIn 0.22s ease-out both',
        'float-slow': 'floatSlow 12s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
