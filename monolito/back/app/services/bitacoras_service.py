from datetime import date
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.services.usuarios_service import Sesion, exigir_animal

router = APIRouter(tags=["bitacoras y reportes"])


class Bitacora(BaseModel):
    animal_id: UUID | None = None  # vacío = nota general de la finca
    fecha: date | None = None     # vacío = hoy
    nota: str
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


@router.post("/bitacoras")
def escribir_bitacora(b: Bitacora, sesion: Sesion):
    with get_conn() as conn, conn.cursor() as cur:
        if b.animal_id:
            exigir_animal(cur, b.animal_id, sesion)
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
        return novedad


@router.get("/bitacoras")
def leer_bitacoras(sesion: Sesion, desde: date, hasta: date, animal_id: UUID | None = None):
    with get_conn() as conn, conn.cursor() as cur:
        sql = """SELECT n.*, u.nombre AS registrada_por FROM novedades n JOIN usuarios u ON u.id = n.usuario_id
                 WHERE u.finca_id = %s AND n.fecha::date BETWEEN %s AND %s"""
        params = [sesion.finca_id, desde, hasta]
        if animal_id:
            sql += " AND n.animal_id = %s"
            params.append(animal_id)
        cur.execute(sql + " ORDER BY n.fecha", params)
        return cur.fetchall()


@router.get("/reportes")
def reporte(sesion: Sesion, desde: date, hasta: date):
    """Auditoría de un periodo: tratamientos aplicados y bitácoras escritas."""
    if hasta < desde:
        raise HTTPException(400, "'hasta' no puede ser anterior a 'desde'")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT t.*, a.nombre, a.especie, a.arete, a.lote FROM aplicaciones t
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
