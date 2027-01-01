import { useCallback, useEffect, useState } from 'react'
import Acceso from './Acceso.jsx'
import RegistroAnimal from './RegistroAnimal.jsx'
import Recordatorios from './Recordatorios.jsx'
import Navegacion from './componentes/organismos/Navegacion.jsx'
import AbrirQr from './paginas/AbrirQr.jsx'
import Analizar from './paginas/Analizar.jsx'
import Bitacora from './paginas/Bitacora.jsx'
import Dictar from './paginas/Dictar.jsx'
import Escanear from './paginas/Escanear.jsx'
import Ficha from './paginas/Ficha.jsx'
import Inventario from './paginas/Inventario.jsx'
import Inicio from './paginas/Inicio.jsx'
import SinConexion from './paginas/SinConexion.jsx'
import Recuperar from './paginas/Recuperar.jsx'
import Seguimiento from './paginas/Seguimiento.jsx'
import { hoy } from './api.js'
import { useAnimales } from './animales.js'
import { guardarAnimales } from './offline.js'
import { olvidarAvisos, revisarAvisos } from './push.js'
import { subirSola } from './sincronizar.js'
import { useRecordatorios } from './recordatorios.js'
import { useRuta } from './rutas.jsx'

const FICHA = /^\/animales\/(?!registrar$)([^/]+)$/
const ANALIZAR = /^\/animales\/([^/]+)\/analizar$/
const SEGUIMIENTO = /^\/animales\/([^/]+)\/seguimiento$/
const DICTAR = /^(?:\/animales\/([^/]+))?\/dictar$/
const QR = /^\/qr\/([^/]+)$/
const SIN_BARRA = new RegExp(`${FICHA.source}|${ANALIZAR.source}|${SEGUIMIENTO.source}|${DICTAR.source}|${QR.source}|^/(escanear|animales/registrar)$`)
const REFRESCAN = ['/animales/registrar', '/sin-conexion'] // al entrar o salir de aquí se piden otra vez los animales
const UN_MINUTO = 60_000
const SIN_API = 'No pudimos conectar con VacApp. Revisa tu internet e inténtalo otra vez.'

const textoSeguro = (valor) => {
  const texto = String(valor ?? '')
  return /^[^<>\p{C}]{0,120}$/u.test(texto) ? texto : ''
}
const idSeguro = (valor) => {
  const texto = String(valor ?? '')
  return /^[A-Za-z0-9-]{0,64}$/.test(texto) ? texto : ''
}

export default function App() {
  const { ruta } = useRuta()
  const [estado, setEstado] = useState('Conectando…')
  const [sesion, setSesion] = useState(() => JSON.parse(localStorage.getItem('sesion')))

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setEstado(r.ok ? 'API conectada' : SIN_API))
      .catch(() => setEstado(SIN_API))
  }, [])

  const [vencida, setVencida] = useState(false)

  function entrar(token, nueva) {
    // Solo se guarda en el navegador un token con caracteres permitidos y datos de sesión saneados
    const jwt = typeof token === 'string' && /^[A-Za-z0-9._-]+$/.test(token) ? token : ''
    if (!jwt) return
    const limpia = {
      nombre: textoSeguro(nueva?.nombre),
      finca_nombre: textoSeguro(nueva?.finca_nombre),
      finca_id: idSeguro(nueva?.finca_id),
      usuario_id: idSeguro(nueva?.usuario_id),
    }
    localStorage.setItem('token', jwt)
    localStorage.setItem('sesion', JSON.stringify(limpia))
    revisarAvisos()
    setSesion(limpia)
    setVencida(false)
  }

  const cerrar = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('sesion')
    void guardarAnimales(null) // no dejar los animales de esta persona en el teléfono
    setSesion(null)
  }, [])

  const salir = useCallback(() => {
    olvidarAvisos(localStorage.getItem('token')) // antes de cerrar: el servidor pide el token
    cerrar()
  }, [cerrar])

  // La sesión vence cada día: los avisos siguen, porque lo normal es que entre la misma persona
  const vencer = useCallback(() => {
    cerrar()
    setVencida(true)
  }, [cerrar])

  const conexion = <p role="status" className={estado === SIN_API ? 'sin-conexion' : 'solo-lector'}>{estado}</p>
  if (ruta === '/recuperar') return <>{conexion}<Recuperar /></>
  if (!sesion) { // primero se entra; la dirección pedida se conserva
    return <>{conexion}<Acceso alEntrar={entrar} porQr={QR.test(ruta)} vencida={vencida} /></>
  }
  return (
    <div className={`con-navegacion ${SIN_BARRA.test(ruta) ? 'sin-barra' : ''}`}>
      {conexion}
      <Finca ruta={ruta} sesion={sesion} alSalir={salir} alVencer={vencer} />
    </div>
  )
}

// Las pantallas de quien ya entró
function Finca({ ruta, sesion, alSalir, alVencer }) {
  const animales = useAnimales(REFRESCAN.includes(ruta) && ruta)
  const subir = useCallback(() => void subirSola(sesion.usuario_id), [sesion.usuario_id])
  useEffect(() => {
    subir() // lo que quedó pendiente al cerrar la app, solo de quien entró
    const reloj = setInterval(subir, UN_MINUTO) // con señal débil, el teléfono no avisa cuándo ya se puede
    window.addEventListener('online', subir)
    document.addEventListener('visibilitychange', subir)
    return () => {
      clearInterval(reloj)
      window.removeEventListener('online', subir)
      document.removeEventListener('visibilitychange', subir)
    }
  }, [subir])
  const recordatorios = useRecordatorios(ruta)
  const { lista, error } = recordatorios
  const vencida = error?.estado === 401
  useEffect(() => {
    if (vencida) alVencer() // sin esto se dictaría para perderlo al guardar
  }, [vencida, alVencer])
  const porHacer = lista?.filter((r) => !r.completado && r.vence <= hoy()).length

  function pantalla() {
    if (ruta === '/animales') return <Inventario finca={sesion.finca_nombre} />
    if (ruta === '/animales/registrar') return <RegistroAnimal finca={sesion.finca_nombre} />
    const ficha = FICHA.exec(ruta)
    if (ficha) return <Ficha id={ficha[1]} />
    const qr = QR.exec(ruta)
    if (qr) return <AbrirQr codigo={qr[1]} alVencer={alVencer} />
    if (ruta === '/escanear') return <Escanear />
    const dictar = DICTAR.exec(ruta)
    if (dictar) return <Dictar key={ruta} animalId={dictar[1]} />
    const analizar = ANALIZAR.exec(ruta)
    if (analizar || ruta === '/analizar') return <Analizar key={ruta} animalId={analizar?.[1]} />
    const seguimiento = SEGUIMIENTO.exec(ruta)
    if (seguimiento) return <Seguimiento animalId={seguimiento[1]} />
    if (ruta === '/bitacora') return <Bitacora />
    if (ruta === '/sin-conexion') return <SinConexion animales={animales} usuarioId={sesion.usuario_id} alGuardar={subir} />
    if (ruta === '/recordatorios') return <Recordatorios {...recordatorios} />
    return <Inicio sesion={sesion} recordatorios={recordatorios} alSalir={alSalir} />
  }

  if (vencida) return null
  return (
    <>
      {pantalla()}
      <Navegacion ruta={ruta} sesion={sesion} porHacer={porHacer} alSalir={alSalir} />
    </>
  )
}
