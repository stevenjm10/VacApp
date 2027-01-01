import { useState } from 'react'
import { pedir } from './api.js'
import { Enlace } from './rutas.jsx'
import Campo from './componentes/atomos/Campo.jsx'
import Icono from './componentes/atomos/Icono.jsx'
import Aviso from './componentes/moleculas/Aviso.jsx'
import './Acceso.css'

const BENEFICIOS = [
  ['microfono', 'Dicta todo de una vez', 'Nombra varios animales en un solo audio.'],
  ['bitacora', 'Ficha de cada animal', 'Vacunas, tratamientos y novedades en un lugar.'],
]

// Qué decir y qué campo revisar según lo que respondió el servidor
function explicar({ estado, message }, entra) {
  if (entra && estado === 401) {
    return { titulo: 'No pudimos iniciar sesión', texto: 'Revisa tus datos e inténtalo de nuevo.', campo: 'password' }
  }
  const [, dato] = /^Ya existe una cuenta con ese (correo|tel[eé]fono)/.exec(message) ?? []
  if (dato) {
    const titulo = `Este ${dato === 'correo' ? 'correo' : 'teléfono'} ya tiene una cuenta`
    return { titulo, texto: 'Inicia sesión con tu contraseña.', campo: 'contacto', existe: true }
  }
  return { titulo: entra ? 'No pudimos iniciar sesión' : 'No pudimos crear la cuenta', texto: message }
}

// Entrar o crear una cuenta (VAC-1)
export default function Acceso({ alEntrar, porQr = false, vencida = false }) {
  const [modo, setModo] = useState('entrar') // entrar, finca (nueva) o codigo (finca que ya existe)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const entra = modo === 'entrar'

  function cambiar(nuevo) {
    setModo(nuevo)
    setError(null)
  }

  async function enviar(evento) {
    evento.preventDefault()
    const { contacto, password, ...resto } = Object.fromEntries(new FormData(evento.target))
    const cuerpo = entra
      ? { identificador: contacto, password }
      : { ...resto, password, [contacto.includes('@') ? 'correo' : 'telefono']: contacto }
    setError(null)
    setEnviando(true)
    try {
      const { token, sesion } = await pedir(entra ? '/api/sesiones' : '/api/usuarios', JSON.stringify(cuerpo))
      alEntrar(token, sesion)
    } catch (fallo) {
      setError(explicar(fallo, entra))
      setEnviando(false)
    }
  }

  return (
    <main className="acceso" data-registro={!entra || undefined}>
      <div className="acceso-marca">
        <span className="logotipo" role="img" aria-label="VacApp" />
        <span className="acceso-animales" />
        <p>El registro sanitario de tu finca, por voz.</p>
        <ul>
          {BENEFICIOS.map(([icono, titulo, texto]) => (
            <li key={titulo}><span><Icono nombre={icono} /></span><div><strong>{titulo}</strong>{texto}</div></li>
          ))}
        </ul>
      </div>
      <form className="acceso-formulario" onSubmit={enviar} onChange={() => setError(null)}>
        <h1>{entra ? (porQr ? 'Ingresa para ver la ficha' : 'Ingresa a tu finca') : 'Crea tu cuenta'}</h1>
        {vencida && !error && <Aviso titulo="Tu sesión venció">{porQr ? 'Ingresa otra vez para abrir la ficha.' : 'Ingresa otra vez para continuar.'}</Aviso>}
        {!vencida && porQr && <p className="acceso-nota">Se abrirá el animal que escaneaste.</p>}
        {error && <Aviso titulo={error.titulo}>{error.texto}</Aviso>}
        {modo === 'finca' && <Campo etiqueta="Nombre de la finca" name="finca_nombre" required />}
        {modo === 'codigo' && (
          <Campo etiqueta="Código de la finca" name="codigo_finca" autoComplete="off" required ayuda="Pídelo a quien creó la finca: está en «Tu cuenta»." />
        )}
        {!entra && <Campo etiqueta="Tu nombre" name="nombre" autoComplete="name" required />}
        <Campo etiqueta="Correo o teléfono" name="contacto" autoComplete="username" required invalido={error?.campo === 'contacto'} />
        <Campo
          etiqueta="Contraseña" name="password" type="password" required invalido={error?.campo === 'password'}
          autoComplete={entra ? 'current-password' : 'new-password'} minLength={entra ? undefined : 8}
          ayuda={entra ? undefined : 'Mínimo 8 caracteres.'}
        />
        <button type="submit" className="boton boton-grande" disabled={enviando}>
          {enviando ? (entra ? 'Ingresando…' : 'Creando…') : (entra ? 'Ingresar' : 'Crear cuenta')}
        </button>
        {error?.existe && (
          <button type="button" className="boton boton-grande boton-borde" onClick={() => cambiar('entrar')}>Iniciar sesión con esta cuenta</button>
        )}
        {entra ? (
          <>
            <Enlace a="/recuperar" className="boton-texto">Olvidé mi contraseña</Enlace>
            <button type="button" className="boton-texto" onClick={() => cambiar('finca')}>Crear cuenta</button>
          </>
        ) : (
          <>
            <button type="button" className="boton-texto" onClick={() => cambiar(modo === 'finca' ? 'codigo' : 'finca')}>
              {modo === 'finca' ? 'Tengo el código de una finca' : 'Crear una finca nueva'}
            </button>
            <button type="button" className="boton-texto" onClick={() => cambiar('entrar')}>Ya tengo cuenta</button>
          </>
        )}
      </form>
    </main>
  )
}
