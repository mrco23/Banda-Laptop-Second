import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Vite only exposes VITE_* to the browser. API_URL is exposed on its own here,
  // without widening envPrefix, so other unprefixed variables stay server-side.
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'import.meta.env.API_URL': JSON.stringify(env.API_URL || ''),
    },
  }
})
