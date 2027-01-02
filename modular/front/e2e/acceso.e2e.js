import { randomUUID } from 'node:crypto'
import { expect, ingresar, SIN_SESION, test } from './apoyo.js'

test.use({ storageState: SIN_SESION })

test('CP-01: crear una cuenta, salir y volver a entrar', async ({ page }) => {
  const finca = `Finca ${randomUUID()}`
  const persona = { correo: `${randomUUID()}@ejemplo.com`, clave: 'solo-prueba' }
  const suFinca = page.getByRole('main').getByRole('link', { name: finca })

  await page.goto('/')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.getByLabel('Nombre de la finca').fill(finca)
  await page.getByLabel('Tu nombre').fill('Ana Pérez')
  await page.getByLabel('Correo o teléfono').fill(persona.correo)
  await page.getByLabel('Contraseña', { exact: true }).fill(persona.clave)
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('heading', { name: /, Ana$/ })).toBeVisible()

  await suFinca.click()
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
  await page.getByRole('button', { name: 'Sí, cerrar sesión' }).click()
  await ingresar(page, { ...persona, clave: 'otra-clave' })
  await expect(page.getByRole('alert')).toContainText('No pudimos iniciar sesión')

  await ingresar(page, persona)
  await expect(suFinca).toBeVisible()
})

test('sin sesión pide entrar y después abre la pantalla pedida', async ({ page, cuenta }) => {
  await page.goto('/bitacora')
  await expect(page.getByRole('heading', { name: 'Ingresa a tu finca' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Bitácora' })).toBeHidden()

  await ingresar(page, cuenta)
  await expect(page.getByRole('heading', { name: 'Bitácora' })).toBeVisible()
})
