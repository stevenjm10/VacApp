import { useState } from 'react'
import { CATEGORIAS, diaMesYAnio } from '../../historial.js'
import { useImagen } from '../../imagen.js'
import './EntradaHistorial.css'

export default function EntradaHistorial({ entrada, alCorregir }) {
  const [conFotos, setConFotos] = useState(false) // se piden al tocar: en el campo los datos cuestan
  const { fotos, detalle } = entrada
  return (
    <li className="entrada">
      <p className="entrada-cabecera">
        <time dateTime={entrada.dia}>{diaMesYAnio(entrada.dia)}</time>
        <span className={`categoria categoria-${entrada.categoria}`}>{CATEGORIAS[entrada.categoria][0]}</span>
      </p>
      <h3>{entrada.titulo}</h3>
      {detalle && <p>{detalle}</p>}
      {fotos.length > 0 && !conFotos && (
        <button type="button" className="entrada-fotos" onClick={() => setConFotos(true)}>
          {fotos.length === 1 ? 'Ver la foto' : `Ver ${fotos.length} fotos`}
        </button>
      )}
      {conFotos && fotos.map((id, n) => <Foto key={id} id={id} texto={`Foto ${n + 1} de ${entrada.titulo}`} />)}
      {entrada.registro && (
        <button type="button" className="entrada-fotos" aria-label={`Corregir ${entrada.titulo}`} onClick={() => alCorregir(entrada)}>Corregir</button>
      )}
    </li>
  )
}

function Foto({ id, texto }) {
  const { imagen, error, reintentar } = useImagen(`/api/archivos/${encodeURIComponent(id)}`)
  if (error) {
    return <p role="alert">{error} <button type="button" className="entrada-fotos" onClick={reintentar}>Intentar otra vez</button></p>
  }
  return imagen ? <img src={imagen} alt={texto} /> : <p role="status">Cargando la foto…</p>
}
