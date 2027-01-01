import { useState } from 'react'
import { pedir } from '../api.js'
import { Enlace } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Aviso from '../componentes/moleculas/Aviso.jsx'
import '../Acceso.css'

// Pide el enlace por correo y, al abrirlo, cambia la contraseña (VAC-72)
export default function Recuperar() {
  const [token] = useState(() => window.location.hash.slice(1)) // va tras # para que no llegue al servidor
  const [hecho, setHecho] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento) {
    evento.preventDefault()
    const datos = Object.fromEntries(new FormData(evento.target))
    setError('')
    setEnviando(true)
    try {
      const cuerpo = JSON.stringify(token ? { ...datos, token } : datos)
      setHecho((await pedir(token ? '/api/recuperaciones/clave' : '/api/recuperaciones', cuerpo)).mensaje)
    } catch (fallo) {
      setError(fallo.message)
    }
    setEnviando(false)
  }

  return (
    <main className="acceso" data-registro>
      <div className="acceso-marca">
        <span className="logotipo" role="img" aria-label="VacApp" />
        <span className="acceso-animales" />
        <p>El registro sanitario de tu finca, por voz.</p>
      </div>
      <form className="acceso-formulario" onSubmit={enviar}>
        <h1>{token ? 'Elige una contraseña nueva' : 'Recupera tu contraseña'}</h1>
        {error && <Aviso titulo={token ? 'No pudimos cambiar la contraseña' : 'No pudimos enviar el enlace'}>{error}</Aviso>}
        {hecho && <Aviso icono="confirmar" role="status" titulo={token ? 'Listo' : 'Revisa tu correo'}>{hecho}</Aviso>}
        {!hecho && (token ? (
          <Campo etiqueta="Contraseña nueva" name="password" type="password" required minLength={8} autoComplete="new-password" ayuda="Mínimo 8 caracteres." />
        ) : (
          <Campo etiqueta="Correo" name="correo" type="email" required autoComplete="email" ayuda="El que usaste al crear tu cuenta. Te enviaremos un enlace." />
        ))}
        {!hecho && (
          <button type="submit" className="boton boton-grande" disabled={enviando}>
            {enviando ? 'Enviando…' : token ? 'Cambiar contraseña' : 'Enviar enlace'}
          </button>
        )}
        {error && token && <a className="boton-texto" href="/recuperar">Pedir otro enlace</a>}
        <Enlace a="/" className="boton-texto">Ingresar</Enlace>
      </form>
    </main>
  )
}
