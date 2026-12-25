import { useEffect, useState } from 'react'
import Acceso from './Acceso.jsx'
import Dictado from './Dictado.jsx'
import RegistroAnimal from './RegistroAnimal.jsx'

export default function App() {
  const [estado, setEstado] = useState('Conectando con la API…')
  const [sesion, setSesion] = useState(() => JSON.parse(localStorage.getItem('sesion')))

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setEstado(r.ok ? 'API conectada' : 'La API respondió con un error'))
      .catch(() => setEstado('No se pudo conectar con la API'))
  }, [])

  function entrar(token, nueva) {
    localStorage.setItem('token', token)
    localStorage.setItem('sesion', JSON.stringify(nueva))
    setSesion(nueva)
  }

  function salir() {
    localStorage.removeItem('token')
    localStorage.removeItem('sesion')
    setSesion(null)
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
      <h1>
        <img src="/logo.svg" alt="VacApp" width="280" />
      </h1>
      <p>Seguimiento de los animales de tu hacienda.</p>
      <p role="status">{estado}</p>
      {sesion ? (
        <>
          <p>
            {sesion.nombre} · {sesion.finca_nombre} <button type="button" onClick={salir}>Salir</button>
          </p>
          <p>Código para invitar a tu finca: {sesion.finca_id}</p>
          <RegistroAnimal />
          <Dictado />
        </>
      ) : (
        <Acceso alEntrar={entrar} />
      )}
    </main>
  )
}
