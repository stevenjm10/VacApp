from datetime import date, datetime
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.services.archivos_service import exigir_archivos
from app.services.tratamientos_service import FOTOS, TratamientoConAnimal
from app.services.usuarios_service import Sesion, exigir_animal

router = APIRouter(tags=["bitacoras y reportes"])


class Bitacora(BaseModel):
    animal_id: UUID | None = None  # vacío = nota general de la finca
    fecha: date | None = None     # vacío = hoy
    nota: str
    fotos: list[UUID] = Field([], max_length=10)  # los id que devuelve POST /archivos
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


class Novedad(BaseModel):
    id: UUID
    animal_id: UUID | None
    usuario_id: UUID  # quien la escribió
    dictado_id: UUID | None
    origen: Literal["MANUAL", "DICTADO_VOZ"]
    nota: str
    alimentacion: str | None
    peso_real_kg: float | None
    motivo_sin_foto: str | None
    fotos: list[UUID]
    fecha: datetime
    confirmada_en: datetime | None
    clave_idempotencia: UUID
    estado_sync: str


class NovedadConAutor(Novedad):
    registrada_por: str


class Resumen(BaseModel):
    tratamientos: int
    animales_tratados: int
    bitacoras: int


class Reporte(BaseModel):
    desde: date
    hasta: date
    resumen: Resumen
    tratamientos: list[TratamientoConAnimal]
    bitacoras: list[NovedadConAutor]


@router.post("/bitacoras", responses=errores(401, 404, 409, 422))
def escribir_bitacora(b: Bitacora, sesion: Sesion) -> Novedad:
    with get_conn() as conn, conn.cursor() as cur:
        if b.animal_id:
            exigir_animal(cur, b.animal_id, sesion)
        exigir_archivos(cur, "FOTO", b.fotos, sesion)
        cur.execute(
            """INSERT INTO novedades (usuario_id, animal_id, fecha, nota, clave_idempotencia)
               VALUES (%s, %s, COALESCE(%s::date, now()), %s, %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE novedades.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (sesion.usuario_id, b.animal_id, b.fecha, b.nota, b.clave_idempotencia),
        )
        novedad = cur.fetchone()
        if not novedad:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
        cur.executemany(
            "INSERT INTO novedad_archivos (novedad_id, archivo_id) VALUES (%s, %s) ON CONFLICT DO NOTHING",
            [(novedad["id"], foto) for foto in b.fotos],
        )
        return novedad | {"fotos": b.fotos}


@router.get("/bitacoras", responses=errores(401, 422))
def leer_bitacoras(
    sesion: Sesion, desde: date, hasta: date, animal_id: UUID | None = None
) -> list[NovedadConAutor]:
    with get_conn() as conn, conn.cursor() as cur:
        sql = """SELECT n.*, u.nombre AS registrada_por,
                   ARRAY(SELECT archivo_id FROM novedad_archivos WHERE novedad_id = n.id) AS fotos
                 FROM novedades n JOIN usuarios u ON u.id = n.usuario_id
                 WHERE u.finca_id = %s AND n.fecha::date BETWEEN %s AND %s"""
        params = [sesion.finca_id, desde, hasta]
        if animal_id:
            sql += " AND n.animal_id = %s"
            params.append(animal_id)
        cur.execute(sql + " ORDER BY n.fecha", params)
        return cur.fetchall()


@router.get("/reportes", responses=errores(400, 401, 422))
def reporte(sesion: Sesion, desde: date, hasta: date) -> Reporte:
    """Auditoría de un periodo: tratamientos aplicados y bitácoras escritas."""
    if hasta < desde:
        raise HTTPException(400, "'hasta' no puede ser anterior a 'desde'")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            f"""SELECT t.*, {FOTOS}, a.nombre, a.especie, a.arete, a.lote FROM aplicaciones t
               JOIN animales a ON a.id = t.animal_id
               WHERE a.finca_id = %s
                 AND t.fecha_inicio <= %s AND COALESCE(t.fecha_fin, t.fecha_inicio) >= %s
               ORDER BY t.fecha_inicio""",
            (sesion.finca_id, hasta, desde),
        )
        tratamientos = cur.fetchall()
        bitacoras = leer_bitacoras(sesion, desde, hasta)
    return {
        "desde": desde,
        "hasta": hasta,
        "resumen": {
            "tratamientos": len(tratamientos),
            "animales_tratados": len({t["animal_id"] for t in tratamientos}),
            "bitacoras": len(bitacoras),
        },
        "tratamientos": tratamientos,
        "bitacoras": bitacoras,
    }
