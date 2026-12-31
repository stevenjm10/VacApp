"""Pone animal, fecha y kilos a lo que se dictó. No guarda nada: la persona confirma."""
import unicodedata
from datetime import date

from app.modulos.voz_recordatorios.nucleo import fechas

# Los pesos se dicen en varias unidades. En Ecuador la arroba son 25 libras y el quintal 100
KILOS = {"kilos": 1, "libras": 0.45359237, "arrobas": 11.33980925, "quintales": 45.359237}


def _simple(texto: str | None) -> str:
    """Sin tildes, mayúsculas ni signos: "EC-001" y "ec 001" son lo mismo."""
    return "".join(c for c in unicodedata.normalize("NFKD", texto or "").lower() if c.isalnum())


def _palabras(texto: str | None) -> set[str]:
    return {_simple(palabra) for palabra in (texto or "").split()} - {""}


def candidatos(mencion: str, animales: list[dict], abierto: str | None = None) -> tuple[str | None, list[dict]]:
    """Devuelve el animal si solo hay uno posible y la lista para elegir. «abierto» es el de la ficha desde la que se dicta."""
    buscado = _simple(mencion)
    if abierto and not buscado:
        return abierto, animales
    iguales = [a for a in animales if buscado and buscado in (_simple(a["nombre"]), _simple(a["arete"]), _simple(a["lote"]))]
    if not iguales and buscado:  # «Mora» también es «Mora D'Oro»
        dichas = _palabras(mencion)
        iguales = [a for a in animales if dichas <= _palabras(a["nombre"]) or dichas <= _palabras(a["lote"])]
    if any(a["id"] == abierto for a in iguales):
        return abierto, animales
    if len(iguales) == 1:
        return iguales[0]["id"], animales  # todos: la persona puede corregir a la IA
    return None, iguales or animales


def aplicaciones_y_novedades(dichas: list[dict], hoy: date) -> list[dict]:
    """Calcula fechas y kilos, y separa el peso dicho junto con una aplicación: va en la bitácora."""
    listas = []
    for p in dichas:
        fecha = fechas.ocurrio(p, hoy)
        dura = fecha and p.get("dura_cantidad") and p.get("dura_unidad")
        repite = p.get("frecuencia_cantidad") and p.get("frecuencia_unidad") and p["frecuencia_cantidad"] > 0
        kilos = round((p.get("peso_cantidad") or 0) * KILOS[p.get("peso_unidad") or "kilos"], 1)
        bitacora = {"peso_real_kg": kilos if 0 < kilos <= 99999 else None, "alimentacion": p.get("alimentacion") or None}
        aplica = p["tipo"] != "novedad"
        listas.append(p | {
            "tipo": p["tipo"] if aplica else None,
            "fecha": fecha,
            "fecha_fin": fechas.ultimo_dia(fecha, p["dura_cantidad"], p["dura_unidad"]) if aplica and dura else None,
            "frecuencia_cantidad": p["frecuencia_cantidad"] if aplica and repite else None,
            "frecuencia_unidad": p["frecuencia_unidad"] if aplica and repite else None,
            "peso_real_kg": None, "alimentacion": None,
        } | ({} if aplica else bitacora))
        if aplica and any(bitacora.values()):
            listas.append({"animal": p["animal"], "tipo": None, "nota": p["nota"], "fecha": fecha} | bitacora)
    return listas
