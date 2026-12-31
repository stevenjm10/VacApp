import { useState } from 'react'
import Campo from '../atomos/Campo.jsx'
import Panel from './Panel.jsx'

// Botón que abre los datos de la sesión: el código para invitar a la finca y «Salir» (VAC-1)
export default function Cuenta({ sesion, alSalir, children, ...resto }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <>
      <button type="button" aria-haspopup="dialog" {...resto} onClick={() => setAbierta(true)}>{children}</button>
      {abierta && (
        <Panel etiqueta="Tu cuenta" alCerrar={() => setAbierta(false)}>
          <h2>Tu cuenta</h2>
          <p>{sesion.nombre} · {sesion.finca_nombre}</p>
          <Campo
            etiqueta="Código para invitar a tu finca" value={sesion.finca_id} readOnly onFocus={(evento) => evento.target.select()}
            ayuda="Quien cree su cuenta con este código podrá ver y registrar en tu finca."
          />
          <button type="button" className="boton boton-borde" onClick={() => setAbierta(false)}>Cerrar</button>
          <button type="button" className="boton-texto boton-peligro" onClick={alSalir}>Salir de la cuenta</button>
        </Panel>
      )}
    </>
  )
}
