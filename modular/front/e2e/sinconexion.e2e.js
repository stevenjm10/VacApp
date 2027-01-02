import { dia, expect, test } from './apoyo.js'

async function anotar(page, nota) {
  await page.getByLabel('Animal', { exact: true }).selectOption({ label: 'Mora' })
  await page.getByLabel('Qué pasó').fill(nota)
  await page.getByLabel('Fotos (hasta 3)').setInputFiles({ name: 'mora.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect(page.getByText('1 foto guardada en el teléfono')).toBeVisible()
  await page.getByRole('button', { name: 'Guardar en el teléfono' }).click()
  await expect(page.getByRole('heading', { name: nota })).toBeVisible()
}
const guardadas = async (cuenta) => (await cuenta.leer(`/api/bitacoras?desde=${dia(-1)}&hasta=${dia(1)}`)).map(({ nota, fotos }) => [nota, fotos.length])

test.describe('con la app guardada en el teléfono', () => {
  test.use({ serviceWorkers: 'allow' })

  test('VAC-31 y VAC-32: abrir y anotar sin señal, y al volver la señal sube sola', async ({ page, context, cuenta }) => {
    await cuenta.registrar('Mora', 'EC-001')
    await page.clock.install()
    await page.goto('/')
    await page.goto('/sin-conexion')
    await expect(page.getByRole('option', { name: 'Mora' })).toBeAttached()
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await (await context.newCDPSession(page)).send('Network.clearBrowserCache') // que no abra por la memoria del navegador

    await context.setOffline(true)
    await page.reload()
    await anotar(page, 'Cojea de la pata izquierda')
    await expect(page.getByRole('navigation', { name: 'Principal' }).getByText('1 por subir').first()).toBeAttached()
    expect(await guardadas(cuenta)).toEqual([])

    await context.setOffline(false)
    await page.clock.fastForward('01:00') // el aviso de señal puede llegar antes que la red: se reintenta cada minuto
    await expect(page.getByText('Todo lo que anotaste ya está en la finca.')).toBeVisible()
    expect(await guardadas(cuenta)).toEqual([['Cojea de la pata izquierda', 1]])
  })

  test('con AWS apagado la app abre, muestra lo descargado y lo registrado sube al encenderlo', async ({ page, context, cuenta }) => {
    await cuenta.registrar('Mora', 'EC-001')
    await page.clock.install()
    await page.goto('/animales')
    await expect(page.getByText('Mora')).toBeVisible()
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))

    const apagado = (pedido) => pedido.fulfill({ status: 500, json: { message: 'Internal Server Error' } }) // así contesta API Gateway
    await context.route('**/*', apagado)
    await page.goto('/')
    await expect(page.getByText(/Sin conexión: ves lo último descargado/)).toBeVisible()
    await page.goto('/bitacora')
    await expect(page.getByText('No hay registros')).toBeVisible()
    await page.goto('/animales/registrar')
    await page.getByLabel('Arete').fill('EC-002')
    await page.getByLabel('Nombre (opcional)').fill('Luna')
    await page.getByRole('button', { name: 'Guardar animal' }).click()
    await expect(page.getByRole('heading', { name: 'Luna quedó en el teléfono' })).toBeVisible()
    await page.getByRole('link', { name: 'Ver lo que falta subir' }).click()
    await expect(page.getByRole('heading', { name: 'Registrar Luna' })).toBeVisible()

    await context.unroute('**/*', apagado)
    await page.clock.fastForward('01:00')
    await expect(page.getByText('Todo lo que anotaste ya está en la finca.')).toBeVisible()
    expect((await cuenta.leer('/api/animales')).map(({ nombre }) => nombre).sort()).toEqual(['Luna', 'Mora'])
  })
})

test('VAC-32: si se corta después de guardar en la finca, repetir el envío no duplica', async ({ page, context, cuenta }) => {
  await cuenta.registrar('Mora', 'EC-001')
  await page.goto('/sin-conexion')
  await expect(page.getByRole('option', { name: 'Mora' })).toBeAttached()
  await context.setOffline(true)
  await anotar(page, 'Comió poco')

  let cortes = 0
  await page.route('**/api/bitacoras', async (pedido) => { // llega al servidor, pero la respuesta se pierde
    if (cortes++) return pedido.continue()
    await pedido.fetch()
    await pedido.abort()
  })
  await context.setOffline(false)
  await expect(page.getByText(/No se pudo subir: No hay conexión/)).toBeVisible()
  expect(await guardadas(cuenta)).toEqual([['Comió poco', 1]])

  await page.getByRole('button', { name: 'Subir ahora' }).click()
  await expect(page.getByText('Todo lo que anotaste ya está en la finca.')).toBeVisible()
  expect(await guardadas(cuenta)).toEqual([['Comió poco', 1]])
})

test('VAC-85: un lote igual a otro no se pierde ni se repite sin preguntar', async ({ page, cuenta }) => {
  await page.goto('/animales/registrar')
  const lotes = async () => (await cuenta.leer('/api/animales')).map(({ lote }) => lote)
  let cortes = 0
  await page.route('**/api/animales', async (pedido) => { // llega al servidor, pero la respuesta se pierde
    if (pedido.request().method() !== 'POST' || cortes++) return pedido.continue()
    await pedido.fetch()
    await pedido.abort()
  })
  await page.getByText('Lote', { exact: true }).click()
  await page.getByLabel('Nombre del lote').fill('Corral 1')
  await page.getByLabel('Animales sin arete').fill('40')
  await page.getByRole('button', { name: 'Guardar lote' }).click()
  await page.getByRole('link', { name: 'Ver lo que falta subir' }).click()

  await page.getByRole('button', { name: /^Subir/ }).first().click()
  await expect(page.getByText(/Ya hay un lote con estos datos/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Descartar' })).toBeVisible()
  expect(await lotes()).toEqual(['Corral 1'])

  await page.getByRole('button', { name: 'Subir ahora' }).click()
  await expect(page.getByText('Todo lo que anotaste ya está en la finca.')).toBeVisible()
  expect(await lotes()).toEqual(['Corral 1', 'Corral 1'])
})
