/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{vue,js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#7c3aed',
        },
        status: {
          moving: '#10B981',
          idle: '#F59E0B',
          offline: '#64748B',
          alert: '#F43F5E',
        },
      },
      boxShadow: {
        panel: '0 16px 40px -12px rgba(0, 0, 0, 0.45)',
      },
      borderRadius: {
        panel: '16px',
        card: '12px',
      },
    },
  },
  plugins: [],
};
