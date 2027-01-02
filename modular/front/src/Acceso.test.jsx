// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.jsx'
import { ir } from './rutas.jsx'

const enviados = {}
let respuestas

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  respuestas = {}
  vi.stubGlobal('fetch', async (ruta, opciones) => {
    if (opciones?.body) enviados[ruta] = JSON.parse(opciones.body)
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
  respuestas['/api/animales'] = [{ id: 'l1', lote: 'Corral 1', especie: 'bovino', cantidad: 40 }, 200]
  render(<App />)
  fireEvent.click(screen.getByText('Crear cuenta'))
  escribir(/Nombre de la finca/, 'La Loma')
  escribir(/Tu nombre/, 'Ana')
  escribir(/Correo o teléfono/, '0991234567')
  escribir(/Contraseña/, 'solo-prueba')
  fireEvent.click(screen.getByText('Crear cuenta'))
  expect(await screen.findByText(/, Ana$/)).toBeTruthy()
  expect(enviados['/api/usuarios']).toEqual({ finca_nombre: 'La Loma', nombre: 'Ana', telefono: '0991234567', password: 'solo-prueba' })
  expect(localStorage.getItem('token')).toBe('t1')

  act(() => ir('/animales/registrar'))
  fireEvent.click(screen.getByText('Lote'))
  escribir(/Nombre del lote/, 'Corral 1')
  escribir(/Animales sin arete/, '40')
  fireEvent.click(screen.getByText('Guardar lote'))
  expect(await screen.findByText(/Corral 1 ya está en tu finca/)).toBeTruthy()
  expect(screen.getByText('40 bovinos')).toBeTruthy()
  act(() => ir('/'))
  expect(enviados['/api/animales']).toEqual({ especie: 'bovino', lote: 'Corral 1', cantidad: '40' })

  fireEvent.click(screen.getByText(/La Loma \(norte\)/, { selector: '.inicio-finca > span' }))
  expect(screen.getByLabelText(/Código para invitar/).value).toBe('f1')
  fireEvent.click(screen.getByText('Cerrar sesión'))
  fireEvent.click(screen.getByText('Sí, cerrar sesión'))
  expect(screen.getByText('Ingresar')).toBeTruthy()
  expect(localStorage.getItem('token')).toBeNull()
})

test('con la clave equivocada muestra el motivo y no entra', async () => {
  respuestas['/api/sesiones'] = [{ mensaje: 'Credenciales invalidas.' }, 401]
  render(<App />)
  escribir(/Correo o teléfono/, 'ana@ejemplo.com')
  escribir(/Contraseña/, 'mala')
  fireEvent.click(screen.getByText('Ingresar'))
  expect((await screen.findByRole('alert')).textContent).toContain('No pudimos iniciar sesiónRevisa tus datos')
  expect(screen.getByLabelText('Contraseña').getAttribute('aria-invalid')).toBe('true')
  expect(localStorage.getItem('token')).toBeNull()
})

test('se une a una finca con su código', async () => {
  respuestas['/api/usuarios'] = [{ token: 't2', sesion }, 200]
  render(<App />)
  fireEvent.click(screen.getByText('Crear cuenta'))
  fireEvent.click(screen.getByText('Tengo el código de una finca'))
  escribir(/Código de la finca/, 'f1')
  escribir(/Tu nombre/, 'Luis')
  escribir(/Correo o teléfono/, 'luis@ejemplo.com')
  escribir('Contraseña', 'solo-prueba')
  fireEvent.click(screen.getByText('Crear cuenta'))
  await screen.findByText(/, Ana$/)
  expect(enviados['/api/usuarios']).toEqual({ codigo_finca: 'f1', nombre: 'Luis', correo: 'luis@ejemplo.com', password: 'solo-prueba' })
})

test('si el correo ya tiene cuenta ofrece ingresar sin escribirlo otra vez', async () => {
  respuestas['/api/usuarios'] = [{ mensaje: 'Ya existe una cuenta con ese correo.' }, 400]
  render(<App />)
  fireEvent.click(screen.getByText('Crear cuenta'))
  escribir(/Correo o teléfono/, 'ana@ejemplo.com')
  fireEvent.submit(screen.getByLabelText(/Tu nombre/).form)
  expect((await screen.findByRole('alert')).textContent).toContain('Este correo ya tiene una cuenta')
  fireEvent.click(screen.getByText('Iniciar sesión con esta cuenta'))
  expect(screen.getByText('Ingresa a tu finca')).toBeTruthy()
  expect(screen.getByLabelText(/Correo o teléfono/).value).toBe('ana@ejemplo.com')
})

test('la contraseña se puede ver', () => {
  render(<App />)
  expect(screen.getByLabelText('Contraseña').type).toBe('password')
  fireEvent.click(screen.getByLabelText('Mostrar contraseña'))
  expect(screen.getByLabelText('Contraseña').type).toBe('text')
})

test('si la sesión venció lo dice al entrar', async () => {
  localStorage.setItem('sesion', JSON.stringify(sesion))
  respuestas['/api/recordatorios'] = [{ mensaje: 'Token vencido' }, 401]
  render(<App />)
  expect((await screen.findByRole('alert')).textContent).toContain('Tu sesión venció')
  expect(localStorage.getItem('sesion')).toBeNull()
})

test('pide el enlace para recuperar la contraseña', async () => {
  respuestas['/api/recuperaciones'] = [{ mensaje: 'Si ese correo tiene una cuenta, te enviamos un enlace.' }, 200]
  render(<App />)
  fireEvent.click(screen.getByText('Olvidé mi contraseña'))
  escribir('Correo', 'ana@ejemplo.com')
  fireEvent.click(screen.getByText('Enviar enlace'))
  expect(await screen.findByText(/Si ese correo tiene una cuenta/)).toBeTruthy()
  expect(enviados['/api/recuperaciones']).toEqual({ correo: 'ana@ejemplo.com' })
})

test('el enlace del correo cambia la contraseña; si ya no sirve se pide otro', async () => {
  window.history.replaceState(null, '', '/recuperar#abc.def')
  respuestas['/api/recuperaciones/clave'] = [{ mensaje: 'Este enlace ya no sirve. Pide uno nuevo.' }, 400]
  render(<App />)
  escribir('Contraseña nueva', 'otra-clave')
  fireEvent.click(screen.getByText('Cambiar contraseña'))
  expect(await screen.findByText(/Este enlace ya no sirve/)).toBeTruthy()
  expect(screen.getByText('Pedir otro enlace').getAttribute('href')).toBe('/recuperar')
  respuestas['/api/recuperaciones/clave'] = [{ mensaje: 'Tu contraseña cambió. Ingresa con la nueva.' }, 200]
  fireEvent.click(screen.getByText('Cambiar contraseña'))
  expect(await screen.findByText(/Tu contraseña cambió/)).toBeTruthy()
  expect(enviados['/api/recuperaciones/clave']).toEqual({ password: 'otra-clave', token: 'abc.def' })
  fireEvent.click(screen.getByText('Ingresar'))
  expect(screen.getByText('Ingresa a tu finca')).toBeTruthy()
})
