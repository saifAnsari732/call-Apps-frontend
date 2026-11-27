/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  // NOTE: Update this to include the paths to all of your component files.
  content: [
    "./src/app/**/*.{js,jsx,ts,tsx}",
    "./src/components/**/*.{js,jsx,ts,tsx}",
    "./src/features/**/*.{js,jsx,ts,tsx}"
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontSize: {
        xxs: ['10px', { lineHeight: '14px' }],
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'Plus Jakarta Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'Menlo', 'monospace'],
      },
      colors: {
        oil: {
          light: '#FFF1F2', // rose-50
          DEFAULT: '#FB7185', // rose-400 soft light pink
          dark: '#F43F5E', // rose-500
          deep: '#475569', // slate-600
        },
        brand: {
          primary: '#FB7185',
          dark: '#1E293B',
          accent: '#10B981',
        }
      },
    },
  },
  plugins: [],
}
