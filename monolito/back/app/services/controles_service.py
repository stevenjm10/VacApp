from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/controles", tags=["controles"])


class Control(BaseModel):
    animal_id: int
    motivo: str  # vacuna, desparasitación, revisión
    fecha: date


@router.post("")
def programar_control(c: Control):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "INSERT INTO controles (animal_id, motivo, fecha) VALUES (%s, %s, %s) RETURNING *",
            (c.animal_id, c.motivo, c.fecha),
        )
        return cur.fetchone()


@router.get("/pendientes")
def controles_pendientes(ganadero_id: int):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT ct.*, a.especie, a.arete, a.lote FROM controles ct
               JOIN animales a ON a.id = ct.animal_id
               WHERE a.ganadero_id = %s AND NOT ct.hecho ORDER BY ct.fecha""",
            (ganadero_id,),
        )
        return cur.fetchall()


@router.patch("/{control_id}/hecho")
def marcar_hecho(control_id: int):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("UPDATE controles SET hecho = true WHERE id = %s RETURNING *", (control_id,))
        return cur.fetchone()
