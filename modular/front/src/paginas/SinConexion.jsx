import { useCallback, useEffect, useState } from 'react'
import { hoy } from '../api.js'
import { cambiarPendientes, leerFoto, pendientes } from '../offline.js'
import { estaSubiendo, subirPendiente, subirTodo } from '../sincronizar.js'
import { Enlace, volver } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import './SinConexion.css'

const FORMATOS = 'image/jpeg,image/png,image/webp' // los que acepta la API

// Registrar la bitácora en el teléfono y subirla después (VAC-31)
export default function SinConexion({ animales, usuarioId, alGuardar }) {
  const [lista, setLista] = useState([])
  const [animalId, setAnimalId] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(hoy())
  const [fotos, setFotos] = useState([])
  const [motivo, setMotivo] = useState('Foto pendiente')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const recargar = useCallback(
    () => pendientes().then((todas) => setLista(usuarioId ? todas.filter((p) => p.usuario_id === usuarioId) : todas)),
    [usuarioId],
  )
  useEffect(() => {
    void recargar()
    const avisar = () => void recargar()
    window.addEventListener('pendientes-cambiados', avisar)
    return () => window.removeEventListener('pendientes-cambiados', avisar)
  }, [recargar])

  async function elegirFotos(evento) {
    setError('')
    const nuevas = Array.from(evento.target.files ?? []).slice(0, 3 - fotos.length)
    // Lo que el servidor rechaza no se guarda: dejaría la bitácora sin poder subir
    if (nuevas.some((foto) => foto.type && !FORMATOS.includes(foto.type))) {
      setError('Solo se aceptan fotos JPG, PNG o WebP. Elige otra.')
      evento.target.value = ''
      return
    }
    if (nuevas.some((foto) => foto.size > 8 * 1024 * 1024)) {
      setError('Cada foto debe pesar menos de 8 MB. Elige otra.')
      evento.target.value = ''
      return
    }
    try {
      const leidas = await Promise.all(nuevas.map(leerFoto))
      setFotos((actuales) => [...actuales, ...leidas])
    } catch {
      setError('No pudimos leer una de las fotos.')
    }
    evento.target.value = ''
  }

  async function guardar(evento) {
    evento.preventDefault()
    if (!animalId || !nota.trim() || (!fotos.length && !motivo.trim())) {
      setError('Elige el animal, escribe qué pasó y adjunta una foto o el motivo de su falta.')
      return
    }
    setGuardando(true)
    setError('')
    const entrada = {
      clave: crypto.randomUUID(),
      usuario_id: usuarioId ?? null,
      animal_id: animalId,
      nota: nota.trim(),
      fecha,
      fotos,
      motivo_sin_foto: fotos.length ? null : motivo.trim(),
      estado: 'pendiente',
      error: '',
      creado_en: new Date().toISOString(),
    }
    try {
      await cambiarPendientes((lista) => [...lista, entrada])
    } catch {
      setError('No se guardó: el teléfono no tiene espacio. Libera espacio o quita una foto y guarda otra vez.')
      setGuardando(false)
      return
    }
    setNota('')
    setFotos([])
    setMotivo('Foto pendiente')
    setGuardando(false)
    window.dispatchEvent(new Event('pendientes-cambiados')) // la lista y el contador del menú
    alGuardar?.()
  }

  const nombres = Object.fromEntries(Object.values(animales ?? {}).map((a) => [a.id, a.nombre || a.lote || a.arete]))
  const pendientesDeSubir = lista.filter((p) => !estaSubiendo(p.clave))

  return (
    <main className="sin-conexion">
      <Cabecera titulo="Sin conexión" detalle="Guarda la bitácora en el teléfono y súbela después" alVolver={() => volver('/')} />
      {error && <p role="alert" className="aviso-error">{error}</p>}
      <form className="sin-conexion-forma" onSubmit={guardar}>
        <h2>Anotar sin señal</h2>
        <Campo etiqueta="Animal" como="select" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
          <option value="">Elige un animal</option>
          {Object.entries(nombres).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
        </Campo>
        <Campo etiqueta="Fecha" type="date" value={fecha} max={hoy()} onChange={(e) => setFecha(e.target.value)} />
        <Campo etiqueta="Qué pasó" como="textarea" rows="4" value={nota} onChange={(e) => setNota(e.target.value)} />
        <label className="sin-conexion-fotos">
          Fotos (hasta 3)
          <input type="file" accept={FORMATOS} multiple onChange={elegirFotos} disabled={fotos.length >= 3} />
        </label>
        {fotos.length > 0 && <p role="status">{fotos.length} {fotos.length === 1 ? 'foto guardada' : 'fotos guardadas'} en el teléfono</p>}
        {!fotos.length && <Campo etiqueta="Si no hay foto, ¿por qué?" value={motivo} onChange={(e) => setMotivo(e.target.value)} />}
        <button type="submit" className="boton boton-grande" disabled={guardando || !Object.keys(nombres).length}>
          <Icono nombre="confirmar" /> {guardando ? 'Guardando…' : 'Guardar en el teléfono'}
        </button>
      </form>

      <section className="sin-conexion-lista">
        <div className="sin-conexion-titulo">
          <h2>Qué falta por subir ({pendientesDeSubir.length})</h2>
          {pendientesDeSubir.length > 0 && (
            <button type="button" className="boton-texto" onClick={() => void subirTodo(usuarioId).then(recargar)}>Subir todo</button>
          )}
        </div>
        {!lista.length ? (
          <Estado titulo="Nada pendiente" dibujo={<span className="estado-circulo"><Icono nombre="confirmar" tamano={40} /></span>}>
            Todo lo que anotaste ya está en la finca.
          </Estado>
        ) : lista.map((p) => (
          <article key={p.clave} className="sin-conexion-fila">
            <h3>{p.nota}</h3>
            <p>{nombres[p.animal_id] ?? p.animal_id} · {p.fecha} · {(p.fotos ?? []).length} fotos</p>
            {p.estado === 'error' && <p role="alert">No se pudo subir: {p.error}</p>}
            {estaSubiendo(p.clave) ? (
              <p role="status">Subiendo…</p>
            ) : (
              <button type="button" className="boton boton-borde" onClick={() => void subirPendiente(p.clave, usuarioId).then(recargar)}>
                <Icono nombre="reintentar" /> Subir ahora
              </button>
            )}
          </article>
        ))}
        <Enlace a="/animales" className="boton-texto">Ver los animales descargados</Enlace>
      </section>
    </main>
  )
}
