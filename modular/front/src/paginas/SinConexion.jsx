import { useCallback, useEffect, useState } from 'react'
import { hoy } from '../api.js'
import { guardarPendientes, leerFoto, pendientes } from '../offline.js'
import { subirPendiente, subirTodo } from '../sincronizar.js'
import { Enlace, volver } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import './SinConexion.css'

// Registrar la bitácora en el teléfono y subirla después (VAC-31)
export default function SinConexion({ animales }) {
  const [lista, setLista] = useState([])
  const [animalId, setAnimalId] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(hoy())
  const [fotos, setFotos] = useState([])
  const [motivo, setMotivo] = useState('Foto pendiente')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const recargar = useCallback(() => pendientes().then(setLista), [])
  useEffect(() => {
    void recargar()
    const avisar = () => void recargar()
    window.addEventListener('pendientes-cambiados', avisar)
    return () => window.removeEventListener('pendientes-cambiados', avisar)
  }, [recargar])

  // Al volver la señal se sube lo pendiente, sin duplicar nada
  useEffect(() => {
    const subir = () => void subirTodo().then(setLista)
    window.addEventListener('online', subir)
    return () => window.removeEventListener('online', subir)
  }, [])

  async function elegirFotos(evento) {
    setError('')
    const nuevas = Array.from(evento.target.files ?? []).slice(0, 3 - fotos.length)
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
      animal_id: animalId,
      nota: nota.trim(),
      fecha,
      fotos,
      motivo_sin_foto: fotos.length ? null : motivo.trim(),
      estado: 'pendiente',
      error: '',
      creado_en: new Date().toISOString(),
    }
    await guardarPendientes([...(await pendientes()), entrada])
    setNota('')
    setFotos([])
    setMotivo('Foto pendiente')
    setGuardando(false)
    await recargar()
  }

  const nombres = Object.fromEntries((animales ?? []).map((a) => [a.id, a.nombre || a.lote || a.arete]))
  const pendientesDeSubir = lista.filter((p) => p.estado !== 'subiendo')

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
          <input type="file" accept="image/*" multiple onChange={elegirFotos} disabled={fotos.length >= 3} />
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
            <button type="button" className="boton-texto" onClick={() => void subirTodo().then(setLista)}>Subir todo</button>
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
            {p.estado === 'subiendo' ? (
              <p role="status">Subiendo…</p>
            ) : (
              <button type="button" className="boton boton-borde" onClick={() => void subirPendiente(p.clave).then(setLista)}>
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
