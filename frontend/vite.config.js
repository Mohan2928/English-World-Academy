import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const certFile = path.resolve(__dirname, 'certs/localhost.pem')
const keyFile = path.resolve(__dirname, 'certs/localhost-key.pem')
const hasLocalCerts = fs.existsSync(certFile) && fs.existsSync(keyFile)

const backendUrl = process.env.VITE_BACKEND_URL || 'http://127.0.0.1:8000'
const proxyHeaders = {
  'X-Forwarded-Proto': 'https',
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(!hasLocalCerts ? [basicSsl()] : []),
  ],
  server: {
    https: hasLocalCerts
      ? {
          cert: fs.readFileSync(certFile),
          key: fs.readFileSync(keyFile),
        }
      : true,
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
