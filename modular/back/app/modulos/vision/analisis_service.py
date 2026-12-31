import logging
from datetime import date, datetime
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
Senal = Literal["NO_COME", "BULTOS", "UBRE_HINCHADA", "COJEA", "HERIDAS", "OJOS_LLOROSOS"]
# Lo que nota la persona y el nivel que pide cada cosa (VAC-27). Las tres primeras son graves
SENALES: dict[Senal, tuple[str, Nivel]] = {
    "NO_COME": ("no come", "VETERINARIO"),
    "BULTOS": ("tiene bultos", "VETERINARIO"),
    "UBRE_HINCHADA": ("tiene la ubre hinchada", "VETERINARIO"),
    "COJEA": ("cojea", "REVISAR"),
    "HERIDAS": ("tiene heridas", "REVISAR"),
    "OJOS_LLOROSOS": ("tiene los ojos llorosos", "REVISAR"),
}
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


def _en_orden(senales: list[Senal]) -> list[Senal]:
    return [senal for senal in SENALES if senal in senales]


Nombre = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]


class PedidoDeAnalisis(BaseModel):
    animal_id: UUID | None = None
    nombre: Nombre | None = Field(None, description="Nombre o nota, si el animal no es de la finca")
    fotos: Annotated[list[UUID], AfterValidator(_sin_repetir)] = Field([], max_length=3)
    senales: Annotated[list[Senal], AfterValidator(_en_orden)] = Field([], description="Lo que nota la persona")
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica

    @model_validator(mode="after")
    def _uno_de_los_dos(self):
        if bool(self.animal_id) == bool(self.nombre):
            raise ValueError("Indica el animal de la finca o un nombre, no ambos")
        return self

    @model_validator(mode="after")
    def _algo_que_revisar(self):
        if not self.fotos and not self.senales:
            raise ValueError("Toma una foto o marca lo que notas en el animal")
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
    senales: list[Senal]
    modelo: str | None  # vacío: no se analizaron fotos
    analizado_por: str
    creado_en: datetime


LEER = """SELECT e.*, u.nombre AS analizado_por,
            ARRAY(SELECT archivo_id FROM estimacion_archivos WHERE estimacion_id = e.id ORDER BY orden_angulo) AS fotos
          FROM estimaciones e JOIN usuarios u ON u.id = e.usuario_id
          WHERE e.tipo = 'SALUD' AND u.finca_id = %s"""
GUARDADO = LEER + " AND e.clave_idempotencia = %s"


def _con_motivo(fila: dict) -> dict:
    """Junta las fotos con lo que notó la persona: manda el nivel más alto, así que nunca baja (VAC-27)."""
    de_fotos, senales = fila["nivel"], fila["senales"]
    if not senales:
        return fila | {"motivo": MOTIVOS[de_fotos]}
    nivel = max(filter(None, [de_fotos, *(SENALES[senal][1] for senal in senales)]), key=NIVELES.index)
    *otras, ultima = [SENALES[senal][0] for senal in senales]
    motivo = [f"Se notó que {', '.join(otras)} y {ultima}." if otras else f"Se notó que {ultima}."]
    if de_fotos == "SIN_SENALES":
        motivo.append("En las fotos no se ve nada fuera de lo normal.")
    elif de_fotos:
        motivo.append(MOTIVOS[de_fotos].split(".")[0] + ".")
    elif fila["fotos"]:
        motivo.append("Las fotos no se pudieron analizar.")
    if nivel == "REVISAR":
        motivo.append("Míralo de cerca y, si sigue igual o empeora, llama al veterinario.")
    return fila | {"nivel": nivel, "motivo": " ".join(motivo)}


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
    """Busca señales visibles en hasta 3 fotos, las junta con lo que nota la persona y guarda el resultado."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(GUARDADO, (sesion.finca_id, pedido.clave_idempotencia))
        if anterior := cur.fetchone():
            return _con_motivo(anterior)
        if pedido.animal_id:
            especie = exigir_animal(cur, pedido.animal_id, sesion)
            if pedido.fotos and especie != "bovino":  # los modelos solo conocen vacas
                raise HTTPException(422, "El análisis de fotos solo sirve para bovinos por ahora.")
        exigir_archivos(cur, "FOTO", pedido.fotos, sesion)
        cur.execute("SELECT id, url_almacenamiento FROM archivos WHERE id = ANY(%s::uuid[])", (pedido.fotos,))
        rutas = {fila["id"]: fila["url_almacenamiento"] for fila in cur.fetchall()}
    if not pedido.fotos:
        return _guardar(pedido, sesion)
    # La conexión se suelta mientras se analiza: tarda cerca de un segundo por foto
    try:
        fotos = [almacen.leer(rutas[foto]) for foto in pedido.fotos]
        _exigir_un_animal_completo(fotos)
        nivel, valor = _mirar(fotos)
    except HTTPException:
        raise
    except Exception:
        registro.exception("Falló el análisis de fotos")
        if pedido.senales:  # lo que notó la persona sirve aunque fallen los modelos
            return _guardar(pedido, sesion)
        raise HTTPException(502, "No se pudieron analizar las fotos. Inténtalo otra vez.") from None
    return _guardar(pedido, sesion, nivel, valor)


def _guardar(pedido: PedidoDeAnalisis, sesion: Sesion, nivel: Nivel | None = None, valor: float | None = None) -> dict:
    """`nivel` y `valor` son los de las fotos; quedan vacíos si no se analizaron."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO estimaciones
                   (animal_id, nombre, usuario_id, tipo, nivel, valor, modelo, senales, clave_idempotencia)
               VALUES (%s, %s, %s, 'SALUD', %s, %s, %s, %s, %s)
               ON CONFLICT (clave_idempotencia) DO NOTHING RETURNING id""",
            (pedido.animal_id, pedido.nombre, sesion.usuario_id, nivel, valor, nivel and modelos.MODELO,
             pedido.senales, pedido.clave_idempotencia),
        )
        if nuevo := cur.fetchone():
            cur.executemany(
                "INSERT INTO estimacion_archivos (estimacion_id, archivo_id, orden_angulo) VALUES (%s, %s, %s)",
                [(nuevo["id"], foto, orden) for orden, foto in enumerate(pedido.fotos, 1)],
            )
        cur.execute(GUARDADO, (sesion.finca_id, pedido.clave_idempotencia))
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


@router.get("/bitacora", responses=errores(400, 401, 422))
def analisis_para_la_bitacora(sesion: Sesion, desde: date, hasta: date) -> list[Analisis]:
    """Los análisis de los animales de la finca entre dos fechas (VAC-27). Los de fuera no son de su bitácora."""
    if hasta < desde:
        raise HTTPException(400, "'hasta' no puede ser anterior a 'desde'")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            LEER + " AND e.animal_id IS NOT NULL AND e.creado_en::date BETWEEN %s AND %s ORDER BY e.creado_en DESC",
            (sesion.finca_id, desde, hasta),
        )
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
