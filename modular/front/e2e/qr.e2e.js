import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, ingresar, novedad, simularIa, SIN_SESION, test } from './apoyo.js'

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

test.describe('con la app guardada en el teléfono', () => {
  test.use({ serviceWorkers: 'allow' })

  test('con AWS apagado se escanea un animal nunca abierto, se graba y después se revisa', async ({ page, context, browser, camara, cuenta }) => {
    const mora = await cuenta.registrar('Mora', 'EC-001')
    const otro = await (await browser.newContext({ storageState: await context.storageState() })).newPage() // la etiqueta sale de otro equipo
    await otro.goto(new URL(`/animales/${mora.id}`, test.info().project.use.baseURL).href)
    await otro.getByRole('button', { name: 'Ver QR' }).click()
    const descarga = otro.waitForEvent('download')
    await otro.getByRole('link', { name: 'Descargar' }).click()
    await mostrar(await (await descarga).path(), camara, context)
    await otro.context().close()

    await page.goto('/')
    await expect(page.getByText('1 animal')).toBeAttached()
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    const apagado = (pedido) => pedido.fulfill({ status: 500, json: { message: 'Internal Server Error' } })
    await context.route('**/*', apagado)
    await page.goto('/escanear')
    await page.waitForURL(`**/animales/${mora.id}`)
    await expect(page.getByText(/su historial no está en este teléfono/)).toBeVisible()
    await page.getByRole('link', { name: 'Dictar novedad' }).click()
    await page.getByRole('button', { name: 'Detener y revisar' }).click()
    await expect(page.getByRole('heading', { name: 'Tu grabación quedó en el teléfono' })).toBeVisible()
    await page.getByRole('link', { name: 'Ver lo que falta subir' }).click()

    await context.unroute('**/*', apagado)
    await simularIa(page, { texto: 'Cojea', novedades: [novedad([mora], 'Cojea')] })
    await page.getByRole('link', { name: 'Revisar y guardar' }).click()
    await page.getByRole('button', { name: 'Guardar todo' }).click()
    await expect.poll(async () => (await cuenta.leer(`/api/bitacoras?animal_id=${mora.id}&desde=2000-01-01&hasta=2999-01-01`)).map(({ nota }) => nota)).toEqual(['Cojea'])
    await page.goto('/sin-conexion')
    await expect(page.getByText('Todo lo que anotaste ya está en la finca.')).toBeVisible()
  })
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
