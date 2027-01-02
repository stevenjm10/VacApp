import { useEffect, useRef, useState } from 'react'
import { useAnimales } from '../animales.js'
import { hoy, pedir, subir } from '../api.js'
import { conEspera, esRecordatorio, falta, guardar, MAXIMO_FOTOS, preparar, tituloDe } from '../dictado.js'
import { useGrabadora } from '../grabadora.js'
import { fotoDeDatos, pendientes } from '../offline.js'
import { dejarGrabacion, descartarPendiente } from '../sincronizar.js'
import { fechaCorta } from '../historial.js'
import { Enlace, ir, useRuta, volver } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Animal from '../componentes/moleculas/Animal.jsx'
import Aviso from '../componentes/moleculas/Aviso.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Estado from '../componentes/moleculas/Estado.jsx'
import Panel from '../componentes/moleculas/Panel.jsx'
import Propuesta from '../componentes/organismos/Propuesta.jsx'
import SinConexion from './SinConexion.jsx'
import './Dictar.css'

const TITULOS = {
  listo: 'Dictar una novedad', pidiendo: 'Grabar dictado', sinmicro: 'Grabar dictado', grabando: 'Grabando', pausado: 'En pausa',
  convirtiendo: 'Guardar dictado', fallo: 'Guardar dictado', texto: 'Revisar texto', interpretando: 'Revisar dictado', revisar: 'Revisar dictado',
  guardando: 'Revisar dictado', hecho: 'Dictado guardado', enespera: 'Dictado en el teléfono',
}
const PASTILLAS = { grabando: 'Grabando', pausado: 'En pausa', convirtiendo: 'Convirtiendo tu voz en texto…', interpretando: 'Leyendo tu dictado…' }
const ONDA = [20, 35, 55, 75, 45, 90, 65, 30, 50, 85, 100, 70, 40, 60, 80, 45, 25, 55, 70, 35, 20] // alto de cada barra, en %
const reloj = (segundos) => [Math.floor(segundos / 60), segundos % 60].map((parte) => String(parte).padStart(2, '0')).join(':')

