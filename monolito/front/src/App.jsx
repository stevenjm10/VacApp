import { useCallback, useEffect, useState } from 'react'
import Acceso from './Acceso.jsx'
import RegistroAnimal from './RegistroAnimal.jsx'
import Recordatorios from './Recordatorios.jsx'
import Navegacion from './componentes/organismos/Navegacion.jsx'
import AbrirQr from './paginas/AbrirQr.jsx'
import Dictar from './paginas/Dictar.jsx'
import Escanear from './paginas/Escanear.jsx'
import Ficha from './paginas/Ficha.jsx'
import Inventario from './paginas/Inventario.jsx'
import { Enlace, useRuta } from './rutas.jsx'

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
  const [estado, setEstado] = useState('Conectando con la API…')
  const [sesion, setSesion] = useState(() => JSON.parse(localStorage.getItem('sesion')))

  useEffect(() => {
    fetch('/api/health')
      .then((r) => setEstado(r.ok ? 'API conectada' : 'La API respondió con un error'))
      .catch(() => setEstado('No se pudo conectar con la API'))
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
    setSesion(limpia)
    setVencida(false)
  }

  const salir = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('sesion')
    setSesion(null)
  }, [])

  const vencer = useCallback(() => {
    salir()
    setVencida(true)
  }, [salir])

  const inicio = (
    <main style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '4rem 1rem' }}>
      <h1>
        <img src="/logo.svg" alt="VacApp" width="280" />
      </h1>
      <p>Seguimiento de los animales de tu hacienda.</p>
      <p role="status">{estado}</p>
      {sesion ? (
        <>
          <p>
            {sesion.nombre} · {sesion.finca_nombre} <button type="button" onClick={salir}>Salir</button>
          </p>
          <p>Código para invitar a tu finca: {sesion.finca_id}</p>
          <Enlace a="/dictar" className="boton">Grabar dictado</Enlace>
          <Recordatorios />
        </>
      ) : (
        <>
          {vencida && <p role="alert">Tu sesión venció. Entra otra vez para abrir la ficha.</p>}
          {!vencida && QR.test(ruta) && <p>Ingresa para ver la ficha. Se abrirá el animal que escaneaste.</p>}
          <Acceso alEntrar={entrar} />
        </>
      )}
    </main>
  )
  if (!sesion) return inicio // primero se entra; la dirección pedida se conserva
  return (
    <div className={`con-navegacion ${SIN_BARRA.test(ruta) ? 'sin-barra' : ''}`}>
      {pantalla(ruta, sesion, vencer) ?? inicio}
      <Navegacion ruta={ruta} sesion={sesion} />
    </div>
  )
}

const FICHA = /^\/animales\/(?!registrar$)([^/]+)$/
const DICTAR = /^(?:\/animales\/([^/]+))?\/dictar$/
const QR = /^\/qr\/([^/]+)$/
const SIN_BARRA = new RegExp(`${FICHA.source}|${DICTAR.source}|${QR.source}|^/escanear$`)

function pantalla(ruta, sesion, vencer) {
  if (ruta === '/animales') return <Inventario finca={sesion.finca_nombre} />
  if (ruta === '/animales/registrar') {
    return <main className="pagina"><Enlace a="/animales" className="volver">Volver a tus animales</Enlace><RegistroAnimal /></main>
  }
  const ficha = FICHA.exec(ruta)
  if (ficha) return <Ficha id={ficha[1]} />
  const dictar = DICTAR.exec(ruta)
  if (dictar) return <Dictar key={ruta} animalId={dictar[1]} />
  const qr = QR.exec(ruta)
  if (qr) return <AbrirQr codigo={qr[1]} alVencer={vencer} />
  if (ruta === '/escanear') return <Escanear />
  if (ruta === '/recordatorios') return <main className="pagina"><Recordatorios /></main>
}
