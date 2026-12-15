from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/fichas", tags=["fichas"])


class Ficha(BaseModel):
    consulta_id: int
    veterinario_id: int
    examen: str | None = None
    diagnostico: str
    tratamiento: str | None = None


@router.post("")
def firmar_ficha(f: Ficha):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT rol FROM usuarios WHERE id = %s", (f.veterinario_id,))
        usuario = cur.fetchone()
        if not usuario or usuario["rol"] != "veterinario":
            raise HTTPException(403, "Solo un veterinario puede firmar la ficha")
        cur.execute(
            """INSERT INTO fichas (consulta_id, veterinario_id, examen, diagnostico, tratamiento)
               VALUES (%s, %s, %s, %s, %s) RETURNING *""",
            (f.consulta_id, f.veterinario_id, f.examen, f.diagnostico, f.tratamiento),
        )
        ficha = cur.fetchone()
        cur.execute("UPDATE consultas SET estado = 'atendida' WHERE id = %s", (f.consulta_id,))
        return ficha


@router.get("/animal/{animal_id}")
def historial(animal_id: int):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            """SELECT f.*, c.sintomas FROM fichas f
               JOIN consultas c ON c.id = f.consulta_id
               WHERE c.animal_id = %s ORDER BY f.firmada DESC""",
            (animal_id,),
        )
        return cur.fetchall()
