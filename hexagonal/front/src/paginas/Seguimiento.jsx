import { useEffect, useRef, useState } from 'react'
import { useAnimales } from '../animales.js'
import { pedir, subir } from '../api.js'
import { AVISOS, CAUSAS } from '../camara.js'
import { NIVELES } from '../historial.js'
import { Enlace, volver } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Animal from '../componentes/moleculas/Animal.jsx'
import Aviso from '../componentes/moleculas/Aviso.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import './Analizar.css'
import './Seguimiento.css'

const CADA = [5, 15, 30, 60] // minutos
const PRIMERA = 10_000 // tiempo para acomodar el teléfono antes de la primera foto

const hora = (fecha) => fecha.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })

function capturar(video) {
  const lienzo = document.createElement('canvas')
  lienzo.width = video.videoWidth
  lienzo.height = video.videoHeight
  lienzo.getContext('2d').drawImage(video, 0, 0)
  return new Promise((listo, fallo) => {
    lienzo.toBlob((foto) => (foto ? listo(foto) : fallo(new Error('No se pudo tomar la foto.'))), 'image/jpeg', 0.85)
  })
}

// Toma y analiza una foto cada cierto tiempo, con la app abierta (VAC-78)
export default function Seguimiento({ animalId }) {
  const animal = useAnimales()[animalId]
  const video = useRef(null)
  const [minutos, setMinutos] = useState(15)
  const [activo, setActivo] = useState(false)
  const [proxima, setProxima] = useState(null)
  const [tomas, setTomas] = useState([])
  const [aviso, setAviso] = useState(null)

  useEffect(() => {
    if (!activo) return undefined
    let vigente = true
    let flujo, espera, pantalla
    const apagar = () => flujo?.getTracks().forEach((pista) => pista.stop())
    const parar = (causa) => {
      if (!vigente) return
      setAviso(AVISOS[causa])
      setActivo(false)
    }
    // El navegador suelta el bloqueo al ocultar la app: se vuelve a pedir al regresar
    const mantenerEncendida = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock?.request('screen').then((bloqueo) => {
        if (!vigente) return bloqueo.release()
        pantalla = bloqueo
        return undefined
      }).catch(() => {}) // sin permiso para esto, igual toma las fotos
    }
    const esperar = (ms) => {
      setProxima(new Date(Date.now() + ms))
      return new Promise((seguir) => { espera = setTimeout(seguir, ms) })
    }

    async function tomar() {
      const toma = { id: crypto.randomUUID(), hora: hora(new Date()) }
      setProxima(null)
      try {
        const foto = await subir(await capturar(video.current), 'seguimiento.jpg')
        if (!vigente) return
        toma.nivel = (await pedir('/api/analisis', JSON.stringify({ animal_id: animalId, fotos: [foto], clave_idempotencia: toma.id }))).nivel
      } catch (fallo) {
        toma.error = fallo.message // una foto que falla no detiene las siguientes
      }
      setTomas((antes) => [toma, ...antes])
    }

    async function seguir() {
      if (!navigator.mediaDevices?.getUserMedia) return parar('sin-camara') // también pasa sin HTTPS
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
      if (!vigente) return apagar() // se detuvo mientras se daba el permiso
      for (const pista of flujo.getTracks()) pista.onended = () => parar('fallo')
      video.current.srcObject = flujo
      await video.current.play()
      await esperar(PRIMERA)
      for (;;) {
        await tomar()
        if (!vigente) return undefined
        await esperar(minutos * 60_000)
      }
    }

    mantenerEncendida()
    document.addEventListener('visibilitychange', mantenerEncendida)
    seguir().catch((error) => parar(CAUSAS[error.name] ?? 'fallo'))
    return () => {
      vigente = false
      clearTimeout(espera)
      document.removeEventListener('visibilitychange', mantenerEncendida)
      pantalla?.release()
      apagar()
    }
  }, [activo, animalId, minutos])

  function empezar() {
    setAviso(null)
    setProxima(null)
    setActivo(true)
  }

  return (
    <main className="analizar">
      <Cabecera titulo="Fotos cada cierto tiempo" alVolver={() => volver(`/animales/${animalId}/analizar`)} />
      {animal && <div className="analizar-animal"><Animal animal={animal} /></div>}
      {aviso && <Aviso titulo={aviso[0]}>{aviso[1]}</Aviso>}
      {activo ? (
        <>
          <video ref={video} className="seguimiento-video" muted playsInline aria-label="Imagen de la cámara" />
          <p className="analizar-nota" role="status">{proxima ? `Próxima foto a las ${hora(proxima)}.` : 'Un momento…'} Deja la app abierta y el teléfono fijo.</p>
          <button type="button" className="boton boton-grande" onClick={() => setActivo(false)}><Icono nombre="detener" /> Detener</button>
        </>
      ) : (
        <section className="analizar-paso">
          <h2>Deja la cámara mirando al animal</h2>
          <p>De lado, completo, a 2 o 3 metros y con buena luz. La primera foto se toma a los 10 segundos.</p>
          <Campo etiqueta="Tomar una foto" como="select" value={minutos} onChange={(evento) => setMinutos(Number(evento.target.value))}>
            {CADA.map((cada) => <option key={cada} value={cada}>{cada === 60 ? 'Cada hora' : `Cada ${cada} minutos`}</option>)}
          </Campo>
          <button type="button" className="boton" onClick={empezar}><Icono nombre="camara" /> Empezar</button>
        </section>
      )}
      {tomas.length > 0 && (
        <section className="analizar-anteriores">
          <h2>Fotos de este seguimiento</h2>
          <ul aria-live="polite">
            {tomas.map((toma) => <li key={toma.id}>{toma.hora}: {toma.nivel ? <strong>{NIVELES[toma.nivel].titulo}</strong> : toma.error}</li>)}
          </ul>
          <p className="analizar-nota">Es una ayuda para decidir, no un diagnóstico. Los resultados quedan en el historial.</p>
          <Enlace a={`/animales/${animalId}`} className="boton-texto">Ver la ficha</Enlace>
        </section>
      )}
    </main>
  )
}
