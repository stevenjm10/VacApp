import { useId, useState } from 'react'
import { fechaLarga } from './historial.js'
import Campo from './componentes/atomos/Campo.jsx'
import Icono from './componentes/atomos/Icono.jsx'
import Animal from './componentes/moleculas/Animal.jsx'
import Aviso from './componentes/moleculas/Aviso.jsx'

const VISIBLES = 5 // con más animales se elige en una lista desplegable
const nombreDe = (animal) => [animal.nombre, animal.arete, animal.lote].filter(Boolean).join(' · ')
const enumerar = (cosas) => new Intl.ListFormat('es').format(cosas)

// Propuesta del dictado: elige el animal y guarda solo al confirmar.
// `children` recibe si se está corrigiendo y devuelve los campos que hay que mostrar
export default function Tarjeta({
  propuesta, animales = {}, animalId, alElegir, etiqueta, titulo, dia, detalle, faltan, guardar, confirmar, corregir,
  alTerminar, alPosponer, children,
}) {
  const [eligiendo, setEligiendo] = useState(!animalId)
  const [corrigiendo, setCorrigiendo] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const idFaltan = useId()
  const completar = (candidato) => ({ ...candidato, ...animales[candidato.id] }) // con especie y raza
  const animal = completar(propuesta.candidatos.find(({ id }) => id === animalId) ?? { id: animalId, nombre: propuesta.mencion })

  async function enviar(evento) {
    evento.preventDefault()
    setError('')
    setGuardando(true)
    try {
      await guardar()
      alTerminar({ clave: propuesta.clave, animal, etiqueta, dia })
    } catch (fallo) {
      setError(fallo.message)
      setGuardando(false)
    }
  }

  const otras = (
    <div className="revision-otras">
      {alPosponer && <button type="button" className="boton-texto" onClick={alPosponer}>Dejar para después</button>}
      <button type="button" className="boton-texto boton-peligro" onClick={() => alTerminar(null)}>Descartar</button>
    </div>
  )

  if (eligiendo) {
    return (
      <div className="revision">
        <Elegir
          propuesta={propuesta} completar={completar}
          alElegir={(id) => {
            alElegir(id)
            setEligiendo(false)
          }}
        />
        <div className="dictado-panel">{otras}</div>
      </div>
    )
  }
  return (
    <form className="revision" onSubmit={enviar}>
      <p className="revision-estado"><Icono nombre="reloj" tamano={20} /> Por confirmar</p>
      <div className="revision-tarjeta">
        <div className="revision-animal">
          <Animal animal={animal} />
          {propuesta.candidatos.length > 1 && <button type="button" className="boton-texto" onClick={() => setEligiendo(true)}>Cambiar</button>}
        </div>
        <span className="etiqueta">{etiqueta}</span>
        <h2>{titulo}</h2>
        <p className="revision-fecha"><Icono nombre="calendario" /> {dia ? fechaLarga(dia) : 'Falta la fecha'}</p>
        {detalle && <p>{detalle}</p>}
        {children(corrigiendo)}
      </div>
      {error && <Aviso titulo="No se guardó">{error}</Aviso>}
      <div className="dictado-panel">
        {faltan.length > 0 && <p id={idFaltan}>Falta {enumerar(faltan)}.</p>}
        <button type="submit" className="boton boton-grande" disabled={faltan.length > 0 || guardando} aria-describedby={faltan.length ? idFaltan : undefined}>
          <Icono nombre="confirmar" /> {guardando ? 'Guardando…' : confirmar}
        </button>
        {!corrigiendo && (
          <button type="button" className="boton boton-grande boton-borde" onClick={() => setCorrigiendo(true)}><Icono nombre="editar" /> {corregir}</button>
        )}
        {otras}
      </div>
    </form>
  )
}

function Elegir({ propuesta: { mencion, candidatos }, completar, alElegir }) {
  const [elegido, setElegido] = useState('')
  const repetido = candidatos.length > 1 && candidatos[0].nombre && candidatos.every(({ nombre }) => nombre?.toLowerCase() === candidatos[0].nombre.toLowerCase())
  if (!candidatos.length) {
    return <Aviso role="status" titulo="Aún no tienes animales">Registra primero a tu animal y vuelve a dictar la novedad.</Aviso>
  }
  return (
    <div className="revision-elegir">
      <h2>¿Cuál {repetido ? candidatos[0].nombre : 'animal es'}?</h2>
      <p>
        {repetido
          ? `Hay ${candidatos.length} animales con ese nombre. Elige por su arete.`
          : mencion ? `Dijiste «${mencion}». Elige a quién corresponde.` : 'En el dictado no se dijo su nombre ni su arete.'}
      </p>
      {candidatos.length <= VISIBLES ? (
        candidatos.map((candidato) => (
          <button key={candidato.id} type="button" className="tarjeta-enlace" onClick={() => alElegir(candidato.id)}>
            <Animal animal={completar(candidato)} /> <Icono nombre="avanzar" />
          </button>
        ))
      ) : (
        <>
          <Campo etiqueta="Animal" como="select" value={elegido} onChange={(evento) => setElegido(evento.target.value)}>
            <option value="">Elige un animal</option>
            {candidatos.map((candidato) => <option key={candidato.id} value={candidato.id}>{nombreDe(candidato)}</option>)}
          </Campo>
          <button type="button" className="boton boton-grande" disabled={!elegido} onClick={() => alElegir(elegido)}>Elegir este animal</button>
        </>
      )}
    </div>
  )
}
