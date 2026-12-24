from datetime import date, datetime
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.services import voz_service
from app.services.archivos_service import exigir_archivos
from app.services.tratamientos_service import Tipo, Unidad
from app.services.usuarios_service import Sesion, exigir_animal

router = APIRouter(prefix="/dictados", tags=["dictados"])


class Dictado(BaseModel):
    animal_id: UUID
    referencia_audio: UUID  # el id que devuelve POST /archivos
    texto: str  # transcripción del audio: lo que dijo el veterinario sobre el animal
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


class DictadoGuardado(BaseModel):
    id: UUID
    animal_id: UUID
    usuario_id: UUID  # quien lo dictó
    referencia_audio: UUID
    proveedor_stt: str | None
    transcripcion_cruda: str
    campos_extraidos: dict | None
    confianza_ia: float | None
    clave_idempotencia: UUID
    estado_sync: str
    estado: str
    creado_en: datetime


class Transcripcion(BaseModel):
    texto: str


class Borrador(BaseModel):
    """Los datos de POST /tratamientos; vacío lo que no se entendió."""
    animal_id: UUID
    dictado_id: UUID
    tipo: Tipo | None
    producto: str | None
    dosis: str | None
    frecuencia_cantidad: int | None
    frecuencia_unidad: Unidad | None
    fecha_inicio: date | None
    fecha_fin: date | None
    indicado_por: str | None
    notas: str | None


class DictadoCreado(BaseModel):
    dictado: DictadoGuardado
    borrador: Borrador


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


AUDIO = {"requestBody": {"required": True, "content": {"audio/*": {"schema": {"type": "string", "format": "binary"}}}}}


@router.post("/transcribir", responses=errores(400, 401, 413, 415, 502, 503), openapi_extra=AUDIO)
async def transcribir(request: Request, sesion: Sesion) -> Transcripcion:
    """Recibe el audio en el cuerpo y devuelve el texto para que la persona lo corrija."""
    audio = await request.body()
    tipo = request.headers.get("content-type", "")
    return {"texto": await run_in_threadpool(voz_service.transcribir, audio, tipo)}


@router.post("", responses=errores(401, 404, 409, 422))
def crear_dictado(d: Dictado, sesion: Sesion) -> DictadoCreado:
    """Guarda el dictado y devuelve el borrador del tratamiento para que el ganadero lo revise.
    Al confirmarlo, la app lo envía a POST /tratamientos con el dictado_id."""
    with get_conn() as conn, conn.cursor() as cur:
        exigir_animal(cur, d.animal_id, sesion)
        exigir_archivos(cur, "AUDIO", [d.referencia_audio], sesion)
        cur.execute(
            """INSERT INTO dictados (animal_id, usuario_id, referencia_audio, transcripcion_cruda, estado, clave_idempotencia)
               VALUES (%s, %s, %s, %s, 'TRANSCRITO', %s)
               ON CONFLICT (clave_idempotencia) DO UPDATE SET clave_idempotencia = EXCLUDED.clave_idempotencia
                   WHERE dictados.usuario_id = EXCLUDED.usuario_id
               RETURNING *""",
            (d.animal_id, sesion.usuario_id, str(d.referencia_audio), d.texto, d.clave_idempotencia),
        )
        dictado = cur.fetchone()
        if not dictado:
            raise HTTPException(409, "Esa clave de idempotencia ya se usó")
    borrador = extraer_tratamiento(d.texto) | {"animal_id": d.animal_id, "dictado_id": dictado["id"]}
    return {"dictado": dictado, "borrador": borrador}
