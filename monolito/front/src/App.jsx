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
    // Solo se guarda en el navegador un token con caracteres permitidos y datos de sesión saneados
    const jwt = typeof token === 'string' && /^[A-Za-z0-9._-]+$/.test(token) ? token : ''
    if (!jwt) return
    const limpia = {
      nombre: String(nueva?.nombre ?? '').replace(/[<>"\\]/g, ''),
      finca_nombre: String(nueva?.finca_nombre ?? '').replace(/[<>"\\]/g, ''),
      finca_id: String(nueva?.finca_id ?? '').replace(/[<>"\\]/g, ''),
      usuario_id: String(nueva?.usuario_id ?? '').replace(/[<>"\\]/g, ''),
    }
    localStorage.setItem('token', jwt)
    localStorage.setItem('sesion', JSON.stringify(limpia))
    setSesion(limpia)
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
