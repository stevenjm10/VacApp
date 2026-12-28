import Icono from '../atomos/Icono.jsx'
import Animal from './Animal.jsx'
import { hoy } from '../../api.js'
import { describir } from '../../especies.js'
import { cuandoVence, fechaMedia } from '../../historial.js'
import { Enlace } from '../../rutas.jsx'
import './FilaRecordatorio.css'

function estadoDe({ completado, vence }) {
  if (completado) return ['hecho', 'confirmar', 'Hecho']
  if (vence < hoy()) return ['vencido', 'aviso', cuandoVence(vence, hoy())]
  return vence === hoy() ? ['hoy', 'calendario', 'Hoy'] : ['proximo', 'calendario', fechaMedia(vence)]
}

// `animal` completa la placa y la especie; mientras no llega basta con el texto del recordatorio
export default function FilaRecordatorio({ recordatorio, animal = {} }) {
  const [estado, icono, texto] = estadoDe(recordatorio)
  const detalle = animal.id ? [animal.nombre ?? animal.lote, describir(animal)].filter(Boolean).join(' · ') : recordatorio.animal
  return (
    <Enlace a={`/recordatorios?ver=${recordatorio.id}`} className="fila-recordatorio">
      <Animal animal={animal} titulo={recordatorio.descripcion} detalle={detalle}>
        <span className="fila-recordatorio-estado" data-estado={estado}><Icono nombre={icono} tamano={18} /> {texto}</span>
      </Animal>
      <Icono nombre="avanzar" />
    </Enlace>
  )
}
