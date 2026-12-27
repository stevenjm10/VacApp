import { useState } from 'react'
import { hoy, pedir } from './api.js'

// Registrar un animal con arete o un lote con su cantidad (VAC-11)
export default function RegistroAnimal() {
  const [esLote, setEsLote] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    const formulario = evento.target
    // Lo que quedó vacío no se envía
    const datos = Object.fromEntries([...new FormData(formulario)].filter(([, valor]) => valor.trim()))
    setMensaje('')
    setError('')
    setEnviando(true)
    try {
      const animal = await pedir('/api/animales', JSON.stringify(datos))
      setMensaje(`Registrado: ${animal.nombre ?? animal.arete ?? animal.lote}`)
      formulario.reset()
    } catch (fallo) {
      setError(fallo.message)
    }
    setEnviando(false)
  }

  return (
    <form onSubmit={enviar} style={{ maxWidth: '24rem', margin: '1rem auto', display: 'grid', gap: '0.5rem' }}>
      <h2>Registrar animal</h2>
      <label>
        <input type="checkbox" checked={esLote} onChange={(evento) => setEsLote(evento.target.checked)} /> Es un lote sin aretes
      </label>
      <label>
        Especie{' '}
        <select name="especie">
          <option value="bovino">Bovino</option>
          <option value="ovino">Ovino</option>
          <option value="porcino">Porcino</option>
          <option value="avicola">Avícola</option>
        </select>
      </label>
      {esLote ? (
        <>
          <label>Nombre del lote <input name="lote" required /></label>
          <label>Cantidad de animales <input name="cantidad" type="number" min="1" required /></label>
        </>
      ) : (
        <>
          <label>Arete <input name="arete" required /></label>
          <label>Nombre <input name="nombre" /></label>
          <label>
            Sexo{' '}
            <select name="sexo">
              <option value="">Sin indicar</option>
              <option value="hembra">Hembra</option>
              <option value="macho">Macho</option>
            </select>
          </label>
        </>
      )}
      <label>Fecha de nacimiento <input name="nacimiento" type="date" max={hoy()} /></label>
      {error && <p role="alert">{error}</p>}
      {mensaje && <p role="status">{mensaje}</p>}
      <button type="submit" disabled={enviando}>Registrar</button>
    </form>
  )
}
