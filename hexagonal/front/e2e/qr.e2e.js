import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, ingresar, SIN_SESION, test } from './apoyo.js'

// Pone la etiqueta descargada frente a la cámara
async function mostrar(etiqueta, camara, context) {
  const imagen = (await readFile(etiqueta)).toString('base64')
  const mesa = await context.newPage()
  await mesa.setViewportSize({ width: 640, height: 480 })
  await mesa.setContent(`<body style="margin:0;height:100vh;display:grid;place-content:center"><img width="150" src="data:image/png;base64,${imagen}">`)
  await mesa.screenshot({ path: camara, type: 'jpeg', quality: 100, scale: 'css' })
  await mesa.close()
}

test('CP-04: registrar un animal, descargar su QR y escanearlo con la cámara', async ({ page, context, camara, cuenta }) => {
  await cuenta.registrar('Mora', 'EC-002') // se llama igual: solo el código los distingue
  await page.goto('/')
  await page.getByRole('link', { name: 'Registrar animal' }).click()
  await page.getByLabel('Arete').fill('EC-001')
  await page.getByLabel('Nombre (opcional)').fill('Mora')
  await page.getByRole('button', { name: 'Guardar animal' }).click()
  await expect(page.getByText('Mora ya tiene su ficha')).toBeVisible()
  const ficha = new URL(page.url()).pathname

  await page.getByRole('button', { name: 'Ver QR' }).click()
  const descarga = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Descargar' }).click()
  const etiqueta = await descarga
  expect(etiqueta.suggestedFilename()).toBe('qr-EC-001.png')
  await mostrar(await etiqueta.path(), camara, context)

  await page.goto('/')
  await page.getByRole('link', { name: 'Escanear QR' }).click()
  await page.waitForURL(`**${ficha}`)
  await expect(page.getByRole('heading', { name: 'Mora' })).toBeVisible()
})

test.describe('sin sesión', () => {
  test.use({ storageState: SIN_SESION })

  test('CP-05: el QR pide entrar antes de mostrar al animal, y uno desconocido solo avisa', async ({ page, cuenta }) => {
    const mora = await cuenta.registrar('Mora', 'EC-001')
    await page.goto(`/qr/${mora.qr}`)
    await expect(page.getByRole('heading', { name: 'Ingresa para ver la ficha' })).toBeVisible()
    await expect(page.getByText('Mora')).toBeHidden()
    await ingresar(page, cuenta)
    await expect(page.getByRole('heading', { name: 'Mora' })).toBeVisible()

    await page.goto(`/qr/${randomUUID()}`)
    await expect(page.getByRole('alert')).toContainText('No conocemos este código')
  })
})
