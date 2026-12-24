import { useState } from 'react'

const nombreDe = (animal) => [animal.nombre, animal.arete, animal.lote].filter(Boolean).join(' · ')

// Propuesta del dictado: elige el animal y guarda solo al confirmar
export default function Tarjeta({ titulo, propuesta, animalId, onAnimal, incompleto, guardar, resumen, children }) {
  const [estado, setEstado] = useState('pendiente') // pendiente, guardando, guardado o descartado
  const [error, setError] = useState('')

  async function confirmar() {
    setError('')
    setEstado('guardando')
    try {
      await guardar()
      setEstado('guardado')
    } catch (fallo) {
      setError(fallo.message)
      setEstado('pendiente')
    }
  }

  if (estado === 'descartado') return null
  if (estado === 'guardado') return <p role="status">{resumen}</p>

  return (
    <fieldset style={{ maxWidth: '24rem', margin: '1rem auto', display: 'grid', gap: '0.5rem' }}>
      <legend>{titulo}</legend>
      <label>
        {propuesta.animal_id ? 'Animal' : '¿Cuál animal es?'}{' '}
        <select value={animalId} onChange={(evento) => onAnimal(evento.target.value)}>
          <option value="">Elige un animal</option>
          {propuesta.candidatos.map((animal) => (
            <option key={animal.id} value={animal.id}>
              {nombreDe(animal)}
            </option>
          ))}
        </select>
      </label>
      {children}
      {error && <p role="alert">{error}</p>}
      <button type="button" disabled={!animalId || incompleto || estado === 'guardando'} onClick={confirmar}>
        Confirmar y guardar
      </button>
      <button type="button" onClick={() => setEstado('descartado')}>
        Descartar
      </button>
    </fieldset>
  )
}
