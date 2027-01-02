import { useRef, useState } from 'react'
import { hoy, pedir } from './api.js'
import { cuantos, ESPECIES, especieDe, mayuscula } from './especies.js'
import { pedirODejar } from './sincronizar.js'
import { Enlace, ir, useRuta, volver } from './rutas.jsx'
import Campo from './componentes/atomos/Campo.jsx'
import Especie from './componentes/atomos/Especie.jsx'
import Icono from './componentes/atomos/Icono.jsx'
import Animal from './componentes/moleculas/Animal.jsx'
import Aviso from './componentes/moleculas/Aviso.jsx'
import Cabecera from './componentes/moleculas/Cabecera.jsx'
import Selector from './componentes/moleculas/Selector.jsx'
import './componentes/moleculas/FiltroEspecies.css'
import './RegistroAnimal.css'

const igual = (uno, otro) => uno?.trim().toUpperCase() === otro?.trim().toUpperCase() // como compara la API

// Registrar un animal con arete o un lote con su cantidad (VAC-11)
export default function RegistroAnimal({ finca }) {
  const analizado = useRuta().parametros.get('analizado') // se analizó antes de comprarlo (VAC-76)
  const guardado = useRef(null) // si solo fallan sus análisis, reintentar no registra otro
  const [esLote, setEsLote] = useState(false)
  const [datos, setDatos] = useState({ especie: 'bovino', nombre: analizado ?? '' })
  const [conMas, setConMas] = useState(false)
  const [error, setError] = useState(null)
  const [repetido, setRepetido] = useState(null) // el animal que ya tiene ese arete
  const [enviando, setEnviando] = useState(false)
  const [listo, setListo] = useState(null) // el lote recién guardado, o lo que espera la conexión

  const campo = (name) => ({ name, value: datos[name] ?? '', onChange: (evento) => setDatos({ ...datos, [name]: evento.target.value }) })
  const limpiar = () => {
    setError(null)
    setRepetido(null)
  }

  async function enviar(evento) {
    evento.preventDefault()
    // Solo los campos a la vista; lo que quedó vacío no se envía
    const llenos = Object.fromEntries([...new FormData(evento.target)].filter(([, valor]) => valor.trim()))
    limpiar()
    setEnviando(true)
    try {
      const animal = guardado.current
        // Con análisis hace falta su id: no puede esperar
        ?? await (analizado ? pedir : pedirODejar.bind(null, `Registrar ${llenos.nombre ?? llenos.lote ?? llenos.arete}`))('/api/animales', JSON.stringify(llenos))
      if (animal.enEspera) return setListo(animal)
      guardado.current = animal
      if (analizado) await pedir('/api/analisis/compras', JSON.stringify({ nombre: analizado, animal_id: animal.id }))
      if (!esLote) return ir(`/animales/${animal.id}?nuevo`, { reemplazar: true })
      setListo(animal)
    } catch (fallo) {
      setError(fallo)
      if (fallo.estado === 409) {
        const animales = await pedir('/api/animales', undefined, undefined, 'GET').catch(() => []) // para abrir su ficha
        setRepetido(animales.find(({ arete }) => igual(arete, llenos.arete)) ?? null)
      }
    }
    setEnviando(false)
  }

  if (listo?.enEspera) {
    return (
      <main className="registro">
        <section className="registro-listo" role="status">
          <span><Icono nombre="confirmar" tamano={30} /></span>
          <h1>{listo.nombre ?? listo.lote ?? listo.arete} quedó en el teléfono</h1>
          <p>No hay conexión. Se registrará solo cuando vuelva, y ahí tendrá su ficha.</p>
          <Enlace a="/sin-conexion" className="boton">Ver lo que falta subir</Enlace>
          <Enlace a="/" className="boton boton-borde">Volver a Inicio</Enlace>
        </section>
      </main>
    )
  }

  if (listo) {
    return (
      <main className="registro">
        <section className="registro-listo" role="status">
          <span><Icono nombre="confirmar" tamano={30} /></span>
          <h1>{listo.lote} ya está en tu finca</h1>
          <p><strong>{cuantos(listo.cantidad, listo.especie)}</strong></p>
          <p>Los animales del lote se cuentan por separado de los que tienen arete.</p>
          <Enlace a={`/animales/${listo.id}`} className="boton">Ver ficha del lote</Enlace>
          <Enlace a="/animales?ver=lotes" className="boton boton-borde">Volver a lotes</Enlace>
        </section>
      </main>
    )
  }

  const { uno } = especieDe(datos.especie)
  const previa = esLote
    ? { especie: datos.especie, lote: datos.lote || 'Lote sin nombre', cantidad: Number(datos.cantidad) }
    : { especie: datos.especie, arete: datos.arete, nombre: datos.nombre || 'Sin nombre', raza: datos.raza }
  const salir = () => volver('/animales')

  return (
    <main className="registro">
      <Cabecera titulo={esLote ? 'Registrar lote' : 'Registrar animal'} detalle={finca} alVolver={salir} />
      {analizado && <p className="registro-analizado">Los análisis de «{analizado}» pasarán a su ficha.</p>}
      <div className="registro-columnas">
        <form onSubmit={enviar} onChange={limpiar}>
          <div className="registro-campos">
            <Selector
              etiqueta="Tipo de registro" opciones={['Animal', 'Lote']} elegida={esLote ? 1 : 0}
              alElegir={(posicion) => {
                setEsLote(posicion === 1)
                limpiar()
              }}
            />
            <fieldset className="registro-especies">
              <legend>Especie <strong>{mayuscula(uno)}</strong></legend>
              {ESPECIES.map((especie) => (
                <label key={especie.id}>
                  <input type="radio" className="solo-lector" {...campo('especie')} value={especie.id} checked={datos.especie === especie.id} />
                  <Especie id={especie.id} tamano={34} />
                  {mayuscula(especie.uno)}
                  {datos.especie === especie.id && <span className="filtro-marca"><Icono nombre="confirmar" tamano={14} /></span>}
                </label>
              ))}
            </fieldset>
            {esLote ? (
              <>
                <Campo etiqueta="Nombre del lote" required {...campo('lote')} />
                <Campo
                  etiqueta="Animales sin arete" type="number" inputMode="numeric" min="1" max="1000000" required {...campo('cantidad')}
                  ayuda="Cuenta solo los que no tengan una ficha individual."
                />
              </>
            ) : (
              <>
                <div>
                  <Campo etiqueta="Arete" autoComplete="off" required {...campo('arete')} invalido={error?.estado === 409} />
                  {error?.estado === 409 && (
                    <p role="alert" className="registro-repetido">
                      El arete {datos.arete} ya pertenece a {repetido ? repetido.nombre ?? 'otro animal' : 'otro animal de tu finca'}.
                    </p>
                  )}
                  {repetido && (
                    <Enlace a={`/animales/${repetido.id}`} className="boton boton-borde">Abrir ficha de {repetido.nombre ?? 'ese animal'} ({repetido.arete})</Enlace>
                  )}
                </div>
                <Campo etiqueta="Nombre (opcional)" autoComplete="off" {...campo('nombre')} />
                <Campo
                  etiqueta="Peso en kilos (opcional)" type="number" inputMode="decimal" step="any" min="0.01" max="99999" {...campo('peso_real_kg')}
                  ayuda="El de la balanza. Si no lo sabes, puedes anotarlo después."
                />
              </>
            )}
            {conMas && (
              <>
                {!esLote && <Campo etiqueta="Raza (opcional)" {...campo('raza')} />}
                {!esLote && (
                  <Campo etiqueta="Sexo (opcional)" como="select" {...campo('sexo')}>
                    <option value="">Sin indicar</option>
                    <option value="hembra">Hembra</option>
                    <option value="macho">Macho</option>
                  </Campo>
                )}
                <Campo etiqueta="Fecha de nacimiento (opcional)" type="date" max={hoy()} {...campo('nacimiento')} />
              </>
            )}
            <button type="button" className="boton-texto" aria-expanded={conMas} onClick={() => setConMas(!conMas)}>
              {conMas ? 'Ocultar datos opcionales' : <><Icono nombre="agregar" tamano={20} /> Agregar más datos</>}
            </button>
            {error && error.estado !== 409 && <Aviso titulo={guardado.current ? 'El animal se guardó, pero faltan sus análisis' : 'No se guardó el registro'}>{error.message}</Aviso>}
          </div>
          <div className="registro-acciones">
            <button type="submit" className="boton boton-grande" disabled={enviando}>
              {enviando ? 'Guardando…' : esLote ? 'Guardar lote' : 'Guardar animal'}
            </button>
            <button type="button" className="boton-texto" onClick={salir}>Cancelar</button>
          </div>
        </form>
        <aside className="registro-previa">
          <h2>Vista previa</h2>
          <div><Animal animal={previa} /></div>
        </aside>
      </div>
    </main>
  )
}
