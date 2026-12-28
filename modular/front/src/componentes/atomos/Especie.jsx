// El símbolo siempre va junto a un texto o a una etiqueta para el lector de pantalla (RNF-09)
export default function Especie({ id, tamano = 35 }) {
  return <img src={`/especies/${id}.svg`} alt="" width={tamano} height={tamano} />
}
