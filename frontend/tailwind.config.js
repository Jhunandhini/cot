/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ['"IBM Plex Mono"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
        sans: ['"Inter"', 'system-ui', 'sans-serif'],
      },
      colors: {
        cot: '#4F46E5',        // muted indigo
        standard: '#D97706',   // muted amber
        bg: '#FAFAFA',         // near-white
        ink: '#18181B',        // ink-black
        border: '#E4E4E7',     // flat 1px border
      }
    },
  },
  plugins: [],
}
