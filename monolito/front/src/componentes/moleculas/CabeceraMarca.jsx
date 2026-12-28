// El logotipo arriba en el teléfono; en la computadora ya está en el menú lateral
export default function CabeceraMarca() {
  return (
    <header className="cabecera-marca">
      <span className="logotipo" role="img" aria-label="VacApp" />
      <img src="/mancha.svg" alt="" width="80" height="64" />
    </header>
  )
}
