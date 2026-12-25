import { useEffect, useState } from 'react'
import Dictado from './Dictado.jsx'
import Recordatorios from './Recordatorios.jsx'

export default function App() {
  const [estado, setEstado] = useState('Conectando con la API…')

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setEstado(r.ok ? 'API conectada' : 'La API respondió con un error'))
      .catch(() => setEstado('No se pudo conectar con la API'))
  }, [])

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
      <h1>
        <img src="/logo.svg" alt="VacApp" width="280" />
      </h1>
      <p>Seguimiento de los animales de tu hacienda.</p>
      <p role="status">{estado}</p>
      <Dictado />
      <Recordatorios />
    </main>
  )
}
