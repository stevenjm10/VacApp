import { dia, expect, recordatorio, simularIa, test } from './apoyo.js'

test('CP-12: dictar «cada 15 días», completarlo y deshacer', async ({ page, cuenta }) => {
  const mora = await cuenta.registrar('Mora', 'EC-001')
  await simularIa(page, { recordatorios: [recordatorio(mora, 'Desparasitar', { tipo: 'DESPARASITANTE', repetir_cantidad: 15, repetir_unidad: 'dias' })] })
  const enGrupo = (titulo) => page.locator('section').filter({ has: page.getByRole('heading', { name: titulo, exact: true }) }).getByRole('link', { name: 'Desparasitar' })
  const fechas = async () => (await cuenta.leer('/api/recordatorios')).map(({ vence, completado }) => [vence, Boolean(completado)]).sort()

  await page.goto('/dictar')
  await page.getByRole('button', { name: 'Prefiero escribirlo' }).click()
  await page.getByLabel('Texto del dictado').fill('Hay que desparasitar a Mora cada 15 días')
  await page.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('group', { name: 'Recordatorio · Mora · EC-001' })).toContainText('cada 15 días')
  await page.getByRole('button', { name: 'Guardar todo' }).click()
  await page.getByRole('link', { name: 'Ver recordatorios' }).click()

  await enGrupo('Hoy').click()
  await page.getByRole('button', { name: 'Marcar como completada' }).click()
  await expect(page.getByRole('heading', { name: 'Recordatorio completado' })).toBeVisible()
  expect(await fechas()).toEqual([[dia(), true], [dia(15), false]])

  await page.getByRole('button', { name: 'Volver a recordatorios' }).click()
  await expect(enGrupo('Próximos')).toBeVisible()
  await enGrupo('Completados').click()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByRole('button', { name: 'Marcar como completada' })).toBeVisible()
  expect(await fechas()).toEqual([[dia(), false]])
})
