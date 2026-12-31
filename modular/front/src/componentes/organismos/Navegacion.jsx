import Icono from '../atomos/Icono.jsx'
import Cuenta from '../moleculas/Cuenta.jsx'
import { Enlace } from '../../rutas.jsx'
import './Navegacion.css'

const DESTINOS = [
  ['/', 'Inicio', 'inicio'],
  ['/animales', 'Animales', 'animales'],
  ['/analizar', 'Analizar', 'analizar'],
  ['/bitacora', 'Bitácora', 'bitacora'],
  ['/recordatorios', 'Recordatorios', 'recordatorios'],
]

const iniciales = (nombre) => nombre.split(/\s+/).slice(0, 2).map((parte) => parte.charAt(0).toUpperCase()).join('')

// Barra inferior en el teléfono y menú lateral en la computadora
export default function Navegacion({ ruta, sesion, porHacer = 0, alSalir }) {
  return (
    <nav className="navegacion" aria-label="Principal">
      <span className="logotipo" role="img" aria-label="VacApp" />
      <Enlace a="/dictar?grabar" className="navegacion-dictar"><Icono nombre="microfono" /> Grabar dictado</Enlace>
      <ul>
        {DESTINOS.map(([a, texto, icono]) => {
          const activa = a === '/' ? ruta === '/' : ruta.startsWith(a)
          return (
            <li key={a}>
              <Enlace a={a} aria-current={activa ? 'page' : undefined}>
                <Icono nombre={icono} /> <span>{texto}</span>
                {a === '/recordatorios' && porHacer > 0 && <span className="navegacion-cuenta">{porHacer}<span className="solo-lector"> por hacer</span></span>}
              </Enlace>
            </li>
          )
        })}
      </ul>
      <Cuenta sesion={sesion} alSalir={alSalir} className="navegacion-finca">
        <span className="navegacion-iniciales" aria-hidden="true">{iniciales(sesion.nombre)}</span>
        <span><strong>{sesion.nombre}</strong> {sesion.finca_nombre}</span>
      </Cuenta>
    </nav>
  )
}
