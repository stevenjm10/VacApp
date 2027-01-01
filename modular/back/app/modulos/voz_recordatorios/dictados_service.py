from datetime import date, datetime
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.database.db import get_conn
from app.errores import errores
from app.modulos.voz_recordatorios import fechas, interprete_service, voz_service
from app.comun.archivos_service import exigir_archivos
from app.modulos.voz_recordatorios.recordatorios_service import TipoRecordatorio, UnidadRepeticion
from app.modulos.animales import Tipo, Unidad
from app.comun.usuarios_service import Sesion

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


class TextoDictado(BaseModel):
    texto: str = Field(min_length=1, max_length=4000)
    hoy: date | None = Field(None, description="Fecha del teléfono, para calcular «el lunes»")
    animal_id: UUID | None = Field(None, description="Si se dicta desde una ficha: lo que no nombra animal es de este")


class Candidato(BaseModel):
    id: UUID
    nombre: str | None
    arete: str | None
    lote: str | None


class NovedadPropuesta(BaseModel):
    mencion: str  # cómo se nombró al animal
    animal_id: UUID | None  # vacío = la persona elige entre los candidatos
    candidatos: list[Candidato]
    tipo: Tipo | None  # vacío = nota de bitácora
    producto: str | None = None
    dosis: str | None = None
    nota: str
    fecha: date | None  # vacío = fue antes, pero no se dijo cuándo: la persona la elige
    fecha_fin: date | None = None
    frecuencia_cantidad: int | None = None
    frecuencia_unidad: Unidad | None = None
    indicado_por: str | None = None
    peso_real_kg: float | None
    alimentacion: str | None


class RecordatorioPropuesto(BaseModel):
    mencion: str
    animal_id: UUID | None
    candidatos: list[Candidato]
    tipo: TipoRecordatorio
    descripcion: str
    vence: date | None  # vacío = la persona elige la fecha
    repetir_cantidad: int | None
    repetir_unidad: UnidadRepeticion | None


class Interpretacion(BaseModel):
    novedades: list[NovedadPropuesta]
    recordatorios: list[RecordatorioPropuesto]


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


@router.post("/transcribir", responses=errores(400, 401, 413, 415, 429, 502, 503), openapi_extra=AUDIO)
async def transcribir(request: Request, sesion: Sesion) -> Transcripcion:
    """Recibe el audio en el cuerpo y devuelve el texto para que la persona lo corrija."""
    audio = await request.body()
    tipo = request.headers.get("content-type", "")
    return {"texto": await run_in_threadpool(voz_service.transcribir, audio, tipo)}


@router.post("/interpretar", responses=errores(401, 404, 422, 429, 502, 503))
def interpretar(d: TextoDictado, sesion: Sesion) -> Interpretacion:
    """Propone las novedades y recordatorios de un dictado. No guarda nada."""
    hoy = d.hoy or date.today()
    if d.animal_id:  # antes de llamar a la IA
        with get_conn() as conn, conn.cursor() as cur:
            from app.modulos.animales import exigir_animal
            exigir_animal(cur, d.animal_id, sesion)
    propuestas, pendientes = interprete_service.extraer(d.texto, hoy)
    from app.modulos.animales import listar_animales_finca

    animales = listar_animales_finca(sesion.finca_id)

    def con_animal(p: dict) -> dict:
        animal_id, posibles = interprete_service.candidatos(p["animal"], animales, d.animal_id)
        return p | {"mencion": p["animal"], "animal_id": animal_id, "candidatos": posibles}

    recordatorios = []
    for p in pendientes:
        repite = bool(p.get("cada_cantidad") and p.get("cada_unidad") and p["cada_cantidad"] > 0)
        recordatorios.append(con_animal(p) | {
            "vence": fechas.vencimiento(p, hoy),
            "repetir_cantidad": p["cada_cantidad"] if repite else None,
            "repetir_unidad": p["cada_unidad"] if repite else None,
        })
    return {
        "novedades": [con_animal(p) for p in interprete_service.aplicaciones_y_novedades(propuestas, hoy)],
        "recordatorios": recordatorios,
    }


@router.post("", responses=errores(401, 404, 409, 422))
def crear_dictado(d: Dictado, sesion: Sesion) -> DictadoCreado:
    """Guarda el dictado y devuelve el borrador del tratamiento para que el ganadero lo revise.
    Al confirmarlo, la app lo envía a POST /tratamientos con el dictado_id."""
    with get_conn() as conn, conn.cursor() as cur:
        from app.modulos.animales import exigir_animal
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
