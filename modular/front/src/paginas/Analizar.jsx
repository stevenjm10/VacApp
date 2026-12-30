import { useEffect, useId, useRef, useState } from 'react'
import { useAnimales } from '../animales.js'
import { pedir, subir } from '../api.js'
import { diaDe, diaMesYAnio, NIVELES } from '../historial.js'
import { useImagen } from '../imagen.js'
import { Enlace, useRuta, volver } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Animal from '../componentes/moleculas/Animal.jsx'
import Aviso from '../componentes/moleculas/Aviso.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import Selector from '../componentes/moleculas/Selector.jsx'
import './Analizar.css'

// Qué foto se pide en cada paso (VAC-73). Solo la primera es obligatoria
const GUIA = [
  ['El animal completo', 'De lado, de la cabeza a la cola, a 2 o 3 metros y con buena luz.'],
  ['La zona del problema', 'De cerca y sin que se mueva. Si no notas nada raro, no hace falta.'],
  ['Otra zona', 'Solo si hay algo más que quieras revisar.'],
]
const nombreDe = (animal) => [animal.nombre ?? animal.lote, animal.arete].filter(Boolean).join(' · ') || 'Sin nombre'

const registrarlo = (nombre) => `/animales/registrar?${new URLSearchParams({ analizado: nombre })}`

