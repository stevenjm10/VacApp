import { useEffect, useRef, useState } from 'react'
import { crearLector, esCodigo } from '../lector.js'
import { Enlace, ir, volver } from '../rutas.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import './Escanear.css'

const ESPERA = 20_000 // sin leer nada en este tiempo, se ofrece ayuda
const PAUSA = 150 // entre lecturas, para no gastar batería

const CAUSAS = { NotAllowedError: 'bloqueada', SecurityError: 'bloqueada', NotFoundError: 'sin-camara' }
const AVISOS = {
  bloqueada: ['Cámara bloqueada', 'Abre los permisos de este sitio en tu navegador. En Cámara, elige Permitir y vuelve aquí.'],
  'sin-camara': ['No encontramos una cámara', 'Puedes buscar al animal por su arete o nombre.'],
  fallo: ['No pudimos abrir la cámara', 'Cierra otras aplicaciones que la estén usando e inténtalo otra vez.'],
}

async function estadoInicial() {
  if (!navigator.mediaDevices?.getUserMedia) return 'sin-camara' // también pasa sin HTTPS
  try {
    const { state } = await navigator.permissions.query({ name: 'camera' })
    return { granted: 'camara', denied: 'bloqueada' }[state] ?? 'permiso'
  } catch {
    return 'permiso' // el navegador no lo dice: se explica antes de pedirlo
  }
}

export default function Escanear() {
  const video = useRef(null)
  const [estado, setEstado] = useState('')

  useEffect(() => {
    let vigente = true
    estadoInicial()
      .then((inicial) => vigente && setEstado(inicial))
      .catch(() => vigente && setEstado('fallo'))
    return () => {
      vigente = false
    }
  }, [])

  useEffect(() => {
    if (estado !== 'camara') return undefined
    let activa = true
    let flujo
    const apagar = () => flujo?.getTracks().forEach((pista) => pista.stop())

    async function leer() {
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      if (!activa) return apagar() // se salió mientras se daba el permiso
      for (const pista of flujo.getTracks()) pista.onended = () => activa && setEstado('fallo')
      video.current.srcObject = flujo
      await video.current.play()
      const lector = await crearLector()
      const limite = Date.now() + ESPERA
      while (activa) {
        const texto = await lector(video.current)
        if (!activa) return undefined
        if (texto) return ir(`/qr/${esCodigo(texto) ? texto : 'desconocido'}`, { reemplazar: true })
        if (Date.now() > limite) return setEstado('sin-lectura')
        await new Promise((seguir) => { setTimeout(seguir, PAUSA) })
      }
      return undefined
    }
    leer().catch((error) => activa && setEstado(CAUSAS[error.name] ?? 'fallo'))
    return () => {
      activa = false
      apagar()
    }
  }, [estado])

  const encender = () => setEstado('camara')
  const buscar = (clase) => <Enlace a="/animales" className={clase}>Buscar por arete o nombre</Enlace>
  const aviso = AVISOS[estado]
  return (
    <main className="escanear">
      <header>
        <button type="button" className="volver" aria-label="Volver" onClick={() => volver('/animales')}><Icono nombre="volver" /></button>
        <h1>Revisar un animal</h1>
      </header>
      {aviso ? (
        <Estado
          role="alert" titulo={aviso[0]} dibujo={<span className="estado-circulo"><Icono nombre="aviso" tamano={40} /></span>}
          accion={<>
            {estado !== 'sin-camara' && <button type="button" className="boton" onClick={encender}>Intentar de nuevo</button>}
            {buscar('boton boton-borde')}
          </>}
        >
          {aviso[1]}
        </Estado>
      ) : (
        <div className="escanear-camara">
          <video ref={video} hidden={estado !== 'camara'} muted playsInline aria-label="Imagen de la cámara" />
          {estado === 'camara' && <>
            <p className="escanear-indicacion" role="status">Apunta al código del animal.</p>
            <span className="escanear-recuadro" />
          </>}
          {estado === 'permiso' && (
            <Hoja titulo="VacApp necesita la cámara" texto="Para leer el código del animal.">
              <button type="button" className="boton" onClick={encender}>Permitir cámara</button>
              <Enlace a="/animales" className="escanear-otra">Ahora no</Enlace>
            </Hoja>
          )}
          {estado === 'sin-lectura' && (
            <Hoja titulo="No se pudo leer el código" texto="Límpialo o acércate un poco. También puedes buscar por arete o nombre.">
              <button type="button" className="boton" onClick={encender}>Intentar otra vez</button>
              {buscar('escanear-otra')}
            </Hoja>
          )}
        </div>
      )}
      {estado === 'camara' && <footer>{buscar('boton boton-borde')}</footer>}
    </main>
  )
}

function Hoja({ titulo, texto, children }) {
  return (
    <section className="escanear-hoja" role="alert">
      <h2>{titulo}</h2>
      <p>{texto}</p>
      {children}
    </section>
  )
}
