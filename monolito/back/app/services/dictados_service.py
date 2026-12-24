from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.services import voz_service
from app.services.usuarios_service import Sesion, exigir_animal

router = APIRouter(prefix="/dictados", tags=["dictados"])


class Dictado(BaseModel):
    animal_id: UUID
    referencia_audio: str  # dónde quedó guardado el audio
    texto: str  # transcripción del audio: lo que dijo el veterinario sobre el animal
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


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


@router.post("/transcribir")
async def transcribir(request: Request, sesion: Sesion):
    """Recibe el audio en el cuerpo y devuelve el texto para que la persona lo corrija."""
    audio = await request.body()
    tipo = request.headers.get("content-type", "")
    return {"texto": await run_in_threadpool(voz_service.transcribir, audio, tipo)}


@router.post("")
def crear_dictado(d: Dictado, sesion: Sesion):
    """Guarda el dictado y devuelve el borrador del tratamiento para que el ganadero lo revise.
    Al confirmarlo, la app lo envía a POST /tratamientos con el dictado_id."""
    with get_conn() as conn, conn.cursor() as cur:
        exigir_animal(cur, d.animal_id, sesion)
        cur.execute(
            """INSERT INTO dictados (animal_id, usuario_id, referencia_audio, transcripcion_cruda, estado, clave_idempotencia)
               VALUES (%s, %s, %s, %s, 'TRANSCRITO', %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE dictados.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (d.animal_id, sesion.usuario_id, d.referencia_audio, d.texto, d.clave_idempotencia),
        )
        dictado = cur.fetchone()
        if not dictado:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
    borrador = extraer_tratamiento(d.texto) | {"animal_id": d.animal_id, "dictado_id": dictado["id"]}
    return {"dictado": dictado, "borrador": borrador}
