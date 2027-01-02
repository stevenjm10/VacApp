import { useState } from 'react'
import { usePorSubir } from '../sincronizar.js'
import { Enlace } from '../rutas.jsx'
import Campo from '../componentes/atomos/Campo.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import AvisosPush from '../componentes/moleculas/AvisosPush.jsx'
import Cabecera from '../componentes/moleculas/Cabecera.jsx'
import Panel from '../componentes/moleculas/Panel.jsx'
import './Cuenta.css'

const registros = (cuantos) => `${cuantos} ${cuantos === 1 ? 'registro' : 'registros'}`

// Quién entró, lo que falta subir, los avisos, el código para invitar y cerrar sesión
export default function Cuenta({ sesion, alSalir }) {
  const porSubir = usePorSubir(sesion.usuario_id)
  const [saliendo, setSaliendo] = useState(false)
  return (
    <main className="cuenta">
      <Cabecera titulo="Tu cuenta" detalle={sesion.finca_nombre} />
      <section>
        <h2>{sesion.nombre}</h2>
        <Campo
          etiqueta="Código para invitar a tu finca" value={sesion.finca_id} readOnly onFocus={(evento) => evento.target.select()}
          ayuda="Quien cree su cuenta con este código podrá ver y registrar en tu finca."
        />
      </section>
      <Enlace a="/sin-conexion" className="tarjeta-enlace">
        <span className="tarjeta-icono"><Icono nombre="sinconexion" /></span>
        <span><strong>Por subir</strong> {porSubir ? registros(porSubir) : 'Todo está subido'}</span>
        <Icono nombre="avanzar" />
      </Enlace>
      <AvisosPush />
      <button type="button" className="boton boton-grande boton-borde boton-peligro" onClick={() => setSaliendo(true)}>Cerrar sesión</button>
      {saliendo && (
        <Panel etiqueta="Cerrar sesión" alCerrar={() => setSaliendo(false)}>
          <h2>¿Cerrar sesión?</h2>
          <p>Para volver a entrar necesitas conexión.</p>
          {porSubir > 0 && <p>Tienes {registros(porSubir)} por subir. Se queda en este teléfono y sube cuando vuelvas a entrar.</p>}
          <button type="button" className="boton boton-grande" onClick={() => setSaliendo(false)}>Seguir en la cuenta</button>
          <button type="button" className="boton-texto boton-peligro" onClick={alSalir}>Sí, cerrar sesión</button>
        </Panel>
      )}
    </main>
  )
}
