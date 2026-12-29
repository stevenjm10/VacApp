import { mayuscula } from './especies.js'

// Une los datos de la ficha en una sola línea de tiempo, de lo más reciente al nacimiento
export const CATEGORIAS = {
  vacuna: ['Vacuna', 'Vacunas'],
  vitamina: ['Vitamina', 'Vitaminas'],
  tratamiento: ['Tratamiento', 'Tratamientos'],
  observacion: ['Observación', 'Observaciones'],
  tarea: ['Tarea cumplida', 'Tareas cumplidas'], // solo sale en la bitácora
  analisis: ['Análisis de fotos', 'Análisis de fotos'], // solo sale en la ficha
  nacimiento: ['Nacimiento', 'Nacimiento'],
}

// Los tres resultados que puede dar el análisis de fotos (VAC-73)
export const NIVELES = {
  SIN_SENALES: { titulo: 'Sin señales visibles', icono: 'confirmar' },
  REVISAR: { titulo: 'Conviene revisar', icono: 'buscar' },
  VETERINARIO: { titulo: 'Llama al veterinario', icono: 'aviso' },
}

const UNIDADES = { horas: 'hora', dias: 'día', semanas: 'semana', meses: 'mes' }
const local = (dia) => new Date(`${dia}T12:00`)

// Una fecha escrita por la persona llega como medianoche UTC: en Ecuador sería el día anterior
export function diaDe(fecha) {
  if (/^\d{4}-\d\d-\d\d(T00:00:00(\.0+)?(Z|\+00:00))?$/.test(fecha)) return fecha.slice(0, 10)
  return new Date(fecha).toLocaleDateString('en-CA')
}

export const diaYMes = (dia) => new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' }).format(local(dia)).replace('.', '')
export const diaMesYAnio = (dia) => `${diaYMes(dia)} · ${dia.slice(0, 4)}`

const conDiaDeSemana = (dia, weekday, month) => local(dia).toLocaleDateString('es', { weekday, day: 'numeric', month }).replace(',', '')
export const fechaLarga = (dia) => mayuscula(conDiaDeSemana(dia, 'long', 'long')) // Sábado 12 de diciembre
export const fechaMedia = (dia) => mayuscula(conDiaDeSemana(dia, 'long', 'short')) // Sábado 12 dic
export const fechaCorta = (dia) => conDiaDeSemana(dia, 'short', 'short') // sáb 12 dic

const kilos = (peso) => `${peso.toLocaleString('es')} kg`
export const contar = (numero, uno, varios) => `${numero} ${numero === 1 ? uno : varios}`

// cada semana, cada 15 días
export function cadaCuanto(cantidad, unidad) {
  return cantidad === 1 ? `cada ${UNIDADES[unidad]}` : `cada ${cantidad} ${unidad === 'dias' ? 'días' : unidad}`
}

export function edad(nacimiento, hoy) {
  const [a, m, d] = nacimiento.split('-').map(Number)
  const [ah, mh, dh] = hoy.split('-').map(Number)
  const meses = (ah - a) * 12 + (mh - m) - (dh < d ? 1 : 0)
  if (meses >= 12) return contar(Math.floor(meses / 12), 'año', 'años')
  if (meses >= 1) return contar(meses, 'mes', 'meses')
  return contar(Math.max(0, Math.round((local(hoy) - local(nacimiento)) / 864e5)), 'día', 'días')
}

export function cuandoVence(vence, hoy) {
  const dias = Math.round((local(vence) - local(hoy)) / 864e5)
  if (dias === 0) return 'Hoy'
  if (dias === 1) return 'Mañana'
  if (dias < 0) return `Venció hace ${contar(-dias, 'día', 'días')}`
  return dias < 14 ? `En ${dias} días` : `En ${Math.round(dias / 7)} semanas`
}

function deTratamiento(t) {
  const frecuencia = t.frecuencia_cantidad && cadaCuanto(t.frecuencia_cantidad, t.frecuencia_unidad)
  return {
    id: t.id,
    ruta: 'tratamientos', // donde se corrige
    registro: t,
    fotos: t.fotos ?? [],
    dia: t.fecha_inicio,
    registrado: t.fecha,
    categoria: t.tipo in CATEGORIAS ? t.tipo : 'tratamiento', // medicamento y desparasitante
    titulo: t.producto,
    detalle: [
      t.dosis, frecuencia, t.fecha_fin && `hasta el ${diaYMes(t.fecha_fin)}`, t.indicado_por && `Indicó ${t.indicado_por}`, t.notas,
    ].filter(Boolean).join(' · '),
  }
}

function deTarea(t) {
  return { id: t.id, fotos: [], dia: diaDe(t.completado), registrado: t.completado, categoria: 'tarea', titulo: t.descripcion, detalle: '' }
}

function deAnalisis(a) {
  return {
    id: a.id, fotos: a.fotos, dia: diaDe(a.creado_en), registrado: a.creado_en, categoria: 'analisis',
    titulo: NIVELES[a.nivel].titulo, detalle: `${a.motivo} Lo pidió ${a.analizado_por}.`,
  }
}

function deNovedad(n) {
  return {
    id: n.id,
    ruta: 'bitacoras',
    registro: n,
    fotos: n.fotos ?? [],
    dia: diaDe(n.fecha),
    registrado: n.fecha,
    categoria: 'observacion',
    titulo: n.nota,
    detalle: [n.peso_real_kg && kilos(n.peso_real_kg), n.alimentacion && `Alimentación: ${n.alimentacion}`, n.registrada_por && `Anotó ${n.registrada_por}`].filter(Boolean).join(' · '),
  }
}

export function armarHistorial({ animal, tratamientos, novedades, tareas = [], analisis = [] }) {
  const entradas = [...tratamientos.map(deTratamiento), ...novedades.map(deNovedad), ...tareas.map(deTarea), ...analisis.map(deAnalisis)]
  entradas.sort((a, b) => b.dia.localeCompare(a.dia) || new Date(b.registrado) - new Date(a.registrado))
  if (animal.nacimiento) {
    entradas.push({
      id: 'nacimiento', dia: animal.nacimiento, categoria: 'nacimiento', detalle: '', fotos: [],
      titulo: `Nacimiento de ${animal.nombre ?? animal.lote ?? animal.arete}`,
    })
  }
  return entradas
}

// El último peso y la última alimentación anotados
export function ultimos({ animal, novedades }) {
  const recientes = [...novedades].sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
  const conPeso = recientes.find((n) => n.peso_real_kg)
  const peso = conPeso?.peso_real_kg ?? animal.ultimo_peso_real_kg
  return {
    peso: peso ? [kilos(peso), conPeso && diaYMes(diaDe(conPeso.fecha))].filter(Boolean).join(' · ') : null,
    alimentacion: recientes.find((n) => n.alimentacion)?.alimentacion ?? null,
  }
}
