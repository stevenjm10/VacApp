import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  test: { coverage: { include: ['src/**'], reporter: ['text', 'lcov'] } },
  server: {
    watch: { usePolling: true }, // en Windows, Docker no avisa de los cambios de archivos
    proxy: {
      '/api': {
        target: process.env.API_URL || 'http://localhost:8000',
        rewrite: (ruta) => ruta.replace(/^\/api/, ''),
      },
    },
  },
})
