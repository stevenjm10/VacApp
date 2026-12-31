import { defineConfig, devices } from '@playwright/test'

// Pruebas de punta a punta (VAC-48). La app debe estar encendida: `docker compose up` en hexagonal
export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.e2e.js', // Vitest no las toma: solo busca *.test y *.spec
  fullyParallel: true, // cada prueba estrena su finca: no se estorban
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0, // si pasa al segundo intento, el reporte la marca como inestable
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.URL_APP ?? 'http://localhost:5173',
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil', // «hoy» es el mismo día en el navegador y en la base
    permissions: ['camera', 'microphone'],
    serviceWorkers: 'block', // podrían responder con algo guardado; lo de sin conexión lo activa en su prueba
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'movil', use: devices['Pixel 7'] },
    { name: 'escritorio', use: devices['Desktop Chrome'] },
  ],
})
