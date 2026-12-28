// Los cuatro símbolos de RF-04
export const ESPECIES = [
  { id: 'bovino', uno: 'bovino', varios: 'bovinos' },
  { id: 'ovino', uno: 'ovino', varios: 'ovinos' },
  { id: 'porcino', uno: 'porcino', varios: 'porcinos' },
  { id: 'avicola', uno: 'ave', varios: 'aves' },
]

export const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)
export const especieDe = (id) => ESPECIES.find((especie) => especie.id === id)

export function cuantos(cantidad, id) {
  if (!cantidad) return mayuscula(especieDe(id).varios) // lote anterior a VAC-11, sin cantidad guardada
  return `${cantidad} ${cantidad === 1 ? especieDe(id).uno : especieDe(id).varios}`
}

// «Bovino · Holstein» o, si es un lote, «12 porcinos»
export function describir({ especie, raza, lote, cantidad }) {
  if (!especie) return ''
  return lote ? cuantos(cantidad, especie) : [mayuscula(especieDe(especie).uno), raza].filter(Boolean).join(' · ')
}
