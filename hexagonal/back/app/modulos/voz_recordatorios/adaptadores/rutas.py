"""Las rutas de /dictados, /recordatorios y /push: qué se recibe y qué se devuelve. Las reglas están en el núcleo."""
from datetime import date, datetime
from uuid import UUID, uuid4

from fastapi import APIRouter, Request
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app.comun.adaptadores.sesion import Sesion
from app.errores import errores
from app.modulos.animales import Tipo, Unidad
from app.modulos.voz_recordatorios.nucleo import avisos_service
from app.modulos.voz_recordatorios.nucleo.dictados_service import DictadosService, NuevoDictado
from app.modulos.voz_recordatorios.nucleo.recordatorios_service import (
    NuevoRecordatorio, RecordatoriosService, TipoRecordatorio, UnidadRepeticion,
)
from app.modulos.voz_recordatorios.nucleo.voz_service import VozService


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


class Recordatorio(BaseModel):
    id: UUID = Field(default_factory=uuid4)  # lo crea el teléfono: reintentar no duplica
    animal_id: UUID
    tipo: TipoRecordatorio
    descripcion: str = Field(min_length=1, max_length=500)
    vence: date
    repetir_cantidad: int | None = Field(None, gt=0, le=365)  # "cada 15 días" -> 15, "dias"
    repetir_unidad: UnidadRepeticion | None = None


class EnLista(Recordatorio):
    completado: bool
    animal: str  # nombre, arete o lote, para saber de quién es


class Cambio(BaseModel):
    id: UUID  # va en el cuerpo, así la dirección es siempre la misma
    completado: bool
    hoy: date | None = Field(None, description="Fecha del teléfono al completar")


AUDIO = {"requestBody": {"required": True, "content": {"audio/*": {"schema": {"type": "string", "format": "binary"}}}}}


def crear_dictados(dictados: DictadosService, voz: VozService) -> APIRouter:
    router = APIRouter(prefix="/dictados", tags=["dictados"])

    @router.post("/transcribir", responses=errores(400, 401, 413, 415, 429, 502, 503), openapi_extra=AUDIO)
    async def transcribir(request: Request, sesion: Sesion) -> Transcripcion:
        """Recibe el audio en el cuerpo y devuelve el texto para que la persona lo corrija."""
        audio = await request.body()
        tipo = request.headers.get("content-type", "")
        return {"texto": await run_in_threadpool(voz.transcribir, audio, tipo)}

    @router.post("/interpretar", responses=errores(401, 404, 422, 429, 502, 503))
    def interpretar(d: TextoDictado, sesion: Sesion) -> Interpretacion:
        """Propone las novedades y recordatorios de un dictado. No guarda nada."""
        return dictados.interpretar(d.texto, d.hoy, d.animal_id, sesion)

    @router.post("", responses=errores(401, 404, 409, 422))
    def crear_dictado(d: Dictado, sesion: Sesion) -> DictadoCreado:
        """Guarda el dictado y devuelve el borrador del tratamiento para que el ganadero lo revise.
        Al confirmarlo, la app lo envía a POST /tratamientos con el dictado_id."""
        return dictados.guardar(NuevoDictado(**d.model_dump()), sesion)

    return router


def crear_recordatorios(recordatorios: RecordatoriosService) -> APIRouter:
    router = APIRouter(prefix="/recordatorios", tags=["recordatorios"])

    @router.post("", responses=errores(400, 401, 404, 409, 422))
    def crear_recordatorio(r: Recordatorio, sesion: Sesion) -> Recordatorio:
        recordatorios.crear(NuevoRecordatorio(**r.model_dump()), sesion)
        return r

    @router.get("", responses=errores(401))
    def listar_recordatorios(sesion: Sesion) -> list[EnLista]:
        """Los pendientes de la finca y los últimos 10 completados, por si hay que deshacer."""
        return recordatorios.listar(sesion)

    @router.patch("", responses=errores(401, 404, 409, 422))
    def cambiar_recordatorio(c: Cambio, sesion: Sesion) -> EnLista:
        """Completa o deshace. Completar uno repetitivo crea el siguiente (RN-09)."""
        return recordatorios.cambiar(c.id, c.completado, c.hoy, sesion)

    return router


class Suscripcion(BaseModel):
    endpoint: str = Field(min_length=1, max_length=2048)
    p256dh: str = Field(min_length=1, max_length=256)
    auth: str = Field(min_length=1, max_length=256)


class BorrarSuscripcion(BaseModel):
    endpoint: str


def crear_avisos(avisos: avisos_service.AvisosService) -> APIRouter:
    router = APIRouter(prefix="/push", tags=["notificaciones"])

    @router.get("/config", responses=errores(503))
    def configuracion() -> dict[str, str]:
        """La clave pública VAPID que necesita el navegador para suscribirse."""
        return {"vapid_public_key": avisos.clave_publica()}

    @router.post("/suscripciones", responses=errores(400, 401, 422))
    def guardar(s: Suscripcion, sesion: Sesion) -> dict[str, bool]:
        """Guarda o actualiza la suscripción de este teléfono para esta cuenta."""
        avisos.suscribir(avisos_service.Suscripcion(**s.model_dump()), sesion)
        return {"guardada": True}

    @router.delete("/suscripciones", responses=errores(401, 422))
    def quitar(s: BorrarSuscripcion, sesion: Sesion) -> dict[str, bool]:
        """Quita la suscripción cuando la persona desactiva los avisos."""
        avisos.quitar(s.endpoint, sesion)
        return {"guardada": False}

    return router
