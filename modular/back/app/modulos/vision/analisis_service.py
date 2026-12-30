import logging
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from PIL import Image
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator

from app.comun.archivos_service import exigir_archivos
from app.comun.usuarios_service import Sesion
from app.database import almacen
from app.database.db import get_conn
from app.errores import errores
from app.modulos.animales import exigir_animal
from app.modulos.vision import modelos

router = APIRouter(prefix="/analisis", tags=["análisis de fotos"])
registro = logging.getLogger(__name__)

Nivel = Literal["SIN_SENALES", "REVISAR", "VETERINARIO"]
NIVELES: tuple[Nivel, ...] = ("SIN_SENALES", "REVISAR", "VETERINARIO")  # según cuántos modelos ven algo
MOTIVOS = {
    "SIN_SENALES": "Ninguno de los dos modelos ve algo fuera de lo normal. Eso no significa que el animal esté sano.",
    "REVISAR": "Uno de los dos modelos ve algo fuera de lo normal. Puede ser una falsa alarma: mira al animal de cerca.",
    "VETERINARIO": "Los dos modelos ven algo fuera de lo normal en la misma foto.",
}

REPETIR = "de lado, con el animal completo, a 2 o 3 metros y con buena luz."
SIN_BOVINO = "No se ve ningún bovino."
BORDE = 0.002  # más cerca del borde que esto, el animal sale cortado


def _sin_repetir(fotos: list[UUID]) -> list[UUID]:
    return list(dict.fromkeys(fotos))


Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class PedidoDeAnalisis(BaseModel):
    animal_id: UUID | None = None
    nombre: Nombre | None = Field(None, description="Nombre o nota, si el animal no es de la finca")
    fotos: Annotated[list[UUID], AfterValidator(_sin_repetir)] = Field(min_length=1, max_length=3)
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica

    @model_validator(mode="after")
    def _uno_de_los_dos(self):
        if bool(self.animal_id) == bool(self.nombre):
            raise ValueError("Indica el animal de la finca o un nombre, no ambos")
        return self


class Compra(BaseModel):
    nombre: Nombre  # con el que se guardaron sus análisis
    animal_id: UUID  # el que se acaba de registrar


class Analisis(BaseModel):
    id: UUID
    animal_id: UUID | None  # vacío: todavía no es de la finca
    nombre: str | None
    nivel: Nivel
    motivo: str  # se muestra a la persona; nunca es un diagnóstico
    fotos: list[UUID]
    modelo: str
    analizado_por: str
    creado_en: datetime


LEER = """SELECT e.*, u.nombre AS analizado_por,
            ARRAY(SELECT archivo_id FROM estimacion_archivos WHERE estimacion_id = e.id ORDER BY orden_angulo) AS fotos
          FROM estimaciones e JOIN usuarios u ON u.id = e.usuario_id
          WHERE e.tipo = 'SALUD' AND u.finca_id = %s"""


def _con_motivo(fila: dict) -> dict:
    return fila | {"motivo": MOTIVOS[fila["nivel"]]}


def _abrir(numero: int, datos: bytes) -> Image.Image:
    try:
        return modelos.abrir(datos)
    except (OSError, ValueError, SyntaxError):  # lo que lanza Pillow con una foto dañada
        raise HTTPException(415, f"No se pudo leer la foto {numero}. Tómala otra vez.") from None


def _por_que_no_sirve(cajas: list[modelos.Caja]) -> str | None:
    """Sirve si hay un solo animal, entero. Los que se ven pequeños al fondo no estorban."""
    if not cajas:
        return SIN_BOVINO
    principal, *otros = cajas
    if otros and modelos.area(otros[0]) >= modelos.area(principal) / 2:
        return "Se ven varios animales. Acércate a uno solo."
    if min(principal[0], principal[1], 1 - principal[2], 1 - principal[3]) <= BORDE:
        return "El animal sale cortado o muy justo. Aléjate un poco."
    return None


def _exigir_un_animal_completo(fotos: list[bytes]) -> None:
    """Basta una foto con el animal entero: las otras son acercamientos a la zona del problema (VAC-26)."""
    fallas = []
    for numero, datos in enumerate(fotos, 1):
        falla = _por_que_no_sirve(modelos.animales(_abrir(numero, datos)))
        if not falla:
            return
        fallas.append(falla)
    falla = next((f for f in fallas if f != SIN_BOVINO), SIN_BOVINO)  # en un acercamiento es normal no verlo
    pedir = "Cambia una foto por otra" if len(fotos) == 3 else "Agrega una foto"  # caben 3
    raise HTTPException(422, f"{falla} {pedir} {REPETIR}")