// Busca señales visibles en 1 a 3 fotos de un animal. No da un diagnóstico (VAC-75)
export default function Analizar({ animalId }) {
  const { parametros } = useRuta()
  const animales = useAnimales()
  const [elegido, setElegido] = useState(animalId ?? '')
  const [deFuera, setDeFuera] = useState(false) // se evalúa antes de comprarlo: no entra al inventario (VAC-76)
  const [nombre, setNombre] = useState('')
  // Las del dictado ya están guardadas: llegan por su id
  const [fotos, setFotos] = useState(() => (parametros.get('fotos')?.split(',') ?? []).filter((id) => /^[\w-]+$/.test(id)).slice(0, GUIA.length).map((id) => ({ id })))
  const [subiendo, setSubiendo] = useState(false)
  const [analizando, setAnalizando] = useState(false)
  const [error, setError] = useState('')
  const [analisis, setAnalisis] = useState(null)
  const clave = useRef(crypto.randomUUID()) // el reintento usa la misma: no se guarda dos veces
  const vistas = useRef([])
  useEffect(() => () => vistas.current.forEach((vista) => URL.revokeObjectURL(vista)), [])

  const animal = animales[elegido]
  const listo = deFuera ? nombre.trim() : elegido
  const otroAnimal = (cambiar) => (valor) => { // con otro animal es otro análisis
    clave.current = crypto.randomUUID()
    cambiar(valor)
  }
  const cambiarFotos = (nuevas) => { // otras fotos son otro análisis
    clave.current = crypto.randomUUID()
    setFotos(nuevas)
    setError('')
  }

  async function agregar(evento) {
    const archivo = evento.target.files?.[0]
    if (!archivo) return
    setError('')
    setSubiendo(true)
    try {
      const id = await subir(archivo)
      const vista = URL.createObjectURL(archivo)
      vistas.current.push(vista)
      cambiarFotos([...fotos, { id, vista }])
    } catch (fallo) {
      setError(fallo.message)
    }
    setSubiendo(false)
  }

  async function analizar() {
    setError('')
    setAnalizando(true)
    try {
      setAnalisis(await pedir('/api/analisis', JSON.stringify({ ...(deFuera ? { nombre } : { animal_id: elegido }), fotos: fotos.map(({ id }) => id), clave_idempotencia: clave.current })))
      window.scrollTo?.(0, 0)
    } catch (fallo) {
      setError(fallo.message)
    }
    setAnalizando(false)
  }

  function empezarOtro() {
    cambiarFotos([])
    setAnalisis(null)
  }

  if (analisis) {
    const nivel = NIVELES[analisis.nivel]
    return (
      <main className="analizar">
        <Cabecera titulo="Resultado" />
        <Estado
          role="status" titulo={nivel.titulo}
          dibujo={<span className="estado-circulo" data-nivel={analisis.nivel}><Icono nombre={nivel.icono} tamano={40} /></span>}
          accion={deFuera
            ? <Enlace a={registrarlo(analisis.nombre)} className="boton boton-borde">Registrarlo en mi finca</Enlace>
            : <Enlace a={`/animales/${elegido}`} className="boton">Ver la ficha</Enlace>}
        >
          {analisis.motivo}
        </Estado>
        <p className="analizar-nota">Es una ayuda para decidir, no un diagnóstico. {deFuera ? `Quedó guardado como «${analisis.nombre}».` : `Quedó guardado en el historial${animal ? ` de ${nombreDe(animal)}` : ''}.`}</p>
        <button type="button" className="boton-texto" onClick={empezarOtro}>Analizar otras fotos</button>
      </main>
    )
  }

  const paso = GUIA[fotos.length]
  return (
    <main className="analizar">
      <Cabecera titulo="Analizar un animal" alVolver={animalId ? () => volver(`/animales/${animalId}`) : undefined} />
      {animalId ? animal && <div className="analizar-animal"><Animal animal={animal} /></div> : (
        <>
          <Selector etiqueta="De quién es el animal" opciones={['De mi finca', 'De otra finca']} elegida={deFuera ? 1 : 0} alElegir={otroAnimal((posicion) => setDeFuera(posicion === 1))} />
          {deFuera ? (
            <Campo
              etiqueta="Nombre o nota" maxLength={120} autoComplete="off" value={nombre} onChange={(evento) => otroAnimal(setNombre)(evento.target.value)}
              ayuda="No entra a tu inventario. Usa el mismo nombre para juntar sus análisis."
            />
          ) : (
            <Campo etiqueta="Animal" como="select" value={elegido} onChange={(evento) => otroAnimal(setElegido)(evento.target.value)}>
              <option value="">Elige un animal</option>
              {Object.values(animales).map((uno) => <option key={uno.id} value={uno.id}>{nombreDe(uno)}</option>)}
            </Campo>
          )}
        </>
      )}
      {elegido && !deFuera && !fotos.length && <Enlace a={`/animales/${elegido}/seguimiento`} className="boton-texto">Tomar fotos cada cierto tiempo</Enlace>}
      {fotos.length > 0 && (
        <ul className="analizar-fotos">
          {fotos.map((foto, n) => (
            <li key={foto.id}>
              {foto.vista ? <img src={foto.vista} alt={`Foto ${n + 1}`} /> : <Guardada id={foto.id} texto={`Foto ${n + 1}`} />}
              <button type="button" className="boton-texto" aria-label={`Quitar la foto ${n + 1}`} disabled={analizando || subiendo} onClick={() => cambiarFotos(fotos.filter((otra) => otra !== foto))}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
      {paso && !analizando && (
        <section className="analizar-paso">
          <h2>Foto {fotos.length + 1}. {paso[0]}{fotos.length > 0 && <span> (opcional)</span>}</h2>
          <p>{paso[1]}</p>
          <label className={`boton ${fotos.length ? 'boton-borde' : ''}`}>
            <Icono nombre="camara" /> {subiendo ? 'Subiendo foto…' : fotos.length ? 'Agregar otra foto' : 'Tomar o elegir la foto'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="solo-lector" disabled={subiendo} onChange={agregar} />
          </label>
        </section>
      )}
      {error && <Aviso>{error}</Aviso>}
      {fotos.length > 0 && (
        <button type="button" className="boton boton-grande" disabled={analizando || subiendo || !listo} onClick={analizar}>
          {analizando ? 'Analizando…' : 'Analizar'}
        </button>
      )}
      {fotos.length > 0 && !listo && <p className="analizar-nota">{deFuera ? 'Escribe un nombre o una nota para poder analizar.' : 'Elige el animal para poder analizar.'}</p>}
      {deFuera && <DeFuera />}
    </main>
  )
}

// Los que se analizaron y todavía no son de la finca, con sus análisis juntos por nombre
function DeFuera() {
  const titulo = useId()
  const [analisis, setAnalisis] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    pedir('/api/analisis', undefined, undefined, 'GET')
      .then((lista) => vigente && setAnalisis(lista))
      .catch((fallo) => vigente && setError(fallo.message))
    return () => {
      vigente = false
    }
  }, [])
  if (error) return <Aviso titulo="No pudimos cargar los análisis anteriores">{error}</Aviso>
  if (!analisis.length) return null
  return (
    <section className="analizar-anteriores" aria-labelledby={titulo}>
      <h2 id={titulo}>Ya analizados</h2>
      {[...new Set(analisis.map((a) => a.nombre))].map((nombre) => (
        <article key={nombre} className="analizar-paso">
          <h3>{nombre}</h3>
          <ul>
            {analisis.filter((a) => a.nombre === nombre).map((a) => <li key={a.id}>{diaMesYAnio(diaDe(a.creado_en))}: <strong>{NIVELES[a.nivel].titulo}</strong></li>)}
          </ul>
          <Enlace a={registrarlo(nombre)} className="boton-texto">Registrarlo en mi finca</Enlace>
        </article>
      ))}
    </section>
  )
}

function Guardada({ id, texto }) {
  const { imagen, error } = useImagen(`/api/archivos/${encodeURIComponent(id)}`)
  if (error) return <p role="alert">{error}</p>
  return imagen ? <img src={imagen} alt={texto} /> : <p role="status">Cargando…</p>
}
