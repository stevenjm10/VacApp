import './Estado.css'

// Vacío, sin resultados o error: qué pasó y qué se puede hacer
export default function Estado({ dibujo, titulo, children, accion, ...resto }) {
  return (
    <section className="estado" {...resto}>
      {dibujo}
      <h2>{titulo}</h2>
      <p>{children}</p>
      {accion}
    </section>
  )
}
