from fastapi import APIRouter
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/consultas", tags=["consultas"])


class Consulta(BaseModel):
    animal_id: int
    sintomas: str  # texto transcrito del audio del ganadero


def generar_borrador(sintomas: str) -> str:
    # shortcut: no llama todavía a la IA; reemplazar por la API de transcripción y del modelo de lenguaje.
    return f"Anamnesis: {sintomas}\nExamen físico: pendiente\nDiagnóstico: lo registra el veterinario"


@router.post("")
def crear_consulta(c: Consulta):
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "INSERT INTO consultas (animal_id, sintomas, borrador_ia) VALUES (%s, %s, %s) RETURNING *",
            (c.animal_id, c.sintomas, generar_borrador(c.sintomas)),
        )
        return cur.fetchone()


@router.get("/pendientes")
def consultas_pendientes():
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute("SELECT * FROM consultas WHERE estado = 'pendiente' ORDER BY creada")
        return cur.fetchall()
