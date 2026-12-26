import { useState } from 'react'
import { pedir } from './api.js'

// Entrar o crear una cuenta (VAC-1)
export default function Acceso({ alEntrar }) {
  const [modo, setModo] = useState('entrar') // entrar, finca (nueva) o codigo (finca que ya existe)
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    const { contacto, password, ...resto } = Object.fromEntries(new FormData(evento.target))
    const cuerpo = modo === 'entrar'
      ? { identificador: contacto, password }
      : { ...resto, password, [contacto.includes('@') ? 'correo' : 'telefono']: contacto }
    setError('')
    setEnviando(true)
    try {
      const { token, sesion } = await pedir(modo === 'entrar' ? '/api/sesiones' : '/api/usuarios', JSON.stringify(cuerpo))
      alEntrar(token, sesion)
    } catch (fallo) {
      setError(fallo.message)
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} style={{ maxWidth: '24rem', margin: '1rem auto', display: 'grid', gap: '0.5rem' }}>
      <label>
        Quiero{' '}
        <select value={modo} onChange={(evento) => setModo(evento.target.value)}>
          <option value="entrar">Entrar con mi cuenta</option>
          <option value="finca">Crear una finca nueva</option>
          <option value="codigo">Unirme a una finca</option>
        </select>
      </label>
      {modo === 'finca' && <label>Nombre de la finca <input name="finca_nombre" required /></label>}
      {modo === 'codigo' && <label>Código de la finca <input name="codigo_finca" required /></label>}
      {modo !== 'entrar' && <label>Tu nombre <input name="nombre" autoComplete="name" required /></label>}
      <label>Correo o teléfono <input name="contacto" autoComplete="username" required /></label>
      <label>
        Contraseña{' '}
        <input
          name="password"
          type="password"
          autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
          minLength={modo === 'entrar' ? undefined : 8}
          required
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={enviando}>{modo === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
    </form>
  )
}
