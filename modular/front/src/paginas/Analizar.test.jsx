// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App.jsx'

const mora = { id: 'a1', nombre: 'Mora', arete: '027', especie: 'bovino' }
let pedidos, fallo, subidas

beforeEach(() => {
  pedidos = []
  fallo = null
  subidas = 0
  window.scrollTo = vi.fn()
  URL.createObjectURL = () => 'blob:foto'
  URL.revokeObjectURL = () => {}
  vi.stubGlobal('localStorage', { getItem: (clave) => (clave === 'sesion' ? '{"nombre":"Ana","finca_nombre":"La Norte"}' : 'token') })
  vi.stubGlobal('fetch', vi.fn(async (ruta, { method, body } = {}) => {
    const responder = (datos, status = 200) => new Response(JSON.stringify(datos), { status })
    if (ruta === '/api/archivos') return responder({ id: `f${(subidas += 1)}` })
    if (ruta === '/api/analisis' && method === 'POST') {
      pedidos.push(JSON.parse(body))
      return fallo ? responder({ mensaje: fallo }, 502) : responder({ id: 'z1', nivel: 'VETERINARIO', motivo: 'Los dos modelos ven algo.', fotos: ['f1'], nombre: JSON.parse(body).nombre ?? null })
    }
    return responder(ruta === '/api/animales' ? [mora] : [])
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

const abrir = (ruta) => {
  window.history.replaceState(null, '', ruta)
  render(<App />)
}
const tomar = (etiqueta) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } })
const boton = () => screen.getByText('Analizar', { selector: 'main button' })

test('desde el menú se elige el animal, guía cada foto y muestra señales sin diagnosticar', async () => {
  abrir('/')
  fireEvent.click(await screen.findByText('Analizar', { selector: '.navegacion span' }))
  expect(screen.getByText('Foto 1. El animal completo')).toBeTruthy()
  tomar('Tomar o elegir la foto')
  expect(await screen.findByText(/La zona del problema/)).toBeTruthy()
  expect(boton().disabled).toBe(true) // falta el animal
  fireEvent.change(screen.getByLabelText('Animal'), { target: { value: 'a1' } })
  tomar('Agregar otra foto')
  await waitFor(() => expect(boton().disabled).toBe(false))
  fireEvent.click(boton())
  expect(await screen.findByText('Llama al veterinario')).toBeTruthy()
  expect(screen.getByText(/no un diagnóstico/)).toBeTruthy()
  expect(pedidos[0]).toMatchObject({ animal_id: 'a1', fotos: ['f1', 'f2'] })
  expect(screen.getByText('Ver la ficha').getAttribute('href')).toBe('/animales/a1')
})

test('si falla lo dice y el reintento no se guarda dos veces', async () => {
  fallo = 'No se pudieron analizar las fotos. Inténtalo otra vez.'
  abrir('/animales/a1/analizar')
  await screen.findByText('Mora')
  tomar('Tomar o elegir la foto')
  await waitFor(() => expect(boton().disabled).toBe(false))
  fireEvent.click(boton())
  expect(await screen.findByText(/^No se pudieron analizar/)).toBeTruthy()
  fallo = null
  fireEvent.click(boton())
  await screen.findByText('Llama al veterinario')
  expect(pedidos[1].clave_idempotencia).toBe(pedidos[0].clave_idempotencia)
})

test('las fotos del dictado llegan listas y no pasan de 3', async () => {
  abrir('/animales/a1/analizar?fotos=f7,f8,f9,f10')
  await waitFor(() => expect(boton().disabled).toBe(false))
  expect(screen.queryByText(/Agregar otra foto/)).toBeNull()
  fireEvent.click(boton())
  await screen.findByText('Llama al veterinario')
  expect(pedidos[0].fotos).toEqual(['f7', 'f8', 'f9'])
})

test('un animal de otra finca se guarda con un nombre y luego se puede registrar', async () => {
  abrir('/analizar')
  fireEvent.click(await screen.findByText('De otra finca'))
  tomar('Tomar o elegir la foto')
  expect(await screen.findByText(/Escribe un nombre o una nota/)).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Nombre o nota'), { target: { value: 'Toro de Pérez' } })
  await waitFor(() => expect(boton().disabled).toBe(false))
  fireEvent.click(boton())
  const registrar = await screen.findByText('Registrarlo en mi finca')
  expect(registrar.getAttribute('href')).toBe('/animales/registrar?analizado=Toro+de+P%C3%A9rez')
  expect(pedidos[0]).toMatchObject({ nombre: 'Toro de Pérez', fotos: ['f1'] })
  expect(pedidos[0].animal_id).toBeUndefined()
})

test('sin fotos basta con marcar lo que se nota', async () => {
  abrir('/animales/a1/analizar')
  await screen.findByText('Mora')
  expect(screen.queryByText('Analizar', { selector: 'main button' })).toBeNull() // todavía no hay nada que analizar
  for (const senal of ['No come', 'Heridas', 'Cojea', 'Heridas']) fireEvent.click(screen.getByLabelText(senal)) // la segunda vez se desmarca
  fireEvent.click(boton())
  expect(await screen.findByText('Llama al veterinario')).toBeTruthy()
  expect(pedidos[0]).toMatchObject({ animal_id: 'a1', fotos: [], senales: ['NO_COME', 'COJEA'] })
  fireEvent.click(screen.getByText('Hacer otro análisis'))
  expect(screen.getByLabelText('No come').checked).toBe(false)
})

test('si las fotos no sirven se puede seguir con lo que se nota, y cambiarlo es otro análisis', async () => {
  fallo = 'El animal sale cortado.'
  abrir('/animales/a1/analizar?fotos=f7')
  await screen.findByText('Mora')
  fireEvent.click(screen.getByLabelText('Cojea'))
  fireEvent.click(boton())
  expect(await screen.findByText(/El animal sale cortado\. También puedes quitar las fotos/)).toBeTruthy()
  fallo = null
  fireEvent.click(screen.getByLabelText('No come'))
  fireEvent.click(boton())
  await screen.findByText('Llama al veterinario')
  expect(pedidos[1]).toMatchObject({ fotos: ['f7'], senales: ['COJEA', 'NO_COME'] })
  expect(pedidos[1].clave_idempotencia).not.toBe(pedidos[0].clave_idempotencia)
})
