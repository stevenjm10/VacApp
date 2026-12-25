import { CATEGORIAS, diaMesYAnio } from '../../historial.js'
import './EntradaHistorial.css'

export default function EntradaHistorial({ entrada }) {
  return (
    <li className="entrada">
      <p className="entrada-cabecera">
        <time dateTime={entrada.dia}>{diaMesYAnio(entrada.dia)}</time>
        <span className={`categoria categoria-${entrada.categoria}`}>{CATEGORIAS[entrada.categoria][0]}</span>
      </p>
      <h3>{entrada.titulo}</h3>
      {entrada.detalle && <p>{entrada.detalle}</p>}
    </li>
  )
}
