/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
      colors: {
        primary: {
          DEFAULT: '#2563EB',
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
        },
        success: '#10B861',
        warning: '#F59E0B',
        error: '#EF4444',
        text: 'var(--muted)',
        bg: 'var(--canvas)',
        border: 'rgb(var(--line) / <alpha-value>)',
      },
      // Keep white type on photos and buttons independent of the panel color.
      backgroundColor: {
        white: 'rgb(var(--panel) / <alpha-value>)',
        gray: { 50: 'var(--soft)', 100: 'var(--inset)', 200: 'var(--skeleton)', 300: 'var(--faint)' },
        slate: { 50: 'var(--soft)' },
        primary: { 50: 'rgb(var(--tint) / <alpha-value>)', 100: 'var(--tint-strong)' },
        blue: { 50: 'rgb(var(--tint))' },
        red: { 50: 'var(--danger-bg)', 100: 'var(--danger-fill)' },
        green: { 50: 'var(--success-bg)' },
        amber: { 50: 'var(--warning-bg)' },
      },
      textColor: {
        gray: {
          200: 'var(--faint)',
          300: 'var(--faint)',
          400: 'var(--hint)',
          500: 'var(--muted)',
          600: 'var(--secondary)',
          700: 'var(--secondary)',
          800: 'var(--ink)',
          900: 'var(--ink)',
        },
        slate: { 500: 'var(--muted)', 600: 'var(--secondary)', 800: 'var(--ink)' },
        primary: { 600: 'var(--link)', 700: 'var(--link-hover)', 900: 'var(--ink)' },
        amber: { 800: 'var(--warning-ink)', 900: 'var(--warning-ink)' },
        green: { 700: 'var(--success-ink)', 800: 'var(--success-ink)' },
        red: { 400: 'var(--danger-ink)', 600: 'var(--danger-ink)', 700: 'var(--danger-ink)' },
        error: 'var(--danger-ink)',
        success: 'var(--success-ink)',
      },
      borderColor: {
        DEFAULT: 'rgb(var(--line))',
        gray: { 200: 'rgb(var(--line))', 300: 'var(--outline)', 400: 'var(--muted)' },
        primary: { 200: 'var(--link-border)', 300: 'var(--link-border)', 400: 'var(--link)' },
        amber: { 200: 'var(--warning-border)', 300: 'var(--warning-border)' },
        red: { 200: 'var(--danger-fill)' },
      },
      placeholderColor: {
        gray: { 400: 'var(--hint)' },
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
      },
      borderRadius: {
        xl: '12px',
        '2xl': '16px',
      },
    },
  },
  plugins: [],
}
