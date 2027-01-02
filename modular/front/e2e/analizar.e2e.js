import { expect, irA, test } from './apoyo.js'

// Los modelos van dentro de la imagen que se publica: aquí miran la foto de verdad
test('CP-14 y CP-15: rechaza una foto sin animal, y sin fotos basta con lo que se nota', async ({ page, cuenta }) => {
  const mora = await cuenta.registrar('Mora', 'EC-001')
  const guardados = async () => (await cuenta.leer(`/api/analisis?animal_id=${mora.id}`)).map(({ nivel, senales, fotos }) => [nivel, senales, fotos.length])

  await page.goto('/')
  await page.getByRole('navigation', { name: 'Accesos rápidos' }).getByRole('link', { name: 'Analizar' }).click()
  await page.getByLabel('Tomar o elegir la foto').setInputFiles({ name: 'pantalla.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect(page.getByRole('img', { name: 'Foto 1' })).toBeVisible()
  await page.getByLabel('No come').check()
  await expect(page.getByRole('button', { name: 'Analizar' })).toBeDisabled() // falta decir de quién es
  await page.getByLabel('Animal', { exact: true }).selectOption({ label: 'Mora · EC-001' })
  await page.getByRole('button', { name: 'Analizar' }).click()
  await expect(page.getByRole('alert')).toContainText('No se ve ningún bovino. Agrega una foto de lado, con el animal completo')
  expect(await guardados()).toEqual([])

  await page.getByRole('button', { name: 'Quitar la foto 1' }).click()
  await page.getByRole('button', { name: 'Analizar' }).click()
  await expect(page.getByRole('heading', { name: 'Llama al veterinario' })).toBeVisible()
  await expect(page.getByText('Se notó que no come.')).toBeVisible()
  expect(await guardados()).toEqual([['VETERINARIO', ['NO_COME'], 0]])

  await irA(page, 'Bitácora')
  await page.getByRole('button', { name: /Mora.*Llama al veterinario/ }).click()
  await page.getByRole('link', { name: 'Ver su ficha' }).click()
  await expect(page).toHaveURL(`/animales/${mora.id}`)
  await expect(page.getByText('Se notó que no come. Lo pidió Ana.')).toBeVisible()
})