// Grabar o escribir, revisar y guardar todo. Con «animalId» se dicta para ese animal, sin nombrarlo
export default function Dictar({ animalId }) {
  const regreso = animalId ? `/animales/${animalId}` : '/'
  const { ruta, parametros } = useRuta()
  const animales = useAnimales()
  const { estado, segundos, grabar, pausar, continuar, detener, descartar } = useGrabadora()
  const audio = useRef(null) // se conserva por si hay que enviarlo otra vez
  const enEspera = useRef(null) // la grabación hecha sin conexión que se está revisando
  const [animal, setAnimal] = useState(null)
  const [noExiste, setNoExiste] = useState(false)
  const [fase, setFase] = useState('listo')
  const [texto, setTexto] = useState('')
  const [leido, setLeido] = useState(null) // el texto del que salieron las propuestas
  const [referencia, setReferencia] = useState(null)
  const [propuestas, setPropuestas] = useState([])
  const [motivo, setMotivo] = useState('Foto pendiente')
  const [error, setError] = useState('')
  const [sinRed, setSinRed] = useState(false)
  const [porAnotar, setPorAnotar] = useState(null) // el texto que pasa a una nota sin conexión
  const [saliendo, setSaliendo] = useState(false)
  const [espera, setEspera] = useState(0) // segundos para el reintento automático
  const enPantalla = useRef(true) // al salir ya no se reintenta
  useEffect(() => {
    enPantalla.current = true
    return () => {
      enPantalla.current = false
    }
  }, [])
  const insistir = (pedido) => conEspera(pedido, setEspera, () => enPantalla.current)

  useEffect(() => {
    if (!animalId) return
    pedir(`/api/tratamientos/ficha/${encodeURIComponent(animalId)}`, undefined, undefined, 'GET')
      .then((ficha) => setAnimal(ficha.animal))
      .catch((fallo) => {
        if (![404, 422].includes(fallo.estado)) return // sin sus datos igual se puede dictar
        descartar()
        setNoExiste(true)
      })
  }, [animalId, descartar])

  const etapa = estado ?? fase
  const porGuardar = propuestas.filter((p) => p.estado === 'pendiente')
  const guardadas = propuestas.filter((p) => p.estado === 'guardado')
  const sinTerminar = ['grabando', 'pausado', 'convirtiendo', 'interpretando', 'fallo', 'guardando'].includes(etapa)
    || porGuardar.length > 0 || (etapa === 'texto' && texto.trim() !== '')

  useEffect(() => {
    if (!sinTerminar) return
    const avisar = (evento) => evento.preventDefault()
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [sinTerminar])

  function empezar() {
    setError('')
    enEspera.current = null
    void grabar(procesar, (fallo) => { // avisa de sus propios errores
      setError(fallo.name === 'NotAllowedError' ? 'bloqueado' : 'ausente')
      setFase('sinmicro')
    })
  }

  // El micrófono de Inicio, del menú y de la ficha empieza a grabar de una vez; al recargar ya no
  const pedido = parametros.has('grabar')
  useEffect(() => {
    if (!pedido) return
    ir(ruta, { reemplazar: true })
    if (sinTerminar) setSaliendo(true)
    else empezar()
  }, [pedido])

  // «Revisar y guardar» en Por subir trae aquí la grabación hecha sin conexión
  const guardada = parametros.get('guardada')
  useEffect(() => {
    if (!guardada) return
    ir(ruta, { reemplazar: true })
    void pendientes().then((lista) => {
      const entrada = lista.find(({ clave, audio: datos }) => clave === guardada && datos)
      if (!entrada) return
      enEspera.current = entrada
      void procesar(fotoDeDatos(entrada.audio, 'dictado.webm'))
    })
  }, [guardada])

  async function interpretar(dicho, referencia_audio) {
    setError('')
    setFase('interpretando')
    try {
      const datos = await insistir(() => pedir('/api/dictados/interpretar', JSON.stringify({ texto: dicho, hoy: enEspera.current?.fecha ?? hoy(), animal_id: animalId ?? null })))
      const lista = [...datos.novedades, ...(datos.recordatorios ?? [])].map((p) => preparar(p, { referencia_audio, texto: dicho }))
      setPropuestas(lista)
      setLeido(dicho)
      if (!lista.length) setError('No encontramos nada que anotar. Corrige el texto o graba otra vez.')
      setFase(lista.length ? 'revisar' : 'texto')
    } catch (fallo) {
      setSinRed(Boolean(fallo.sinConexion))
      setError(fallo.message)
      setFase('texto')
    }
  }

  // Lo anterior se reemplaza al terminar de grabar: si se arrepiente antes, no pierde nada
  async function procesar(grabado) {
    audio.current = grabado
    setPropuestas([])
    setLeido(null)
    setReferencia(null) // cada grabación estrena audio
    setError('')
    setFase('convirtiendo')
    let dicho
    try {
      dicho = (await insistir(() => pedir('/api/dictados/transcribir', grabado, grabado.type))).texto
    } catch (fallo) {
      // Sin conexión no se pierde: espera en el teléfono. Si no cabe, sigue aquí para reintentar
      const quedo = fallo.sinConexion && (enEspera.current || await dejarGrabacion(grabado, animalId).then(() => true, () => false))
      setError(fallo.message)
      setFase(quedo ? 'enespera' : 'fallo')
      return
    }
    setTexto(dicho)
    if (!dicho.trim()) {
      setError('No se escuchó nada. Graba otra vez más cerca del micrófono.')
      setFase('texto')
      return
    }
    const id = await subir(grabado, 'dictado.webm').catch(() => null)
    setReferencia(id)
    await interpretar(dicho, id)
    if (!id) setError((previo) => previo || 'El texto está listo, pero el audio no se guardó. Puedes seguir.')
  }

  function revisarTexto(evento) {
    evento.preventDefault()
    setError('')
    if (texto === leido && propuestas.length) setFase('revisar') // no se lee dos veces lo mismo
    else void interpretar(texto, referencia) // avisa de sus propios errores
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
        if (enEspera.current) await descartarPendiente(enEspera.current.clave) // revisarla otra vez lo duplicaría
        enEspera.current = null
      } catch (fallo) {
        fallos += 1
        cambiar(p.clave)({ error: fallo.message })
      }
    }
    window.dispatchEvent(new Event('recordatorio-guardado')) // el menú cuenta otra vez
    if (fallos) {
      setError(`${fallos === 1 ? 'Un registro no se guardó' : `${fallos} registros no se guardaron`}. Lo demás ya está guardado.`)
      setFase('revisar')
    } else if (animalId) volver(regreso) // la ficha se vuelve a leer y muestra lo nuevo
    else setFase('hecho')
  }

  function anotar(nota) { // entender un dictado necesita al servidor; una nota, no
    setPorAnotar(nota)
    setTexto('')
    setFase('listo')
  }
  if (porAnotar !== null) {
    return <SinConexion animales={animales} usuarioId={JSON.parse(localStorage.getItem('sesion'))?.usuario_id} animalInicial={animalId} notaInicial={porAnotar} />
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

  const ejemplo = (
    <aside className="dictado-arena">
      <h2>Puedes decir algo así</h2>
      <p className="dictado-cita">{animalId ? '«Pesa 450 kilos y la vacuné contra la aftosa, 2 mililitros».' : '«Vacuné a Mora y el viernes reviso a Luna».'}</p>
      <p>{animalId ? 'No hace falta decir su nombre ni su arete.' : 'Menciona el nombre o el arete de cada animal.'}</p>
    </aside>
  )

  function contenido() {
    if (etapa === 'listo') {
      return (
        <>
          <section className="dictado-principal dictado-captura">
            <h2>{animalId ? '¿Qué pasó con tu animal?' : '¿Qué pasó en la finca?'}</h2>
            <img src="/dictar.svg" alt="" width="176" height="184" onClick={empezar} />
            <p>{animalId ? 'Cuenta su peso, su comida, vacunas o lo que le diste.' : 'Puedes nombrar a varios animales en un solo dictado.'}</p>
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
          <button type="button" className="boton boton-grande" onClick={() => procesar(audio.current)}><Icono nombre="reintentar" /> Volver a intentar</button>
          <button type="button" className="boton-texto boton-peligro" onClick={() => { setError(''); setFase('listo') }}><Icono nombre="eliminar" tamano={20} /> Descartar audio</button>
        </Momento>
      )
    }
    if (etapa === 'texto') {
      return (
        <>
          <form className="dictado-principal dictado-texto" onSubmit={revisarTexto}>
            {error && <Aviso>{error}</Aviso>}
            <Campo
              etiqueta="Texto del dictado" como="textarea" rows="5" maxLength={4000} value={texto} onChange={(evento) => setTexto(evento.target.value)}
              ayuda={audio.current ? 'Esto entendimos. Corrígelo si algo no está bien.' : 'Escribe qué pasó.'}
            />
            <div className="dictado-panel">
              <button type="submit" className="boton boton-grande" disabled={!texto.trim()}>Continuar</button>
              {sinRed && texto.trim() && <button type="button" className="boton boton-grande boton-borde" onClick={() => anotar(texto)}>Guardar como nota en el teléfono</button>}
              <button type="button" className="boton boton-grande boton-borde" onClick={empezar}>
                <Icono nombre="microfono" /> {audio.current ? 'Grabar otra vez' : 'Grabar dictado'}
              </button>
            </div>
          </form>
          {ejemplo}
        </>
      )
    }
    if (etapa === 'revisar' || etapa === 'guardando') return revision()
    if (etapa === 'hecho') return resultado()
    if (etapa === 'enespera') {
      return (
        <Momento
          role="status" tono="hecho" icono="confirmar" titulo="Tu grabación quedó en el teléfono"
          texto="No hay conexión. Cuando vuelva, ábrela en «Por subir» para revisarla y guardarla."
        >
          <Enlace a={regreso} className="boton boton-grande">{animalId ? 'Volver a la ficha' : 'Volver a Inicio'}</Enlace>
          <button type="button" className="boton boton-grande boton-borde" onClick={() => anotar('')}>Escribir una nota</button>
          <Enlace a="/sin-conexion" className="boton-texto">Ver lo que falta subir</Enlace>
        </Momento>
      )
    }
    const grabando = etapa === 'grabando' || etapa === 'pausado'
    return (
      <>
        <section className="dictado-principal dictado-captura" data-quieto={etapa !== 'grabando' || undefined}>
          <p className="dictado-pastilla" role="status" data-etapa={etapa}>{PASTILLAS[etapa]}</p>
          <img src="/dictar.svg" alt="" width="176" height="184" />
          {(grabando || audio.current) && <p className="dictado-tiempo" role="timer">{reloj(segundos)}</p>}
          <div className="dictado-onda" aria-hidden="true">{ONDA.map((alto, barra) => <span key={barra} style={{ height: `${alto}%` }} />)}</div>
          <p>{consejo()}</p>
          {grabando && (
            <div className="dictado-panel">
              <button type="button" className="boton boton-grande boton-borde" onClick={etapa === 'grabando' ? pausar : continuar}>
                <Icono nombre={etapa === 'grabando' ? 'pausar' : 'reproducir'} /> {etapa === 'grabando' ? 'Pausar' : 'Continuar'}
              </button>
              <button type="button" className="boton boton-grande" onClick={detener}><Icono nombre="detener" /> Detener y revisar</button>
            </div>
          )}
        </section>
        {ejemplo}
      </>
    )
  }

  function consejo() {
    if (espera) return `Hay muchos dictados a la vez. Lo tuyo no se pierde: reintentamos solos en ${espera} s.`
    if (etapa === 'pausado') return 'El micrófono está en pausa. Puedes continuar o revisar lo grabado.'
    if (etapa !== 'grabando') return 'Mantén la pantalla abierta hasta que termine.'
    return animalId ? 'Cuenta qué pasó. No hace falta decir su nombre.' : 'Di el nombre o el arete y cuenta qué pasó con cada animal.'
  }

  // Varias novedades pueden ser del mismo animal: comparten el límite de fotos
  const cupoDe = (p) => MAXIMO_FOTOS - propuestas
    .filter((otra) => otra === p || (otra.animal_id && otra.animal_id === p.animal_id && otra.estado !== 'descartado'))
    .reduce((suma, { fotos }) => suma + fotos.length, 0)

  function revision() {
    const guardando = fase === 'guardando'
    return (
      <>
        <section className="dictado-principal dictado-revision">
          {error && <Aviso>{error}</Aviso>}
          {propuestas.map((p) => (
            <Propuesta key={p.clave} propuesta={p} animales={animales} motivo={motivo} bloqueada={guardando} cupo={cupoDe(p)} alCambiar={cambiar(p.clave)} />
          ))}
          {porGuardar.some((p) => !esRecordatorio(p) && !p.fotos.length) && (
            <Campo etiqueta="Si no hay foto, ¿por qué?" value={motivo} onChange={(evento) => setMotivo(evento.target.value)} />
          )}
          <div className="dictado-panel">
            {porGuardar.length > 0 ? (
              <button type="button" className="boton boton-grande" disabled={guardando || porGuardar.some((p) => p.subiendo || falta(p, motivo))} onClick={guardarTodo}>
                <Icono nombre="confirmar" /> {guardando ? 'Guardando…' : 'Guardar todo'}
              </button>
            ) : <button type="button" className="boton boton-grande" onClick={() => volver(regreso)}>Terminar</button>}
          </div>
        </section>
        <aside className="dictado-arena dictado-dicho">
          <h2>Lo que dijiste</h2>
          <p className="dictado-cita">«{leido}»</p>
          {/* Con algo ya guardado, leerlo de nuevo lo duplicaría */}
          {!guardadas.length && !guardando && (
            <button type="button" className="boton-texto" onClick={() => { setError(''); setFase('texto') }}><Icono nombre="editar" tamano={20} /> Corregir el texto</button>
          )}
        </aside>
      </>
    )
  }

  // Las fotos del envase no se analizan: solo las que muestran al animal
  const deAnimales = guardadas.filter((p) => !esRecordatorio(p) && !p.tipo && p.fotos.length)
  const conFotos = [...new Set(deAnimales.map((p) => p.animal_id))]

  function resultado() {
    return (
      <Momento
        role="status" tono="hecho" icono="confirmar" titulo="Todo quedó guardado" texto="Ya está en la ficha de cada animal."
        lista={guardadas.map((p) => (
          <Enlace key={p.clave} a={`/animales/${p.animal_id}`} className="tarjeta-enlace">
            <Animal animal={{ ...p.candidatos.find(({ id }) => id === p.animal_id), ...animales[p.animal_id] }}>
              <strong className="dictado-detalle">{tituloDe(p)} · {fechaCorta(p.vence ?? p.fecha)}</strong>
            </Animal>
            <Icono nombre="avanzar" />
          </Enlace>
        ))}
      >
        {conFotos.map((id) => (
          <Enlace key={id} a={`/animales/${id}/analizar?fotos=${deAnimales.filter((p) => p.animal_id === id).flatMap((p) => p.fotos)}`} className="boton boton-grande boton-borde">
            <Icono nombre="analizar" /> Analizar las fotos{conFotos.length > 1 && ` de ${animales[id]?.nombre ?? animales[id]?.arete ?? 'este animal'}`}
          </Enlace>
        ))}
        <Enlace a="/" className="boton boton-grande">Volver a Inicio</Enlace>
        {guardadas.some(esRecordatorio) && <Enlace a="/recordatorios" className="boton-texto">Ver recordatorios</Enlace>}
      </Momento>
    )
  }

  return (
    <main className="dictado" data-ocupado={sinTerminar || undefined}>
      <Cabecera titulo={TITULOS[etapa]} alVolver={['hecho', 'enespera'].includes(etapa) ? undefined : () => (sinTerminar ? setSaliendo(true) : volver(regreso))} />
      {animal && <div className="dictado-animal"><Animal animal={animal} /></div>}
      <div className="dictado-columnas">{contenido()}</div>
      {saliendo && (
        <Panel etiqueta="Salir del dictado" alCerrar={() => setSaliendo(false)}>
          <h2>¿Salir del dictado?</h2>
          <p>{estado ? 'Si sales ahora, la grabación se pierde.' : 'Lo que no has guardado se perderá.'}</p>
          <button type="button" className="boton boton-grande" onClick={() => setSaliendo(false)}>{estado === 'grabando' ? 'Seguir grabando' : 'Seguir en el dictado'}</button>
          {estado && (
            <button type="button" className="boton boton-grande boton-borde" onClick={() => { setSaliendo(false); detener() }}>
              <Icono nombre="detener" /> Detener y revisar
            </button>
          )}
          <button type="button" className="boton-texto boton-peligro" onClick={() => volver(regreso)}>{estado ? 'Descartar grabación' : 'Salir sin guardar'}</button>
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
