import { useState } from 'react'
import { useAnimales } from '../animales.js'
import { hoy } from '../api.js'
import { cuandoVence, fechaLarga } from '../historial.js'
import { agrupar } from '../recordatorios.js'
import { Enlace, ir } from '../rutas.jsx'
import Icono from '../componentes/atomos/Icono.jsx'
import Buscador from '../componentes/moleculas/Buscador.jsx'
import CabeceraMarca from '../componentes/moleculas/CabeceraMarca.jsx'
import Cuenta from '../componentes/moleculas/Cuenta.jsx'
import FilaRecordatorio from '../componentes/moleculas/FilaRecordatorio.jsx'
import './Inicio.css'

const TITULOS = { Vencidos: 'Controles vencidos', Hoy: 'Tareas de hoy', Próximos: 'Próximos controles' }
const POR_GRUPO = 2 // el resto está en «Ver todos»

function saludo() {
  const hora = new Date().getHours()
  if (hora < 12) return 'Buenos días'
  return hora < 19 ? 'Buenas tardes' : 'Buenas noches'
}

export default function Inicio({ sesion, recordatorios, alSalir }) {
  const [buscado, setBuscado] = useState('')
  const animales = useAnimales()
  const pendientes = recordatorios.lista?.filter((r) => !r.completado) // la API ya los ordena por fecha
  const proximo = pendientes?.[0]

  function buscar(evento) {
    evento.preventDefault()
    ir(`/animales?${new URLSearchParams({ buscar: buscado })}`)
  }

  return (
    <main className="inicio">
      <CabeceraMarca />
      <div className="inicio-contenido">
        <div className="inicio-saludo">
          <h1>{saludo()}, {sesion.nombre.split(' ')[0]}</h1>
          <Cuenta sesion={sesion} alSalir={alSalir} className="inicio-finca">
            <span>{sesion.finca_nombre} <span className="inicio-fecha">· {fechaLarga(hoy())}</span></span> <Icono nombre="desplegar" tamano={18} />
          </Cuenta>
        </div>
        <form className="inicio-buscar" onSubmit={buscar}><Buscador texto={buscado} alCambiar={setBuscado} /></form>

        <section className="inicio-dictado">
          <h2>¿Qué pasó en la finca?</h2>
          <Enlace a="/dictar?grabar" className="inicio-grabar">
            <img src="/dictar.svg" alt="" width="176" height="184" /> Grabar dictado
          </Enlace>
          <p>Puedes nombrar a varios animales.</p>
          <Enlace a="/dictar" className="inicio-ayuda">¿Qué puedo dictar?</Enlace>
        </section>

        {proximo && (
          <Enlace a="/recordatorios" className="tarjeta-enlace inicio-proximo">
            <span className="tarjeta-icono"><Icono nombre="recordatorios" /></span>
            <span><strong>{proximo.descripcion}</strong>{proximo.animal.split(' · ')[0]} · {cuandoVence(proximo.vence, hoy())}</span>
            <Icono nombre="avanzar" />
          </Enlace>
        )}

        <section className="inicio-recordatorios">
          <h2>Recordatorios</h2>
          <Enlace a="/recordatorios">Ver todos</Enlace>
          {recordatorios.error && <p role="alert">No pudimos cargar tus recordatorios. {recordatorios.error.message}</p>}
          {pendientes?.length === 0 && <p>No tienes recordatorios pendientes.</p>}
          {agrupar(pendientes ?? []).map(([titulo, suyos]) => (
            <div key={titulo} className="grupo-recordatorios">
              <h3>{TITULOS[titulo]} · {suyos.length}</h3>
              {suyos.slice(0, POR_GRUPO).map((r) => <FilaRecordatorio key={r.id} recordatorio={r} animal={animales[r.animal_id]} />)}
            </div>
          ))}
        </section>
      </div>
    </main>
  )
}
