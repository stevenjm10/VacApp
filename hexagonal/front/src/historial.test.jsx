import { expect, test } from 'vitest'
import { armarHistorial, cuandoVence, diaDe, edad, ultimos } from './historial.js'

const animal = { nombre: 'Mora', nacimiento: '2022-10-03', ultimo_peso_real_kg: 390 }
const aplicado = (id, tipo, fecha_inicio, datos) => ({ id, tipo, fecha_inicio, fecha: `${fecha_inicio}T15:00:00Z`, producto: id, dosis: '5 ml', ...datos })
const novedad = (id, fecha, datos) => ({ id, fecha, nota: id, peso_real_kg: null, alimentacion: null, ...datos })

test('ordena por fecha hasta el nacimiento', () => {
  const historial = armarHistorial({
    animal,
    tratamientos: [aplicado('Aftosa', 'vacuna', '2023-03-10'), aplicado('Ivermectina', 'desparasitante', '2026-12-02')],
    novedades: [novedad('Comió poco', '2026-11-28T00:00:00Z'), novedad('Pesaje', '2024-01-05T15:00:00Z')],
  })
  expect(historial.map((e) => e.titulo)).toEqual(['Ivermectina', 'Comió poco', 'Pesaje', 'Aftosa', 'Nacimiento de Mora'])
  expect(historial.map((e) => e.categoria)).toEqual(['tratamiento', 'observacion', 'observacion', 'vacuna', 'nacimiento'])
})

test('el mismo día va primero lo último que se registró', () => {
  const tratamientos = [aplicado('A', 'vacuna', '2026-01-01', { fecha: '2026-01-01T10:00:00Z' }), aplicado('B', 'vitamina', '2026-01-01', { fecha: '2026-01-01T12:00:00Z' })]
  expect(armarHistorial({ animal: {}, tratamientos, novedades: [] }).map((e) => e.titulo)).toEqual(['B', 'A'])
})

test('cuenta cómo se aplicó un tratamiento', () => {
  const datos = { frecuencia_cantidad: 3, frecuencia_unidad: 'dias', fecha_fin: '2026-08-09', indicado_por: 'Dra. Pérez', notas: 'Tos' }
  const [entrada] = armarHistorial({ animal: {}, tratamientos: [aplicado('X', 'medicamento', '2026-08-05', datos)], novedades: [] })
  expect(entrada.detalle).toBe('5 ml · cada 3 días · hasta el 9 ago · Indicó Dra. Pérez · Tos')
})

test('una fecha escrita a mano no cambia de día por la zona horaria', () => {
  expect(diaDe('2026-11-28T00:00:00Z')).toBe('2026-11-28')
  expect(diaDe('2026-11-28T00:00:00+00:00')).toBe('2026-11-28')
})

test.each([
  ['2022-10-03', '4 años'], ['2025-12-25', '1 año'], ['2025-12-26', '11 meses'], ['2026-11-25', '1 mes'], ['2026-12-24', '1 día'], ['2026-12-25', '0 días'],
])('edad de quien nació el %s', (nacimiento, texto) => {
  expect(edad(nacimiento, '2026-12-25')).toBe(texto)
})

test.each([
  ['2026-12-25', 'Hoy'], ['2026-12-26', 'Mañana'], ['2026-12-23', 'Venció hace 2 días'], ['2026-12-30', 'En 5 días'], ['2027-01-22', 'En 4 semanas'],
])('control del %s', (vence, texto) => {
  expect(cuandoVence(vence, '2026-12-25')).toBe(texto)
})

test('toma el último peso y la última alimentación aunque sean de días distintos', () => {
  const novedades = [novedad('a', '2026-01-01T12:00:00Z', { peso_real_kg: 400, alimentacion: 'Pasto' }), novedad('b', '2026-02-01T12:00:00Z', { peso_real_kg: 412.5 })]
  expect(ultimos({ animal, novedades })).toEqual({ peso: '412,5 kg · 1 feb', alimentacion: 'Pasto' })
  expect(ultimos({ animal, novedades: [] })).toEqual({ peso: '390 kg', alimentacion: null })
})
