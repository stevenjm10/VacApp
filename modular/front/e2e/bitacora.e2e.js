import { dia, expect, irA, novedad, simularIa, test } from './apoyo.js'

test('CP-08 y CP-10: dictar para dos animales, uno con foto, y verlos en la bitácora', async ({ page, cuenta }) => {
  const mora = await cuenta.registrar('Mora', 'EC-001')
  const luna = await cuenta.registrar('Luna', 'EC-002')
  await simularIa(page, {
    texto: 'Mora cojea y Luna pesa 450 kilos',
    novedades: [novedad([mora], 'Cojea'), novedad([luna], 'Se pesó', { peso_real_kg: 450 })],
  })

  await page.goto('/')
  await page.getByRole('link', { name: 'Dictar', exact: true }).click()
  await expect(page.getByRole('timer')).toHaveText('00:01')
  const audio = page.waitForResponse('**/api/archivos')
  await page.getByRole('button', { name: 'Detener y revisar' }).click()
  expect((await audio).status(), 'el audio grabado se guarda').toBe(200)

  const deMora = page.getByRole('group', { name: 'Observación · Mora · EC-001' })
  await deMora.getByLabel('Foto del animal').setInputFiles({ name: 'mora.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect(deMora.getByRole('img', { name: 'Foto 1' })).toBeVisible()
  await page.getByLabel('Si no hay foto, ¿por qué?').fill('')
  await expect(page.getByRole('button', { name: 'Guardar todo' })).toBeDisabled()
  await page.getByLabel('Si no hay foto, ¿por qué?').fill('Se fue al potrero')
  await page.getByRole('button', { name: 'Guardar todo' }).click()
  await expect(page.getByRole('heading', { name: 'Todo quedó guardado' })).toBeVisible()

  await page.getByRole('link', { name: 'Volver a Inicio' }).click()
  await irA(page, 'Bitácora')
  await expect(page.getByText('2 registros')).toBeVisible()
  await expect(page.getByRole('button', { name: /Luna.*Se pesó/ })).toBeVisible()
  await page.getByRole('button', { name: /Mora.*Cojea/ }).click()
  await page.getByRole('link', { name: 'Ver su ficha' }).click()
  await page.getByRole('button', { name: 'Ver la foto' }).click()
  const foto = page.getByRole('img', { name: 'Foto 1 de Cojea' })
  await expect(foto).toBeVisible()
  await expect(foto).not.toHaveJSProperty('naturalWidth', 0) // una foto que no cargó también cuenta como visible
})

test('CP-11: con un nombre repetido pregunta cuál es, y lo descartado no se guarda', async ({ page, cuenta }) => {
  const [una, otra] = [await cuenta.registrar('Mora', 'EC-001'), await cuenta.registrar('Mora', 'EC-002')]
  const luna = await cuenta.registrar('Luna', 'EC-003')
  await simularIa(page, { novedades: [novedad([una, otra], 'Comió poco'), novedad([luna], 'Está bien')] })

  await page.goto('/dictar')
  await page.getByRole('button', { name: 'Prefiero escribirlo' }).click()
  await page.getByLabel('Texto del dictado').fill('Mora comió poco y Luna está bien')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('group', { name: 'Observación · Luna · EC-003' }).getByRole('button', { name: 'Descartar' }).click()
  await expect(page.getByRole('button', { name: 'Guardar todo' })).toBeDisabled()
  await page.getByLabel('Animal', { exact: true }).selectOption({ label: 'Mora · EC-002' })
  await page.getByRole('button', { name: 'Guardar todo' }).click()
  await expect(page.getByRole('heading', { name: 'Todo quedó guardado' })).toBeVisible()

  const guardadas = await cuenta.leer(`/api/bitacoras?desde=${dia(-1)}&hasta=${dia(1)}`)
  expect(guardadas.map(({ animal_id, nota }) => [animal_id, nota])).toEqual([[otra.id, 'Comió poco']])
})
