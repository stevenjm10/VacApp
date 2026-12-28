import { useEffect, useRef, useState } from 'react'
import Borrador from './Borrador.jsx'
import Recordatorio from './Recordatorio.jsx'
import { useAnimales } from './animales.js'
import { hoy, pedir, subir } from './api.js'
import { useGrabadora } from './grabadora.js'
import { contar, fechaCorta } from './historial.js'
import { Enlace, ir, useRuta, volver } from './rutas.jsx'
import Campo from './componentes/atomos/Campo.jsx'
import Icono from './componentes/atomos/Icono.jsx'
import Animal from './componentes/moleculas/Animal.jsx'
import Aviso from './componentes/moleculas/Aviso.jsx'
import Cabecera from './componentes/moleculas/Cabecera.jsx'
import Panel from './componentes/moleculas/Panel.jsx'
import './Dictado.css'

const TITULOS = {
  listo: 'Dictar una novedad', pidiendo: 'Grabar dictado', sinmicro: 'Grabar dictado', grabando: 'Grabando', pausado: 'En pausa',
  enviando: 'Guardar dictado', fallo: 'Guardar dictado', texto: 'Revisar texto', interpretando: 'Revisar dictado', revisar: 'Revisar dictado', resultado: 'Dictado revisado',
}
const PASTILLAS = { grabando: 'Grabando', pausado: 'En pausa', enviando: 'Convirtiendo tu voz en texto…', interpretando: 'Leyendo tu dictado…' }
const CONSEJOS = {
  grabando: 'Di el nombre o el arete y cuenta qué pasó con cada animal.',
  pausado: 'El micrófono está en pausa. Puedes continuar o guardar lo grabado.',
  enviando: 'Mantén la pantalla abierta hasta que termine.',
  interpretando: 'Buscamos a tus animales y lo que hay que recordar.',
}
const ONDA = [20, 35, 55, 75, 45, 90, 65, 30, 50, 85, 100, 70, 40, 60, 80, 45, 25, 55, 70, 35, 20] // alto de cada barra, en %

const reloj = (segundos) => [Math.floor(segundos / 60), segundos % 60].map((parte) => String(parte).padStart(2, '0')).join(':')
const minuscula = (texto) => texto.charAt(0).toLowerCase() + texto.slice(1)
const nombreDe = (animal) => animal.nombre ?? animal.lote ?? animal.arete ?? 'tu animal'

