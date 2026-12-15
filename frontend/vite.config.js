import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const backendUrl = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
const proxyHeaders = {
  'X-Forwarded-Proto': 'https',
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    https: false,
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
        headers: proxyHeaders,
      },
      '/media': {
        target: backendUrl,
        changeOrigin: true,
        headers: proxyHeaders,
      },
      '/static': {
        target: backendUrl,
        changeOrigin: true,
        headers: proxyHeaders,
      },
    },
  },
})
