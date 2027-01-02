import { useCallback, useEffect, useState } from 'react'
import { hoy, pedir } from '../api.js'
import { animalesGuardados } from '../offline.js'
import { cuantos, especieDe, mayuscula } from '../especies.js'
import { armarHistorial, CATEGORIAS, cuandoVence, diaYMes, edad, ultimos } from '../historial.js'
import { Enlace, useRuta, volver } from '../rutas.jsx'
import Arete from '../componentes/atomos/Arete.jsx'
import Especie from '../componentes/atomos/Especie.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Cambios from '../componentes/moleculas/Cambios.jsx'
import Cargando from '../componentes/moleculas/Cargando.jsx'
import EntradaHistorial from '../componentes/moleculas/EntradaHistorial.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import Qr from '../componentes/moleculas/Qr.jsx'
import Corregir from '../componentes/organismos/Corregir.jsx'
import './Ficha.css'

const leer = (ruta) => pedir(ruta, undefined, undefined, 'GET')

// La ficha viene de VAC-60 y las novedades de la bitácora. El rango abierto trae todo desde el nacimiento
async function pedirFicha(id) {
  const [ficha, novedades, analisis] = await Promise.all([
    leer(`/api/tratamientos/ficha/${encodeURIComponent(id)}`),
    leer(`/api/bitacoras?desde=1900-01-01&hasta=2999-12-31&animal_id=${encodeURIComponent(id)}`),
    leer(`/api/analisis?animal_id=${encodeURIComponent(id)}`),
  ])
  return { ...ficha, novedades, analisis }
}

// Sin conexión y sin haberla abierto antes, quedan los datos del animal: alcanza para reconocerlo y anotar
async function leerFicha(id) {
  try {
    return await pedirFicha(id)
  } catch (fallo) {
    const animal = fallo.sinConexion && (await animalesGuardados())?.find((otro) => otro.id === id)
    if (!animal) throw fallo
    return { animal, tratamientos: [], novedades: [], analisis: [], sinHistorial: true }
  }
}

export default function Ficha({ id }) {
  const recien = useRuta().parametros.has('nuevo') // se acaba de registrar
  const [datos, setDatos] = useState(null)
  const [control, setControl] = useState(undefined) // undefined: cargando o sin control; null: no se pudo leer
  const [error, setError] = useState(null)
  const [corrigiendo, setCorrigiendo] = useState(null) // { ruta, registro, titulo }

  const cargar = useCallback(() => {
    let vigente = true // si se cambia de animal, la respuesta anterior no debe mostrarse
    const siVigente = (accion) => (valor) => vigente && accion(valor)
    setDatos(null)
    setError(null)
    setControl(undefined)
    setCorrigiendo(null)
    leerFicha(id).then(siVigente(setDatos)).catch(siVigente(setError))
    leer('/api/recordatorios')
      .then((lista) => lista.find((r) => r.animal_id === id && !r.completado))
      .then(siVigente(setControl))
      .catch(siVigente(() => setControl(null)))
    return () => {
      vigente = false
    }
  }, [id])
  useEffect(cargar, [cargar])

  if (error) {
    const noExiste = [404, 422].includes(error.estado)
    return (
      <main className="pagina">
        <Volver />
        <Estado
          role="alert" titulo={noExiste ? 'No encontramos este animal' : 'No pudimos cargar la ficha'}
          dibujo={<span className="estado-circulo"><Icono nombre={error.sinConexion ? 'sinconexion' : 'aviso'} tamano={40} /></span>}
          accion={noExiste
            ? <Enlace a="/animales" className="boton">Ver mis animales</Enlace>
            : <button type="button" className="boton" onClick={cargar}>Intentar otra vez</button>}
        >
          {noExiste ? 'Puede que no exista o que no sea de tu finca.' : error.message}
        </Estado>
      </main>
    )
  }
  if (!datos) return <main className="pagina"><Volver /><Cargando texto="Cargando la ficha…" /></main>

  const { animal } = datos
  const nombre = animal.nombre ?? animal.lote ?? 'Sin nombre'
  const especie = mayuscula(especieDe(animal.especie).uno)
  const historial = armarHistorial(datos)
  const resumen = <Resumen datos={datos} historial={historial} />
  const sinRegistros = historial.every((entrada) => entrada.categoria === 'nacimiento') // aún no hay qué resumir: primero se dicta
  async function releer() {
    const nuevos = await leerFicha(id)
    setDatos(nuevos)
    return { animales: [nuevos.animal], bitacoras: nuevos.novedades, tratamientos: nuevos.tratamientos }[corrigiendo.ruta].find((r) => r.id === corrigiendo.registro.id)
  }
  return (
    <main className="ficha">
      <header className="ficha-identidad">
        <Volver />
        {animal.arete ? <Arete numero={animal.arete} /> : <Especie id={animal.especie} tamano={48} />}
        <div>
          <h1>{nombre}</h1>
          <p>{animal.lote ? cuantos(animal.cantidad, animal.especie) : [especie, animal.raza].filter(Boolean).join(' · ')}</p>
        </div>
        <button
          type="button" className="boton-texto ficha-editar"
          onClick={() => setCorrigiendo({ ruta: 'animales', registro: animal, titulo: `Editar ${nombre}` })}
        >
          <Icono nombre="editar" tamano={20} /> Editar
        </button>
      </header>
      <aside className="ficha-datos">
        {datos.sinHistorial && <p className="ficha-nota" role="status">Sin conexión: su historial no está en este teléfono. Puedes dictar o anotar y quedará por subir.</p>}
        {recien && <p className="ficha-nueva" role="status"><Icono nombre="confirmar" /> {nombre} ya tiene su ficha</p>}
        {!sinRegistros && !datos.sinHistorial && resumen}
        <Enlace a={`/animales/${id}/dictar?grabar`} className="boton ficha-dictar">
          <Icono nombre="microfono" /> {animal.lote ? 'Dictar para el lote' : 'Dictar novedad'}
        </Enlace>
        <Enlace a={`/animales/${id}/analizar`} className="boton boton-borde ficha-analizar"><Icono nombre="analizar" /> Analizar</Enlace>
        {sinRegistros && !datos.sinHistorial && resumen}
        {control && (
          <Enlace a="/recordatorios" className="tarjeta-enlace ficha-control">
            <span className="tarjeta-icono"><Icono nombre="calendario" /></span>
            <span>
              <strong>{control.descripcion}</strong>
              <span>{diaYMes(control.vence)} · {cuandoVence(control.vence, hoy())}</span>
            </span>
            <Icono nombre="avanzar" tamano={22} />
          </Enlace>
        )}
        {control === null && <p className="ficha-nota">No pudimos cargar el próximo control.</p>}
        <CodigoQr animal={animal} />
        <Cambios key={id} animalId={id} version={datos} />
      </aside>
      {!datos.sinHistorial && <Historial key={id} entradas={historial} esLote={Boolean(animal.lote)} sinNacimiento={!animal.nacimiento} alCorregir={(entrada) => setCorrigiendo({ ...entrada, titulo: 'Corregir registro' })} />}
      {corrigiendo && (
        <Corregir key={corrigiendo.registro.id} {...corrigiendo} alCerrar={() => setCorrigiendo(null)} alGuardar={() => leerFicha(id).then(setDatos, setError)} alReleer={releer} />
      )}
    </main>
  )
}