// Grabar o escribir lo que pasó, revisarlo y guardar cada novedad por separado (VAC-15 a VAC-17)
export default function Dictado() {
  const { parametros } = useRuta()
  const animales = useAnimales()
  const { estado, segundos, grabar, pausar, continuar, detener, descartar } = useGrabadora()
  const [fase, setFase] = useState('listo')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState('')
  const [audio, setAudio] = useState(null) // se conserva por si hay que enviarlo otra vez
  const [referencia_audio, setReferenciaAudio] = useState(null)
  const [interpretado, setInterpretado] = useState(null) // el texto que ya se leyó y a qué hora
  const [propuestas, setPropuestas] = useState([])
  const [finales, setFinales] = useState({}) // por clave: lo que se guardó, o null si se descartó
  const [actual, setActual] = useState(null)
  const [saliendo, setSaliendo] = useState(false)
  const avance = useRef(null)

  const falta = (clave) => !(clave in finales)
  const terminado = fase === 'revisar' && !propuestas.some(({ clave }) => falta(clave))
  const etapa = estado ?? (terminado ? 'resultado' : fase)
  const guardados = Object.values(finales).filter(Boolean)
  const enCurso = ['grabando', 'pausado', 'enviando', 'fallo', 'interpretando', 'revisar'].includes(etapa) || (etapa === 'texto' && texto.trim() !== '')

  function empezar() {
    setError('')
    grabar(enviar, (fallo) => {
      setError(fallo.name === 'NotAllowedError' ? 'bloqueado' : 'ausente')
      setFase('sinmicro')
    })
  }

  // El micrófono de Inicio, del menú y de la ficha empieza a grabar de una vez; al recargar ya no
  const pedido = parametros.has('grabar')
  useEffect(() => {
    if (!pedido) return
    ir('/dictar', { reemplazar: true })
    if (enCurso) setSaliendo(true)
    else empezar()
  }, [pedido])

  useEffect(() => {
    avance.current?.focus() // al pasar de una novedad a otra se empieza desde arriba
  }, [actual])

  // Lo anterior se reemplaza al terminar de grabar: si se arrepiente antes, no pierde nada
  async function enviar(grabado) {
    setAudio(grabado)
    setTexto('')
    setReferenciaAudio(null) // cada grabación estrena audio: no reutilizar el id anterior
    setInterpretado(null)
    setPropuestas([])
    setFinales({})
    setError('')
    setFase('enviando')
    try {
      const datos = await pedir('/api/dictados/transcribir', grabado, grabado.type)
      setTexto(datos.texto)
    } catch (fallo) {
      setError(fallo.message)
      setFase('fallo')
      return
    }
    try {
      setReferenciaAudio(await subir(grabado, 'dictado.webm')) // para vincular el dictado con la bitácora o la aplicación
    } catch {
      setError('El texto está listo, pero el audio no se guardó. Puedes seguir o grabar otra vez.')
    }
    setFase('texto')
  }

  async function interpretar(evento) {
    evento.preventDefault()
    if (texto === interpretado?.texto) return setFase('revisar') // no se lee dos veces lo mismo
    setError('')
    setFase('interpretando')
    try {
      const { novedades, recordatorios = [] } = await pedir('/api/dictados/interpretar', JSON.stringify({ texto, hoy: hoy() }))
      const nuevas = [...novedades, ...recordatorios.map((r) => ({ ...r, esRecordatorio: true }))]
        .map((propuesta) => ({ ...propuesta, clave: crypto.randomUUID(), referencia_audio, texto }))
      if (nuevas.length) {
        setPropuestas(nuevas)
        setActual(nuevas[0].clave)
        setInterpretado({ texto, hora: new Date().toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' }) })
        setFase('revisar')
        return
      }
      setError('No se encontró nada que anotar en el texto.')
    } catch (fallo) {
      setError(fallo.message)
    }
    setFase('texto')
  }

  // Pasa a la siguiente sin resolver y, al llegar al final, a las que se dejaron para después
  function pasar(clave, resueltas = finales) {
    const lugar = propuestas.findIndex((propuesta) => propuesta.clave === clave)
    const orden = [...propuestas.slice(lugar + 1), ...propuestas.slice(0, lugar)]
    setActual(orden.find((propuesta) => !(propuesta.clave in resueltas))?.clave)
  }

  function terminar(clave, final) {
    const resueltas = { ...finales, [clave]: final }
    setFinales(resueltas)
    pasar(clave, resueltas)
  }

  function regresar() {
    if (etapa === 'revisar' && !Object.keys(finales).length) setFase('texto') // aún se puede corregir el texto
    else if (enCurso) setSaliendo(true)
    else volver('/')
  }

  const ejemplo = (
    <aside className="dictado-arena">
      <h2>Puedes decir algo así</h2>
      <p className="dictado-cita">«Vacuné a Mora y el viernes reviso a Luna».</p>
      <p>Menciona el nombre o el arete de cada animal.</p>
    </aside>
  )

  function contenido() {
    if (etapa === 'listo') {
      return (
        <>
          <section className="dictado-principal dictado-captura">
            <h2>¿Qué pasó en la finca?</h2>
            <img src="/dictar.svg" alt="" width="176" height="184" onClick={empezar} />
            <p>Puedes nombrar a varios animales en un solo dictado.</p>
            <button type="button" className="boton boton-grande" onClick={empezar}><Icono nombre="microfono" /> Grabar dictado</button>
            <button type="button" className="boton-texto" onClick={() => setFase('texto')}>Prefiero escribirlo</button>
          </section>
          {ejemplo}
        </>
      )
    }
    if (etapa === 'pidiendo') {
      return (
        <Momento
          className="dictado-permiso" icono="microfono" titulo="Activa tu micrófono"
          texto="Para contar lo que pasó con tus animales, permite que VacApp use el micrófono."
        >
          <button type="button" className="boton-texto" onClick={descartar}>Ahora no</button>
        </Momento>
      )
    }
    if (etapa === 'sinmicro') {
      const bloqueado = error === 'bloqueado'
      return (
        <Momento
          role="alert" tono="aviso" icono="aviso" titulo={bloqueado ? 'Micrófono bloqueado' : 'No pudimos usar el micrófono'}
          texto={bloqueado
            ? 'Abre los permisos de este sitio en tu navegador. En Micrófono, elige Permitir y vuelve aquí.'
            : 'Revisa que tu equipo tenga micrófono y que otra aplicación no lo esté usando.'}
        >
          <button type="button" className="boton boton-grande" onClick={empezar}><Icono nombre="reintentar" /> Intentar de nuevo</button>
          <Enlace a="/" className="boton boton-grande boton-borde">Volver a Inicio</Enlace>
          <button type="button" className="boton-texto" onClick={() => { setError(''); setFase('texto') }}>Prefiero escribirlo</button>
        </Momento>
      )
    }
    if (etapa === 'fallo') {
      return (
        <Momento
          role="alert" tono="error" icono="aviso" titulo="No se guardó el audio"
          texto={`${error} Tu grabación (${reloj(segundos)}) sigue aquí: vuelve a intentar sin cerrar esta pantalla.`}
        >
          <button type="button" className="boton boton-grande" onClick={() => enviar(audio)}><Icono nombre="reintentar" /> Volver a intentar</button>
          <button type="button" className="boton-texto boton-peligro" onClick={() => setFase('listo')}><Icono nombre="eliminar" tamano={20} /> Descartar audio</button>
        </Momento>
      )
    }
    if (etapa === 'texto') {
      return (
        <>
          <form className="dictado-principal dictado-texto" onSubmit={interpretar}>
            {error && <Aviso>{error}</Aviso>}
            <Campo
              etiqueta="Texto del dictado" como="textarea" rows="5" maxLength={4000} value={texto} onChange={(evento) => setTexto(evento.target.value)}
              ayuda={audio ? 'Esto entendimos. Corrígelo si algo no está bien.' : 'Escribe qué pasó con cada animal.'}
            />
            <div className="dictado-panel">
              <button type="submit" className="boton boton-grande" disabled={!texto.trim()}>Continuar</button>
              <button type="button" className="boton boton-grande boton-borde" onClick={empezar}>
                <Icono nombre="microfono" /> {audio ? 'Grabar otra vez' : 'Grabar dictado'}
              </button>
            </div>
          </form>
          {ejemplo}
        </>
      )
    }
    if (etapa === 'revisar') return revision()
    if (etapa === 'resultado') return resultado()
    const grabando = etapa === 'grabando' || etapa === 'pausado'
    return (
      <>
        <section className="dictado-principal dictado-captura" data-quieto={etapa !== 'grabando' || undefined}>
          <p className="dictado-pastilla" role="status" data-etapa={etapa}>{PASTILLAS[etapa]}</p>
          <img src="/dictar.svg" alt="" width="176" height="184" />
          {audio === null && !grabando ? null : <p className="dictado-tiempo" role="timer">{reloj(segundos)}</p>}
          <div className="dictado-onda" aria-hidden="true">{ONDA.map((alto, barra) => <span key={barra} style={{ height: `${alto}%` }} />)}</div>
          <p>{CONSEJOS[etapa]}</p>
          {grabando && (
            <div className="dictado-panel">
              <button type="button" className="boton boton-grande boton-borde" onClick={etapa === 'grabando' ? pausar : continuar}>
                <Icono nombre={etapa === 'grabando' ? 'pausar' : 'reproducir'} /> {etapa === 'grabando' ? 'Pausar' : 'Continuar'}
              </button>
              <button type="button" className="boton boton-grande" onClick={detener}><Icono nombre="detener" /> Detener y guardar</button>
            </div>
          )}
        </section>
        {ejemplo}
      </>
    )
  }

  function revision() {
    const lugar = propuestas.findIndex(({ clave }) => clave === actual)
    const ultimo = guardados.at(-1)
    const barras = (
      <div className="dictado-barras" aria-hidden="true">
        {propuestas.map(({ clave }) => <span key={clave} data-lista={!falta(clave) || clave === actual || undefined} />)}
      </div>
    )
    const momento = `${fechaCorta(hoy())} · ${interpretado.hora}`
    return (
      <>
        <section className="dictado-principal">
          <div className="dictado-avance">
            <p ref={avance} tabIndex={-1}><strong>Novedad {lugar + 1} de {propuestas.length}</strong> <span>{momento}</span></p>
            {barras}
          </div>
          {ultimo && (
            <p className="dictado-guardado" role="status">
              <Icono nombre="confirmar" tamano={20} /> {ultimo.esRecordatorio ? 'Recordatorio creado' : `Guardado: ${minuscula(ultimo.etiqueta)}`} para {nombreDe(ultimo.animal)}
            </p>
          )}
          {propuestas.filter(({ clave }) => falta(clave)).map((propuesta) => {
            const Paso = propuesta.esRecordatorio ? Recordatorio : Borrador
            return (
              <div key={propuesta.clave} hidden={propuesta.clave !== actual}>
                <Paso
                  propuesta={propuesta} animales={animales}
                  alTerminar={(final) => terminar(propuesta.clave, final && { ...final, esRecordatorio: propuesta.esRecordatorio })}
                  alPosponer={propuestas.filter(({ clave }) => falta(clave)).length > 1 ? () => pasar(propuesta.clave) : undefined}
                />
              </div>
            )
          })}
        </section>
        <aside className="dictado-lado">
          <section>
            <h2>Tu dictado <span>{Object.keys(finales).length} de {propuestas.length}</span></h2>
            {barras}
            <ul>
              {propuestas.map(({ clave, mencion, esRecordatorio, producto, descripcion, nota }) => (
                <li key={clave} aria-current={clave === actual ? 'step' : undefined}>
                  <strong>{esRecordatorio ? descripcion : producto || nota}</strong>
                  {mencion || 'Animal sin nombrar'} · {falta(clave) ? 'Por confirmar' : finales[clave] ? 'Guardada' : 'Descartada'}
                </li>
              ))}
            </ul>
          </section>
          <section className="dictado-arena">
            <h2>Lo que dijiste</h2>
            <p className="dictado-cita">«{interpretado.texto}»</p>
            <p>{momento}</p>
          </section>
        </aside>
      </>
    )
  }

  function resultado() {
    const recordatorios = guardados.filter((final) => final.esRecordatorio).length
    const novedades = guardados.length - recordatorios
    const hecho = [novedades && contar(novedades, 'novedad', 'novedades'), recordatorios && contar(recordatorios, 'recordatorio', 'recordatorios')].filter(Boolean).join(' y ')
    return (
      <Momento
        role="status" tono={hecho ? 'hecho' : 'aviso'} icono={hecho ? 'confirmar' : 'aviso'} titulo={hecho ? 'Todo quedó guardado' : 'No se guardó nada'}
        texto={hecho ? `Guardaste ${hecho}.` : 'Descartaste todo lo que había en el dictado.'}
        lista={guardados.map((final) => (
          <Enlace key={final.clave} a={`/animales/${final.animal.id}`} className="tarjeta-enlace">
            <Animal animal={final.animal}><strong className="dictado-detalle">{final.etiqueta} · {fechaCorta(final.dia)}</strong></Animal>
            <Icono nombre="avanzar" />
          </Enlace>
        ))}
      >
        <Enlace a="/" className="boton boton-grande">Volver a Inicio</Enlace>
        {recordatorios > 0 && <Enlace a="/recordatorios" className="boton-texto">Ver recordatorios</Enlace>}
      </Momento>
    )
  }

  return (
    <main className="dictado" data-ocupado={['grabando', 'pausado', 'enviando'].includes(etapa) || undefined}>
      <Cabecera titulo={TITULOS[etapa]} alVolver={etapa === 'resultado' ? undefined : regresar} />
      <div className="dictado-columnas">{contenido()}</div>
      {saliendo && (
        <Panel etiqueta="Salir del dictado" alCerrar={() => setSaliendo(false)}>
          <h2>¿Salir del dictado?</h2>
          <p>{estado ? 'Si sales ahora, la grabación se pierde.' : 'Lo que no has confirmado no se guardará.'}</p>
          <button type="button" className="boton boton-grande" onClick={() => setSaliendo(false)}>{estado === 'grabando' ? 'Seguir grabando' : 'Seguir en el dictado'}</button>
          {estado && (
            <button type="button" className="boton boton-grande boton-borde" onClick={() => { setSaliendo(false); detener() }}>
              <Icono nombre="detener" /> Detener y guardar
            </button>
          )}
          <button type="button" className="boton-texto boton-peligro" onClick={() => volver('/')}>{estado ? 'Descartar grabación' : 'Salir sin guardar'}</button>
        </Panel>
      )}
    </main>
  )
}

// Un solo mensaje con lo que se puede hacer: permiso, fallo o resultado
function Momento({ icono, tono, titulo, texto, lista, children, className = '', ...resto }) {
  return (
    <section className={`dictado-momento ${className}`}>
      <div {...resto}>
        <span className="dictado-circulo" data-tono={tono}><Icono nombre={icono} tamano={48} /></span>
        <h2>{titulo}</h2>
        <p>{texto}</p>
      </div>
      {lista?.length > 0 && <div className="dictado-lista">{lista}</div>}
      <div className="dictado-acciones">{children}</div>
    </section>
  )
}
