import { useId, useState } from 'react'
import Icono from './Icono.jsx'
import './Campo.css'

// Etiqueta, control y ayuda de un formulario. `como` puede ser 'input', 'select' o 'textarea'
export default function Campo({ etiqueta, ayuda, invalido = false, como: Control = 'input', type, children, ...resto }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const esClave = type === 'password'
  return (
    <div className="campo" data-invalido={invalido || undefined}>
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-caja">
        <Control
          id={id} type={esClave && visible ? 'text' : type} aria-invalid={invalido || undefined}
          aria-describedby={ayuda ? `${id}-ayuda` : undefined} {...resto}
        >
          {children}
        </Control>
        {esClave && (
          <button type="button" aria-label="Mostrar contraseña" aria-pressed={visible} onClick={() => setVisible(!visible)}>
            <Icono nombre="mostrar" />
          </button>
        )}
        {Control === 'select' && <Icono nombre="desplegar" tamano={20} />}
        {invalido && !esClave && Control === 'input' && <Icono nombre="aviso" />}
      </div>
      {ayuda && <p id={`${id}-ayuda`}>{ayuda}</p>}
    </div>
  )
}
