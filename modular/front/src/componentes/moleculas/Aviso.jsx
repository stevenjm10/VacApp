import Icono from '../atomos/Icono.jsx'
import './Aviso.css'

// Qué pasó y qué hacer. Por defecto es un error y el lector de pantalla lo anuncia
export default function Aviso({ icono = 'aviso', titulo, children, role = 'alert' }) {
  return (
    <div className="aviso" role={role}>
      <Icono nombre={icono} />
      <div>
        {titulo && <strong>{titulo}</strong>}
        <p>{children}</p>
      </div>
    </div>
  )
}