function Volver() {
  return (
    <button type="button" className="volver" onClick={() => volver('/animales')}>
      <Icono nombre="volver" /> <span>Volver</span>
    </button>
  )
}

function Resumen({ datos: { animal, ...datos }, historial }) {
  const { peso, alimentacion } = ultimos({ animal, ...datos })
  const total = (categoria) => historial.filter((entrada) => entrada.categoria === categoria).length
  const ultimo = historial.find((entrada) => entrada.categoria !== 'nacimiento')
  const filas = [['Peso', peso], ['Alimentación', alimentacion], ['Último registro', ultimo && diaYMes(ultimo.dia)]]
  return (
    <section className="ficha-resumen" aria-label="Resumen">
      <p className="ficha-edad">
        {[animal.sexo && mayuscula(animal.sexo), animal.nacimiento ? edad(animal.nacimiento, hoy()) : 'Edad sin registrar'].filter(Boolean).join(' · ')}
      </p>
      <dl className="ficha-conteo">
        {['vacuna', 'vitamina', 'tratamiento'].map((categoria) => (
          <div key={categoria}><dt>{CATEGORIAS[categoria][1]}</dt><dd>{total(categoria)}</dd></div>
        ))}
      </dl>
      <dl className="ficha-filas">
        {filas.map(([titulo, valor]) => (
          <div key={titulo}><dt>{titulo}</dt><dd className={valor ? '' : 'ficha-vacio'}>{valor || 'Sin registrar'}</dd></div>
        ))}
      </dl>
    </section>
  )
}

function CodigoQr({ animal }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <section className="ficha-qr">
      <button type="button" className="tarjeta-enlace" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        <span className="tarjeta-icono"><Icono nombre="codigoqr" /></span>
        <span><strong>Ver QR</strong><span>Descargar o imprimir</span></span>
        <Icono nombre="avanzar" tamano={22} />
      </button>
      {abierto && <Qr animal={animal} />}
    </section>
  )
}

function Historial({ entradas, esLote, sinNacimiento, alCorregir }) {
  const [categoria, setCategoria] = useState('')
  const visibles = entradas.filter((entrada) => !categoria || entrada.categoria === categoria)
  const presentes = Object.keys(CATEGORIAS).filter((clave) => entradas.some((entrada) => entrada.categoria === clave))
  return (
    <section className="ficha-historial">
      <div className="ficha-historial-titulo">
        <h2>{esLote ? 'Historial del lote' : 'Historial'} · {visibles.length}</h2>
        {presentes.length > 1 && (
          <select aria-label="Filtrar historial" value={categoria} onChange={(evento) => setCategoria(evento.target.value)}>
            <option value="">Todo</option>
            {presentes.map((clave) => <option key={clave} value={clave}>{CATEGORIAS[clave][1]}</option>)}
          </select>
        )}
      </div>
      {!entradas.length && <Estado titulo="Aún no hay registros">Lo que dictes o anotes aparecerá aquí por fecha.</Estado>}
      <ol>{visibles.map((entrada) => <EntradaHistorial key={entrada.id} entrada={entrada} alCorregir={alCorregir} />)}</ol>
      {entradas.length > 0 && sinNacimiento && <p className="ficha-nota">Fecha de nacimiento sin registrar.</p>}
    </section>
  )
}
