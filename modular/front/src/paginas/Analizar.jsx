import { useEffect, useRef, useState } from 'react'
import { useAnimales } from '../animales.js'
import { pedir, subir } from '../api.js'
import { NIVELES } from '../historial.js'
import { useImagen } from '../imagen.js'
import { Enlace, useRuta, volver } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Animal from '../componentes/moleculas/Animal.jsx'
import Aviso from '../componentes/moleculas/Aviso.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import './Analizar.css'

// Qué foto se pide en cada paso (VAC-73). Solo la primera es obligatoria
const GUIA = [
  ['El animal completo', 'De lado, de la cabeza a la cola, a 2 o 3 metros y con buena luz.'],
  ['La zona del problema', 'De cerca y sin que se mueva. Si no notas nada raro, no hace falta.'],
  ['Otra zona', 'Solo si hay algo más que quieras revisar.'],
]
const nombreDe = (animal) => [animal.nombre ?? animal.lote, animal.arete].filter(Boolean).join(' · ') || 'Sin nombre'

// Busca señales visibles en 1 a 3 fotos de un animal. No da un diagnóstico (VAC-75)
export default function Analizar({ animalId }) {
  const { parametros } = useRuta()
  const animales = useAnimales()
  const [elegido, setElegido] = useState(animalId ?? '')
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
      setAnalisis(await pedir('/api/analisis', JSON.stringify({ animal_id: elegido, fotos: fotos.map(({ id }) => id), clave_idempotencia: clave.current })))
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
          accion={<Enlace a={`/animales/${elegido}`} className="boton">Ver la ficha</Enlace>}
        >
          {analisis.motivo}
        </Estado>
        <p className="analizar-nota">Es una ayuda para decidir, no un diagnóstico. Quedó guardado en el historial{animal ? ` de ${nombreDe(animal)}` : ''}.</p>
        <button type="button" className="boton-texto" onClick={empezarOtro}>Analizar otras fotos</button>
      </main>
    )
  }

  const paso = GUIA[fotos.length]
  return (
    <main className="analizar">
      <Cabecera titulo="Analizar un animal" alVolver={animalId ? () => volver(`/animales/${animalId}`) : undefined} />
      {animalId ? animal && <div className="analizar-animal"><Animal animal={animal} /></div> : (
        <Campo etiqueta="Animal" como="select" value={elegido} onChange={(evento) => { clave.current = crypto.randomUUID(); setElegido(evento.target.value) }}>
          <option value="">Elige un animal</option>
          {Object.values(animales).map((uno) => <option key={uno.id} value={uno.id}>{nombreDe(uno)}</option>)}
        </Campo>
      )}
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
        <button type="button" className="boton boton-grande" disabled={analizando || subiendo || !elegido} onClick={analizar}>
          {analizando ? 'Analizando…' : 'Analizar'}
        </button>
      )}
      {fotos.length > 0 && !elegido && <p className="analizar-nota">Elige el animal para poder analizar.</p>}
    </main>
  )
}

function Guardada({ id, texto }) {
  const { imagen, error } = useImagen(`/api/archivos/${encodeURIComponent(id)}`)
  if (error) return <p role="alert">{error}</p>
  return imagen ? <img src={imagen} alt={texto} /> : <p role="status">Cargando…</p>
}
