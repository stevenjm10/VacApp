import { useCallback, useEffect, useRef, useState } from 'react'
import { hoy, pedir } from '../api.js'
import { esRecordatorio, falta, guardar, preparar, subir } from '../dictado.js'
import { Enlace, volver } from '../rutas.jsx'
import Arete from '../componentes/atomos/Arete.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import Propuesta from '../componentes/organismos/Propuesta.jsx'
import './Dictar.css'

const PASOS = { convirtiendo: 'Pasando tu voz a texto…', interpretando: 'Organizando lo que dijiste…' }
const reloj = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

// Grabar, revisar y guardar. Con «animalId» se dicta para ese animal, sin nombrarlo
export default function Dictar({ animalId }) {
  const regreso = animalId ? `/animales/${animalId}` : '/'
  const grabadora = useRef(null)
  const audio = useRef(null) // se conserva para reintentar si falla la conexión
  const [animal, setAnimal] = useState(null)
  const [noExiste, setNoExiste] = useState(false)
  const [fase, setFase] = useState('listo') // listo, grabando, pausa, convirtiendo, interpretando, revisar, guardando, hecho
  const [segundos, setSegundos] = useState(0)
  const [texto, setTexto] = useState('')
  const [referencia, setReferencia] = useState(null)
  const [propuestas, setPropuestas] = useState([])
  const [motivo, setMotivo] = useState('Foto pendiente')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!animalId) return
    pedir(`/api/tratamientos/ficha/${encodeURIComponent(animalId)}`, undefined, undefined, 'GET')
      .then((ficha) => setAnimal(ficha.animal))
      .catch((fallo) => ([404, 422].includes(fallo.estado) ? setNoExiste(true) : setError(fallo.message)))
  }, [animalId])

  useEffect(() => {
    if (fase !== 'grabando') return
    const cada = setInterval(() => setSegundos((s) => s + 1), 1000)
    return () => clearInterval(cada)
  }, [fase])

  const apagar = useCallback(() => {
    const actual = grabadora.current
    grabadora.current = null
    if (!actual) return
    actual.onstop = null
    actual.stop()
    actual.pistas.forEach((pista) => pista.stop())
  }, [])
  useEffect(() => apagar, [apagar]) // al salir de la pantalla el micrófono no queda abierto

  const porGuardar = propuestas.filter((p) => p.estado === 'pendiente')
  const sinTerminar = ['grabando', 'pausa', 'convirtiendo', 'interpretando', 'guardando'].includes(fase) || porGuardar.length > 0
  useEffect(() => {
    if (!sinTerminar) return
    const avisar = (evento) => evento.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sinTerminar])

  function salir() {
    if (!sinTerminar || window.confirm('Lo que no has guardado se perderá. ¿Quieres salir?')) volver(regreso)
  }

  async function interpretar(dicho, referencia_audio) {
    setError('')
    setFase('interpretando')
    try {
      const datos = await pedir('/api/dictados/interpretar', JSON.stringify({ texto: dicho, hoy: hoy(), animal_id: animalId ?? null }))
      const lista = [...datos.novedades, ...(datos.recordatorios ?? [])].map((p) => preparar(p, { referencia_audio, texto: dicho }))
      setPropuestas(lista)
      if (!lista.length) setError('No encontramos nada que anotar. Corrige el texto o graba otra vez.')
      setFase(lista.length ? 'revisar' : 'listo')
    } catch (fallo) {
      setError(fallo.message)
      setFase('listo')
    }
  }

  async function procesar() {
    setError('')
    setFase('convirtiendo')
    let dicho
    try {
      dicho = (await pedir('/api/dictados/transcribir', audio.current, audio.current.type)).texto
    } catch (fallo) {
      setError(fallo.message)
      setFase('listo')
      return
    }
    setTexto(dicho)
    const id = await subir(audio.current, 'dictado.webm').catch(() => null)
    audio.current = null
    setReferencia(id)
    if (dicho.trim()) await interpretar(dicho, id)
    else setFase('listo')
    if (!id) setError((previo) => previo || 'El texto está listo, pero el audio no se guardó. Puedes seguir.')
    if (!dicho.trim()) setError('No se escuchó nada. Graba otra vez más cerca del micrófono.')
  }

  async function grabar() {
    setError('')
    let microfono
    try {
      microfono = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError('No se pudo usar el micrófono. Permítelo en el navegador o escribe lo que pasó.')
      return
    }
    const trozos = []
    const nueva = new MediaRecorder(microfono)
    nueva.pistas = microfono.getTracks()
    nueva.ondataavailable = (evento) => trozos.push(evento.data)
    nueva.onstop = () => {
      nueva.pistas.forEach((pista) => pista.stop())
      grabadora.current = null
      audio.current = new Blob(trozos, { type: nueva.mimeType })
      void procesar() // avisa de sus propios errores
    }
    audio.current = null
    setReferencia(null) // cada grabación estrena audio
    setSegundos(0)
    nueva.start()
    grabadora.current = nueva
    setFase('grabando')
  }

  function pausar() {
    if (fase === 'grabando') grabadora.current.pause()
    else grabadora.current.resume()
    setFase(fase === 'grabando' ? 'pausa' : 'grabando')
  }

  const cambiar = (clave) => (cambios) => setPropuestas((lista) => lista.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)))

  async function guardarTodo() {
    setError('')
    setFase('guardando')
    let fallos = 0
    for (const p of porGuardar) { // de una en una: si una falla, las demás se guardan igual
      try {
        await guardar(p, motivo)
        cambiar(p.clave)({ estado: 'guardado', error: '' })
      } catch (fallo) {
        fallos += 1
        cambiar(p.clave)({ error: fallo.message })
      }
    }
    if (fallos) {
      setError(`${fallos === 1 ? 'Un registro no se guardó' : `${fallos} registros no se guardaron`}. Lo demás ya está guardado.`)
      setFase('revisar')
    } else if (animalId) volver(regreso) // la ficha se vuelve a leer y muestra lo nuevo
    else setFase('hecho')
  }

  if (noExiste) {
    return (
      <main className="pagina">
        <Estado role="alert" titulo="No encontramos este animal" accion={<Enlace a="/animales" className="boton">Ver mis animales</Enlace>}>
          Puede que no exista o que no sea de tu finca.
        </Estado>
      </main>
    )
  }

  const nombre = animal && (animal.nombre ?? animal.lote ?? `Arete ${animal.arete}`)
  const revisando = ['revisar', 'guardando'].includes(fase)
  const grabando = ['grabando', 'pausa'].includes(fase)
  const guardadas = propuestas.filter((p) => p.estado === 'guardado')
  return (
    <main className="pagina dictar">
      <header>
        <button type="button" className="volver" onClick={salir}><Icono nombre="volver" /> <span>Volver</span></button>
        <h1>{revisando ? 'Revisar dictado' : fase === 'hecho' ? 'Todo quedó guardado' : 'Grabar dictado'}</h1>
        {nombre && <p className="dictar-animal">{animal.arete && <Arete numero={animal.arete} />} <strong>{nombre}</strong></p>}
      </header>
      {error && <p role="alert" className="dictar-error">{error}</p>}

      {grabando && (
        <section className="dictar-grabadora">
          <p role="status">{fase === 'pausa' ? 'En pausa' : 'Grabando'}</p>
          <span className={`dictar-microfono ${fase}`}><Icono nombre="microfono" tamano={48} /></span>
          <p className="dictar-reloj" role="timer">{reloj(segundos)}</p>
          <button type="button" className="boton boton-borde" onClick={pausar}>{fase === 'pausa' ? 'Continuar' : 'Pausar'}</button>
          <button type="button" className="boton" onClick={() => grabadora.current.stop()}>Detener y revisar</button>
        </section>
      )}

      {fase in PASOS && <p role="status" className="dictar-espera">{PASOS[fase]}</p>}

      {fase === 'listo' && (
        <section className="dictar-grabadora">
          <button type="button" className="dictar-microfono" onClick={grabar} aria-label="Grabar"><Icono nombre="microfono" tamano={48} /></button>
          <p>{animalId ? 'Cuenta qué pasó: peso, comida, vacunas o lo que le diste.' : 'Di el nombre o el arete y cuenta qué pasó con cada animal.'}</p>
          {audio.current && <button type="button" className="boton" onClick={procesar}>Intentar otra vez con el mismo audio</button>}
          <label className="dictar-texto">
            {texto ? 'Lo que dijiste (puedes corregirlo)' : 'O escríbelo'}
            <textarea rows="4" maxLength="4000" value={texto} onChange={(evento) => setTexto(evento.target.value)} />
          </label>
          <button type="button" className="boton boton-borde" disabled={!texto.trim()} onClick={() => interpretar(texto, referencia)}>Revisar</button>
        </section>
      )}

      {revisando && (
        <>
          <details className="dictar-texto">
            <summary>Lo que dijiste</summary>
            <textarea aria-label="Texto del dictado" rows="4" maxLength="4000" value={texto} onChange={(evento) => setTexto(evento.target.value)} />
            {/* Con algo ya guardado, interpretar de nuevo lo duplicaría */}
            {!guardadas.length && (
              <button type="button" className="boton boton-borde" disabled={!texto.trim() || fase === 'guardando'} onClick={() => interpretar(texto, referencia)}>Volver a interpretar</button>
            )}
          </details>
          {propuestas.map((p) => <Propuesta key={p.clave} propuesta={p} motivo={motivo} bloqueada={fase === 'guardando'} alCambiar={cambiar(p.clave)} />)}
          {porGuardar.some((p) => !esRecordatorio(p) && !p.fotos.length) && (
            <label className="dictar-texto">
              Si no hay foto, ¿por qué?
              <input value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
            </label>
          )}
          {porGuardar.length > 0
            ? (
              <button type="button" className="boton" disabled={fase === 'guardando' || porGuardar.some((p) => falta(p, motivo))} onClick={guardarTodo}>
                {fase === 'guardando' ? 'Guardando…' : 'Guardar todo'}
              </button>
            )
            : <button type="button" className="boton" onClick={() => volver(regreso)}>Terminar</button>}
        </>
      )}

      {fase === 'hecho' && (
        <>
          {guardadas.map((p) => <Propuesta key={p.clave} propuesta={p} motivo={motivo} />)}
          <Enlace a="/animales" className="boton">Ver mis animales</Enlace>
          <button type="button" className="boton boton-borde" onClick={() => { setPropuestas([]); setTexto(''); setReferencia(null); setFase('listo') }}>Grabar otro dictado</button>
        </>
      )}
    </main>
  )
}
