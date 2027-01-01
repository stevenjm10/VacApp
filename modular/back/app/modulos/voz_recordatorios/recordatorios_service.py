from datetime import date
from typing import Literal
from uuid import UUID, uuid4, uuid5

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.comun.usuarios_service import Sesion
from app.database.db import get_conn
from app.errores import errores
from app.modulos.animales import exigir_animal, listar_animales_finca
from app.modulos.voz_recordatorios.fechas import sumar

router = APIRouter(prefix="/recordatorios", tags=["recordatorios"])

TipoRecordatorio = Literal["VACUNA", "DESPARASITANTE", "REFUERZO", "OTRO"]
UnidadRepeticion = Literal["dias", "semanas", "meses"]


class Recordatorio(BaseModel):
    id: UUID = Field(default_factory=uuid4)  # lo crea el teléfono: reintentar no duplica
    animal_id: UUID
    tipo: TipoRecordatorio
    descripcion: str = Field(min_length=1, max_length=500)
    vence: date
    repetir_cantidad: int | None = Field(None, gt=0, le=365)  # "cada 15 días" -> 15, "dias"
    repetir_unidad: UnidadRepeticion | None = None


@router.post("", responses=errores(400, 401, 404, 409, 422))
def crear_recordatorio(r: Recordatorio, sesion: Sesion) -> Recordatorio:
    if (r.repetir_cantidad is None) != (r.repetir_unidad is None):
        raise HTTPException(400, "La repetición necesita cantidad y unidad (ej. 15 días)")
    repeticion = f"{r.repetir_cantidad} {r.repetir_unidad}" if r.repetir_cantidad else None
    with get_conn() as conn, conn.cursor() as cur:
        exigir_animal(cur, r.animal_id, sesion)
        # Se guarda a mediodía UTC para que el día no cambie con la zona horaria
        cur.execute(
            """INSERT INTO recordatorios (id, animal_id, usuario_id, tipo, descripcion, vence, repeticion)
               VALUES (%s, %s, %s, %s, %s, (%s::date + TIME '12:00') AT TIME ZONE 'UTC', %s)
               ON CONFLICT (id) DO UPDATE SET id = EXCLUDED.id
                   WHERE recordatorios.usuario_id = EXCLUDED.usuario_id
               RETURNING id""",
            (r.id, r.animal_id, sesion.usuario_id, r.tipo, r.descripcion, r.vence, repeticion),
        )
        if not cur.fetchone():
            raise HTTPException(409, "Ese identificador ya se usó")
    return r


class EnLista(Recordatorio):
    completado: bool
    animal: str  # nombre, arete o lote, para saber de quién es


class Cambio(BaseModel):
    id: UUID  # va en el cuerpo, así la dirección es siempre la misma
    completado: bool
    hoy: date | None = Field(None, description="Fecha del teléfono al completar")


CAMPOS = """r.id, r.animal_id, r.tipo, r.descripcion, r.completado IS NOT NULL AS completado, r.repeticion,
    (r.vence AT TIME ZONE 'UTC')::date AS vence
    FROM recordatorios r"""


def _etiqueta_animal(animal: dict | None) -> str:
    if not animal:
        return ""
    partes = [str(animal[k]) for k in ("nombre", "arete", "lote") if animal.get(k)]
    return " · ".join(partes)


def recordatorios_vencidos() -> list[dict]:
    """Los pendientes cuya fecha ya llegó, condueños y etiqueta del animal (VAC-24)."""
    from app.modulos.animales import listar_animales_finca

    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT r.id, r.usuario_id, r.animal_id, r.tipo, r.descripcion,
                      u.finca_id, (r.vence AT TIME ZONE 'UTC')::date AS vence
               FROM recordatorios r JOIN usuarios u ON u.id = r.usuario_id
               WHERE r.completado IS NULL AND r.vence <= now()
                 AND r.vence > now() - interval '1 day'
               ORDER BY r.vence"""
        )
        filas = cur.fetchall()
    por_finca = {
        finca: {a["id"]: a for a in listar_animales_finca(finca)}
        for finca in {f["finca_id"] for f in filas}
    }
    return [f | {"animal": _etiqueta_animal(por_finca[f["finca_id"]].get(f["animal_id"]))} for f in filas]


def _armar(fila: dict, animales_por_id: dict[UUID, dict]) -> dict:
    cantidad, unidad = fila["repeticion"].split() if fila["repeticion"] else (None, None)
    return fila | {
        "animal": _etiqueta_animal(animales_por_id.get(fila["animal_id"])),
        "repetir_cantidad": int(cantidad) if cantidad else None,
        "repetir_unidad": unidad,
    }


@router.get("", responses=errores(401))
def listar_recordatorios(sesion: Sesion) -> list[EnLista]:
    """Los pendientes de la finca y los últimos 10 completados, por si hay que deshacer."""
    animales = listar_animales_finca(sesion.finca_id)
    animales_por_id = {a["id"]: a for a in animales}
    animal_ids = list(animales_por_id.keys())
    if not animal_ids:
        return []
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            f"""(SELECT {CAMPOS} WHERE r.animal_id = ANY(%(animales)s) AND r.completado IS NULL ORDER BY r.vence)
                UNION ALL
                (SELECT {CAMPOS} WHERE r.animal_id = ANY(%(animales)s) AND r.completado IS NOT NULL ORDER BY r.completado DESC LIMIT 10)""",
            {"animales": animal_ids},
        )
        return [_armar(f, animales_por_id) for f in cur.fetchall()]


@router.patch("", responses=errores(401, 404, 409, 422))
def cambiar_recordatorio(c: Cambio, sesion: Sesion) -> EnLista:
    """Completa o deshace. Completar uno repetitivo crea el siguiente (RN-09)."""
    id_recordatorio = c.id
    siguiente = uuid5(id_recordatorio, "siguiente")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            f"SELECT {CAMPOS} WHERE r.id = %s FOR UPDATE OF r",
            (id_recordatorio,),
        )
        fila = cur.fetchone()
        animales_por_id = {a["id"]: a for a in listar_animales_finca(sesion.finca_id)}
        if not fila or fila["animal_id"] not in animales_por_id:
            raise HTTPException(404, "Recordatorio no encontrado")
        actual = _armar(fila, animales_por_id)
        cur.execute(
            "UPDATE recordatorios SET completado = CASE WHEN %s THEN COALESCE(completado, now()) END WHERE id = %s",
            (c.completado, id_recordatorio),
        )
        if actual["repetir_cantidad"] and c.completado and not actual["completado"]:
            vence = sumar(c.hoy or date.today(), actual["repetir_cantidad"], actual["repetir_unidad"])
            cur.execute(
                """INSERT INTO recordatorios (id, animal_id, usuario_id, tipo, descripcion, vence, repeticion)
                   VALUES (%s, %s, %s, %s, %s, (%s::date + TIME '12:00') AT TIME ZONE 'UTC', %s)
                   ON CONFLICT (id) DO NOTHING""",
                (
                    siguiente,
                    actual["animal_id"],
                    sesion.usuario_id,
                    actual["tipo"],
                    actual["descripcion"],
                    vence,
                    actual["repeticion"],
                ),
            )
        elif not c.completado and actual["completado"]:
            cur.execute("SELECT completado IS NOT NULL AS hecho FROM recordatorios WHERE id = %s", (siguiente,))
            creado = cur.fetchone()
            if creado and creado["hecho"]:
                raise HTTPException(409, "Primero deshaz el siguiente, que ya está completado")
            cur.execute("DELETE FROM recordatorios WHERE id = %s", (siguiente,))
    return actual | {"completado": c.completado}