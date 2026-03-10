/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        terminal: {
          bg: '#1a1a2e',
          text: '#e0e0e0',
          prompt: '#4fc3f7',
          success: '#69f0ae',
          error: '#ff5252',
          info: '#ffd54f',
        },
        canvas: {
          bg: '#0f172a',
          grid: '#1e293b',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      }
    },
  },
  plugins: [],
}
