from datetime import date

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(tags=["bitacoras y reportes"])


class Bitacora(BaseModel):
    ganadero_id: int
    animal_id: int | None = None  # vacío = nota general de la finca
    fecha: date | None = None     # vacío = hoy
    nota: str


@router.post("/bitacoras")
def escribir_bitacora(b: Bitacora):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """INSERT INTO bitacoras (ganadero_id, animal_id, fecha, nota)
               VALUES (%s, %s, COALESCE(%s, CURRENT_DATE), %s) RETURNING *""",
            (b.ganadero_id, b.animal_id, b.fecha, b.nota),
        )
        return cur.fetchone()


@router.get("/bitacoras")
def leer_bitacoras(ganadero_id: int, desde: date, hasta: date, animal_id: int | None = None):
    with get_conn() as conn, conn.cursor() as cur:
        sql = "SELECT * FROM bitacoras WHERE ganadero_id = %s AND fecha BETWEEN %s AND %s"
        params = [ganadero_id, desde, hasta]
        if animal_id:
            sql += " AND animal_id = %s"
            params.append(animal_id)
        cur.execute(sql + " ORDER BY fecha, id", params)
        return cur.fetchall()


@router.get("/reportes")
def reporte(ganadero_id: int, desde: date, hasta: date):
    """Auditoría de un periodo: tratamientos aplicados y bitácoras escritas."""
    if hasta < desde:
        raise HTTPException(400, "'hasta' no puede ser anterior a 'desde'")
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT t.*, a.nombre, a.especie, a.arete, a.lote FROM tratamientos t
               JOIN animales a ON a.id = t.animal_id
               WHERE a.ganadero_id = %s
                 AND t.fecha_inicio <= %s AND COALESCE(t.fecha_fin, t.fecha_inicio) >= %s
               ORDER BY t.fecha_inicio""",
            (ganadero_id, hasta, desde),
        )
        tratamientos = cur.fetchall()
        bitacoras = leer_bitacoras(ganadero_id, desde, hasta)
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
