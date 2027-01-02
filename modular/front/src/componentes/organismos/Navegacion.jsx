import Icono from '../atomos/Icono.jsx'
import { usePorSubir } from '../../sincronizar.js'
import { Enlace } from '../../rutas.jsx'
import './Navegacion.css'

// El teléfono muestra cuatro; a lo demás se llega desde Inicio y Cuenta. La computadora tiene espacio para todo
const DESTINOS = [
  ['/', 'Inicio', 'inicio'],
  ['/animales', 'Animales', 'animales', 'escritorio'],
  ['/analizar', 'Analizar', 'analizar', 'escritorio'],
  ['/bitacora', 'Bitácora', 'bitacora'],
  ['/recordatorios', 'Recordatorios', 'recordatorios'],
  ['/sin-conexion', 'Por subir', 'sinconexion', 'escritorio'],
  ['/cuenta', 'Cuenta', 'cuenta', 'telefono'],
]

const iniciales = (nombre) => nombre.split(/\s+/).slice(0, 2).map((parte) => parte.charAt(0).toUpperCase()).join('')

// Barra inferior en el teléfono y menú lateral en la computadora
export default function Navegacion({ ruta, sesion, porHacer = 0 }) {
  const porSubir = usePorSubir(sesion?.usuario_id)
  return (
    <nav className="navegacion" aria-label="Principal">
      <span className="logotipo" role="img" aria-label="VacApp" />
      <Enlace a="/dictar?grabar" className="navegacion-dictar"><Icono nombre="microfono" /> Grabar dictado</Enlace>
      <ul>
        {DESTINOS.map(([a, texto, icono, soloEn]) => {
          const activa = a === '/' ? ruta === '/' : ruta.startsWith(a)
          return (
            <li key={a} data-solo={soloEn}>
              <Enlace a={a} aria-current={activa ? 'page' : undefined}>
                <Icono nombre={icono} /> <span>{texto}</span>
                {a === '/recordatorios' && porHacer > 0 && <span className="navegacion-cuenta">{porHacer}<span className="solo-lector"> por hacer</span></span>}
                {(a === '/sin-conexion' || a === '/cuenta') && porSubir > 0 && <span className="navegacion-cuenta">{porSubir}<span className="solo-lector"> por subir</span></span>}
              </Enlace>
            </li>
          )
        })}
      </ul>
      <Enlace a="/cuenta" className="navegacion-finca" aria-current={ruta === '/cuenta' ? 'page' : undefined}>
        <span className="navegacion-iniciales" aria-hidden="true">{iniciales(sesion.nombre)}</span>
        <span><strong>{sesion.nombre}</strong> {sesion.finca_nombre}</span>
      </Enlace>
    </nav>
  )
}
