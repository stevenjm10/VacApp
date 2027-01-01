"""Las rutas de cuentas, recuperación de la contraseña y archivos. Las reglas están en el núcleo."""
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Form, Response, UploadFile
from pydantic import BaseModel, Field

from app.comun.adaptadores.sesion import Sesion
from app.comun.nucleo.archivos_service import MAXIMO_MB, ArchivosService
from app.comun.nucleo.auth_service import SesionFinca
from app.comun.nucleo.cuentas_service import CuentasService
from app.comun.nucleo.recuperacion_service import RESPUESTA, RecuperacionService
from app.errores import errores


class CuentaNueva(BaseModel):
    finca_nombre: str | None = None  # para crear una finca
    codigo_finca: UUID | None = None  # para entrar a una que ya existe; lo da alguien de la finca
    nombre: str
    correo: str | None = None
    telefono: str | None = None
    password: str
    ciudad: str | None = None
    direccion: str | None = None


class Acceso(BaseModel):
    identificador: str  # correo o teléfono
    password: str


class SesionAbierta(BaseModel):
    token: str  # va en la cabecera Authorization: Bearer <token>
    sesion: SesionFinca


class Persona(BaseModel):
    id: UUID
    nombre: str
    correo: str | None
    telefono: str | None
    creado_en: datetime


class Pedido(BaseModel):
    correo: str


class ClaveNueva(BaseModel):
    token: str  # el que llegó en el enlace
    password: str


class Aviso(BaseModel):
    mensaje: str


class Archivo(BaseModel):
    id: UUID  # va en «fotos» de la bitácora o del tratamiento, o en «referencia_audio» del dictado
    tipo: Literal["FOTO", "AUDIO"]
    creado_en: datetime


class Correccion(BaseModel):
    """Base de las correcciones: `visto` permite avisar si otra persona cambió lo mismo (VAC-32)."""
    visto: dict[str, str | float | None] = Field(
        {}, description="Lo que decía cada campo al abrirlo, tal como lo dio la API. Si ya dice otra cosa, responde 412"
    )

    def cambios(self) -> dict:
        return self.model_dump(exclude_unset=True, exclude={"visto"})


def crear_cuentas(cuentas: CuentasService) -> APIRouter:
    router = APIRouter(tags=["cuentas"])

    @router.post("/usuarios", responses=errores(400, 409, 422))
    def crear_cuenta(c: CuentaNueva) -> SesionAbierta:
        token, sesion = cuentas.crear(**c.model_dump())
        return {"token": token, "sesion": sesion}

    @router.post("/sesiones", responses=errores(401, 422, 429))
    def entrar(a: Acceso) -> SesionAbierta:
        token, sesion = cuentas.entrar(a.identificador, a.password)
        return {"token": token, "sesion": sesion}

    @router.get("/usuarios", responses=errores(401))
    def personas_de_la_finca(sesion: Sesion) -> list[Persona]:
        return cuentas.personas(sesion)

    return router


def crear_recuperacion(recuperacion: RecuperacionService) -> APIRouter:
    router = APIRouter(prefix="/recuperaciones", tags=["cuentas"])

    @router.post("", responses=errores(422, 503))
    def pedir_enlace(pedido: Pedido, tareas: BackgroundTasks) -> Aviso:
        """Envía el enlace si el correo tiene una cuenta. La respuesta es la misma si no la tiene."""
        recuperacion.exigir_correo()
        tareas.add_task(recuperacion.enviar_enlace, pedido.correo)
        return Aviso(mensaje=RESPUESTA)

    @router.post("/clave", responses=errores(400, 422))
    def cambiar_clave(nueva: ClaveNueva) -> Aviso:
        """Cambia la contraseña con el enlace del correo, que desde ese momento deja de servir."""
        recuperacion.cambiar_clave(nueva.token, nueva.password)
        return Aviso(mensaje="Tu contraseña cambió. Ingresa con la nueva.")

    return router


def crear_archivos(archivos: ArchivosService) -> APIRouter:
    router = APIRouter(prefix="/archivos", tags=["fotos y audios"])

    @router.post("", responses=errores(401, 409, 413, 415, 422))
    def subir_archivo(archivo: UploadFile, clave_idempotencia: Annotated[UUID, Form()], sesion: Sesion) -> Archivo:
        """Primero se sube la foto o el audio; luego se envía su id con el registro al que pertenece."""
        # Un byte de más basta para saber que se pasa, sin leerlo entero
        return archivos.subir(archivo.file.read(MAXIMO_MB * 1024 * 1024 + 1), clave_idempotencia, sesion)

    @router.get(
        "/{archivo_id}",
        response_class=Response,
        responses=errores(401, 404, 422)
        | {200: {"content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}}}},
    )
    def ver_archivo(archivo_id: UUID, sesion: Sesion):
        datos, tipo = archivos.leer(archivo_id, sesion)
        return Response(
            datos, media_type=tipo,
            headers={"Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff"},
        )

    return router
