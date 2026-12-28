// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import { ir } from './rutas.jsx'

const enviados = {}
let respuestas

beforeEach(() => {
  localStorage.clear()
  respuestas = {}
  vi.stubGlobal('fetch', async (ruta, opciones) => {
    if (opciones) enviados[ruta] = JSON.parse(opciones.body)
    const [datos, status] = respuestas[ruta] ?? [{}, 200]
    return new Response(JSON.stringify(datos), { status })
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } })
const sesion = { nombre: "Ana D'Angelo", finca_nombre: 'La Loma (norte)', finca_id: 'f1' }

test('crea la finca, entra y registra un lote con su cantidad', async () => {
  respuestas['/api/usuarios'] = [{ token: 't1', sesion }, 200]
  respuestas['/api/animales'] = [{ lote: 'Corral 1' }, 200]
  render(<App />)
  escribir(/Quiero/, 'finca')
  escribir(/Nombre de la finca/, 'La Loma')
  escribir(/Tu nombre/, 'Ana')
  escribir(/Correo o teléfono/, '0991234567')
  escribir(/Contraseña/, 'solo-prueba')
  fireEvent.click(screen.getByText('Crear cuenta'))
  expect(await screen.findByText(/Ana D'Angelo · La Loma \(norte\)/)).toBeTruthy()
  expect(enviados['/api/usuarios']).toEqual({ finca_nombre: 'La Loma', nombre: 'Ana', telefono: '0991234567', password: 'solo-prueba' })
  expect(localStorage.getItem('token')).toBe('t1')

  act(() => ir('/animales/registrar'))
  fireEvent.click(screen.getByLabelText(/Es un lote/))
  escribir(/Nombre del lote/, 'Corral 1')
  escribir(/Cantidad/, '40')
  fireEvent.click(screen.getByText('Registrar'))
  expect(await screen.findByText('Registrado: Corral 1')).toBeTruthy()
  expect(enviados['/api/animales']).toEqual({ especie: 'bovino', lote: 'Corral 1', cantidad: '40' })

  act(() => ir('/'))
  fireEvent.click(screen.getByText('Salir'))
  expect(screen.getByText('Entrar')).toBeTruthy()
  expect(localStorage.getItem('token')).toBeNull()
})

test('con la clave equivocada muestra el motivo y no entra', async () => {
  respuestas['/api/sesiones'] = [{ mensaje: 'Credenciales invalidas.' }, 401]
  render(<App />)
  escribir(/Correo o teléfono/, 'ana@ejemplo.com')
  escribir(/Contraseña/, 'mala')
  fireEvent.click(screen.getByText('Entrar'))
  expect((await screen.findByRole('alert')).textContent).toBe('Credenciales invalidas.')
  expect(localStorage.getItem('token')).toBeNull()
})
