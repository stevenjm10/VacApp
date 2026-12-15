from fastapi import APIRouter
from pydantic import BaseModel

from app.database.db import get_conn

router = APIRouter(prefix="/dictados", tags=["dictados"])


class Dictado(BaseModel):
    animal_id: int
    texto: str  # transcripción del audio: lo que dijo el veterinario sobre el animal


def extraer_tratamiento(texto: str) -> dict:
    # shortcut: no llama todavía a la IA; reemplazar por el modelo de lenguaje que
    # saque tipo, producto, dosis, frecuencia, fecha_inicio y fecha_fin del texto.
    return {
        "tipo": None,
        "producto": None,
        "dosis": None,
        "frecuencia_cantidad": None,
        "frecuencia_unidad": None,
        "fecha_inicio": None,
        "fecha_fin": None,
        "indicado_por": None,
        "notas": texto,
    }


@router.post("")
def crear_dictado(d: Dictado):
    """Guarda el dictado y devuelve el borrador del tratamiento para que el ganadero lo revise.
    Al confirmarlo, la app lo envía a POST /tratamientos con el dictado_id."""
    with get_conn() as conn, conn.cursor() as cur:
        cur.execute(
            "INSERT INTO dictados (animal_id, texto) VALUES (%s, %s) RETURNING *",
            (d.animal_id, d.texto),
        )
        dictado = cur.fetchone()
    borrador = extraer_tratamiento(d.texto) | {"animal_id": d.animal_id, "dictado_id": dictado["id"]}
    return {"dictado": dictado, "borrador": borrador}