def _mirar(fotos: list[bytes]) -> tuple[Nivel, float]:
    """El peor resultado entre las fotos: cuántos modelos ven algo y qué tan seguro está el que más."""
    peor = (0, 0.0)
    for numero, datos in enumerate(fotos, 1):
        vistos = modelos.problemas(_abrir(numero, datos))
        peor = max(peor, (sum(p > 0.5 for p in vistos), max(vistos)))
    return NIVELES[peor[0]], round(peor[1] * 100, 2)


@router.post("", responses=errores(401, 404, 409, 415, 422, 502))
def analizar(pedido: PedidoDeAnalisis, sesion: Sesion) -> Analisis:
    """Busca señales visibles en 1 a 3 fotos y guarda el resultado con el modelo usado (VAC-74)."""
    guardado = LEER + " AND e.clave_idempotencia = %s"
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(guardado, (sesion.finca_id, pedido.clave_idempotencia))
        if anterior := cur.fetchone():
            return _con_motivo(anterior)
        if pedido.animal_id:
            especie = exigir_animal(cur, pedido.animal_id, sesion)
            if pedido.fotos and especie != "bovino":  # los modelos solo conocen vacas
                raise HTTPException(422, "El análisis de fotos solo sirve para bovinos por ahora.")
        exigir_archivos(cur, "FOTO", pedido.fotos, sesion)
        cur.execute("SELECT id, url_almacenamiento FROM archivos WHERE id = ANY(%s::uuid[])", (pedido.fotos,))
        rutas = {fila["id"]: fila["url_almacenamiento"] for fila in cur.fetchall()}
    # La conexión se suelta mientras se analiza: tarda cerca de un segundo por foto
    try:
        fotos = [almacen.leer(rutas[foto]) for foto in pedido.fotos]
        _exigir_un_animal_completo(fotos)
        nivel, valor = _mirar(fotos)
    except HTTPException:
        raise
    except Exception:
        registro.exception("Falló el análisis de fotos")
        raise HTTPException(502, "No se pudieron analizar las fotos. Inténtalo otra vez.") from None
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO estimaciones (animal_id, nombre, usuario_id, tipo, nivel, valor, modelo, clave_idempotencia)
               VALUES (%s, %s, %s, 'SALUD', %s, %s, %s, %s) ON CONFLICT (clave_idempotencia) DO NOTHING RETURNING id""",
            (pedido.animal_id, pedido.nombre, sesion.usuario_id, nivel, valor, modelos.MODELO, pedido.clave_idempotencia),
        )
        if nuevo := cur.fetchone():
            cur.executemany(
                "INSERT INTO estimacion_archivos (estimacion_id, archivo_id, orden_angulo) VALUES (%s, %s, %s)",
                [(nuevo["id"], foto, orden) for orden, foto in enumerate(pedido.fotos, 1)],
            )
        cur.execute(guardado, (sesion.finca_id, pedido.clave_idempotencia))
        analisis = cur.fetchone()
        if not analisis:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
        return _con_motivo(analisis)


@router.get("", responses=errores(401, 404, 422))
def historial_de_analisis(sesion: Sesion, animal_id: UUID | None = None) -> list[Analisis]:
    """Los análisis de un animal o, sin él, los de animales que no son de la finca. Primero el más reciente."""
    with get_conn() as conn, conn.cursor() as cur:
        if animal_id:
            exigir_animal(cur, animal_id, sesion)
        cur.execute(LEER + " AND e.animal_id IS NOT DISTINCT FROM %s ORDER BY e.creado_en DESC", (sesion.finca_id, animal_id))
        return [_con_motivo(fila) for fila in cur.fetchall()]


@router.post("/compras", responses=errores(401, 404, 422))
def pasar_a_la_finca(compra: Compra, sesion: Sesion) -> list[Analisis]:
    """El animal de fuera ya se registró: sus análisis pasan a su ficha (VAC-76). Repetirlo no cambia nada."""
    with get_conn() as conn, conn.cursor() as cur:
        exigir_animal(cur, compra.animal_id, sesion)
        cur.execute(
            """UPDATE estimaciones e SET animal_id = %s FROM usuarios u
               WHERE u.id = e.usuario_id AND u.finca_id = %s AND e.animal_id IS NULL AND e.nombre = %s""",
            (compra.animal_id, sesion.finca_id, compra.nombre),
        )
        cur.execute(LEER + " AND e.animal_id = %s ORDER BY e.creado_en DESC", (sesion.finca_id, compra.animal_id))
        return [_con_motivo(fila) for fila in cur.fetchall()]
