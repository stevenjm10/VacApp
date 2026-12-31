"""Las rutas de animales, tratamientos, bitácora y reportes: qué se recibe y qué se devuelve. Las reglas están en el núcleo."""
from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field, StringConstraints

from app.comun.adaptadores.rutas import Correccion
from app.comun.adaptadores.sesion import Sesion
from app.errores import errores
from app.modulos.animales.nucleo.animales_service import AnimalesService, DatosDeAnimal, Especie
from app.modulos.animales.nucleo.bitacoras_service import BitacorasService, NuevaNovedad
from app.modulos.animales.nucleo.tratamientos_service import NuevaAplicacion, Tipo, TratamientosService, Unidad

Texto = Annotated[str, StringConstraints(strip_whitespace=True)]  # "  " queda vacío


class Animal(BaseModel):
    nombre: str | None = Field(None, description="Nombre del animal")
    especie: Especie
    arete: Texto | None = Field(None, description="Único en la finca; en un lote va vacío")
    lote: Texto | None = Field(None, description="Nombre del lote, si no hay arete")
    cantidad: int | None = Field(None, ge=1, le=1_000_000, description="Cuántos animales tiene el lote")
    raza: str | None = None
    sexo: str | None = Field(None, description="macho o hembra")
    nacimiento: date | None = Field(None, description="Fecha de nacimiento")


class NuevoAnimal(Animal):
    peso_real_kg: float | None = Field(None, ge=0.01, le=99999, description="Peso al registrarlo, en kilogramos; un lote no lo lleva")


class CorreccionAnimal(Animal, Correccion):
    """Solo se cambia lo que se envía; vacío borra el dato."""
    especie: Especie = Field(None)  # se puede omitir, pero no dejar vacía


class AnimalRegistrado(Animal):
    id: UUID
    finca_id: UUID
    usuario_id: UUID  # quien lo registró
    qr: str  # lo crea el servidor al registrar el animal
    ultimo_peso_real_kg: float | None
    creado_en: datetime


class Movimiento(BaseModel):
    """Un registro o una corrección, para la ficha (VAC-33)."""
    accion: Literal["REGISTRO", "CORRECCION"]
    persona: str
    fecha: datetime
    registro: str = Field(description="A qué dato se refiere")
    antes: dict = Field(default_factory=dict)
    despues: dict = Field(default_factory=dict)


class Tratamiento(BaseModel):
    animal_id: UUID
    dictado_id: UUID | None = None
    tipo: Tipo
    producto: str
    dosis: str
    frecuencia_cantidad: int | None = Field(None, gt=0)  # "cada 8 horas" -> 8, "horas"
    frecuencia_unidad: Unidad | None = None
    fecha_inicio: date
    fecha_fin: date | None = None
    indicado_por: str | None = None
    notas: str | None = None
    fotos: list[UUID] = Field([], max_length=10)  # los id que devuelve POST /archivos
    motivo_sin_foto: str | None = None  # si no hay foto del envase: por qué falta y queda pendiente (RN-05)
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


class CorreccionTratamiento(Correccion):
    """Solo se cambia lo que se envía; vacío borra el dato, salvo tipo, producto, dosis y fecha de inicio."""
    tipo: Tipo = Field(None)
    producto: Texto = Field(None)
    dosis: Texto = Field(None)
    frecuencia_cantidad: int | None = Field(None, gt=0)
    frecuencia_unidad: Unidad | None = None
    fecha_inicio: date = Field(None)
    fecha_fin: date | None = None
    indicado_por: Texto | None = None
    notas: Texto | None = None


class TratamientoRegistrado(Tratamiento):
    id: UUID
    usuario_id: UUID  # quien lo registró
    estado_sync: str
    foto_pendiente: bool  # True si no hay fotos y se guardó el motivo
    fecha: datetime  # cuándo se registró


class TratamientoConAnimal(TratamientoRegistrado):
    nombre: str | None
    especie: Especie
    arete: str | None
    lote: str | None


class AnimalDeFicha(AnimalRegistrado):
    finca: str
    direccion: str | None
    ciudad: str | None
    registrado_por: str


class Ficha(BaseModel):
    animal: AnimalDeFicha
    tratamientos: list[TratamientoRegistrado]


class Bitacora(BaseModel):
    animal_id: UUID | None = None  # vacío = nota general de la finca
    dictado_id: UUID | None = None  # si la nota nace de un dictado de voz (VAC-16)
    fecha: date | None = None     # vacío = hoy
    nota: str
    peso_real_kg: float | None = Field(None, gt=0, le=99999, description="Peso real medido en kilogramos")
    alimentacion: str | None = Field(None, description="Qué comió y cuánto")
    fotos: list[UUID] = Field([], max_length=10)  # los id que devuelve POST /archivos
    motivo_sin_foto: str | None = None  # si no hay foto: por qué falta y queda pendiente (RN-05)
    clave_idempotencia: UUID = Field(default_factory=uuid4)  # la crea el teléfono: reintentar no duplica


class CorreccionNovedad(Correccion):
    """Solo se cambia lo que se envía; vacío borra el peso o la alimentación."""
    nota: Texto = Field(None)
    fecha: date = Field(None)
    peso_real_kg: float | None = Field(None, gt=0, le=99999, description="Peso real medido en kilogramos")
    alimentacion: Texto | None = None


class Novedad(BaseModel):
    id: UUID
    animal_id: UUID | None
    usuario_id: UUID  # quien la escribió
    dictado_id: UUID | None
    origen: Literal["MANUAL", "DICTADO_VOZ"]
    nota: str
    registrada_por: str  # quién lo registró (nombre de la persona de la finca)
    alimentacion: str | None
    peso_real_kg: float | None
    motivo_sin_foto: str | None
    foto_pendiente: bool  # True si no hay fotos y se guardó el motivo
    fotos: list[UUID]
    fecha: datetime
    confirmada_en: datetime | None
    clave_idempotencia: UUID
    estado_sync: str


class NovedadConAutor(Novedad):
    registrada_por: str


class Resumen(BaseModel):
    tratamientos: int
    animales_tratados: int
    bitacoras: int
    tareas: int


class TareaCumplida(BaseModel):
    id: UUID
    animal_id: UUID
    tipo: str
    descripcion: str | None
    completado: datetime


class Reporte(BaseModel):
    desde: date
    hasta: date
    resumen: Resumen
    tratamientos: list[TratamientoConAnimal]
    bitacoras: list[NovedadConAutor]
    tareas: list[TareaCumplida]


def crear_animales(animales: AnimalesService) -> APIRouter:
    router = APIRouter(prefix="/animales", tags=["animales"])

    @router.post("", responses=errores(400, 401, 409, 422))
    def registrar_animal(a: NuevoAnimal, sesion: Sesion) -> AnimalRegistrado:
        """Registra un animal o un lote. El peso queda como el primer pesaje de su bitácora (VAC-83)."""
        return animales.registrar(DatosDeAnimal(**a.model_dump()), sesion)

    @router.patch("/{animal_id}", responses=errores(400, 401, 404, 409, 412, 422))
    def editar_animal(animal_id: UUID, c: CorreccionAnimal, sesion: Sesion) -> AnimalRegistrado:
        """Corrige los datos del animal y guarda qué decía antes. Su QR no cambia (VAC-69)."""
        return animales.editar(animal_id, c.cambios(), c.visto, sesion)

    @router.get("", responses=errores(401, 422))
    def inventario(sesion: Sesion, especie: Especie | None = None) -> list[AnimalRegistrado]:
        return animales.inventario(especie, sesion)

    @router.get("/{animal_id}/cambios", responses=errores(401, 404, 422))
    def quien_cambio(animal_id: UUID, sesion: Sesion) -> list[Movimiento]:
        """Quién registró y quién corrigió los datos del animal, del más nuevo al más antiguo (VAC-33)."""
        return animales.movimientos(animal_id, sesion)

    @router.get(
        "/{animal_id}/qr",
        response_class=Response,
        responses=errores(401, 404, 422)
        | {200: {"content": {"image/png": {"schema": {"type": "string", "format": "binary"}}}}},
    )
    def imagen_qr(animal_id: UUID, sesion: Sesion):
        """El QR para imprimir y pegar en el arete. Solo lleva el código al azar del animal (RN-04)."""
        imagen = animales.imagen_qr(animal_id, sesion)
        return Response(imagen, media_type="image/png", headers={"Cache-Control": "no-store"})

    return router


def crear_qr(animales: AnimalesService) -> APIRouter:
    router = APIRouter(prefix="/qr", tags=["animales"])

    @router.get("/{codigo}", responses=errores(401, 404, 422))
    def animal_por_qr(codigo: UUID, sesion: Sesion) -> AnimalRegistrado:
        """El animal del QR escaneado. Un código desconocido y uno de otra finca responden igual (CA-07)."""
        return animales.por_qr(codigo, sesion)

    return router


def crear_tratamientos(tratamientos: TratamientosService) -> APIRouter:
    router = APIRouter(prefix="/tratamientos", tags=["tratamientos"])

    @router.post("", responses=errores(400, 401, 404, 409, 422))
    def registrar_tratamiento(t: Tratamiento, sesion: Sesion) -> TratamientoRegistrado:
        """Aplicación manual o por dictado, con foto del envase o motivo y foto pendiente (VAC-17)."""
        return tratamientos.registrar(NuevaAplicacion(**t.model_dump()), sesion)

    @router.patch("/{tratamiento_id}", responses=errores(400, 401, 404, 412, 422))
    def corregir_tratamiento(tratamiento_id: UUID, c: CorreccionTratamiento, sesion: Sesion) -> TratamientoRegistrado:
        """Corrige una aplicación ya guardada y conserva qué decía antes (VAC-69)."""
        return tratamientos.corregir(tratamiento_id, c.cambios(), c.visto, sesion)

    @router.get("/ficha/{animal_id}", responses=errores(401, 404, 422))
    def ficha(animal_id: UUID, sesion: Sesion) -> Ficha:
        """El carné del animal: sus datos, los de la finca y todo lo que se le ha aplicado."""
        return tratamientos.ficha(animal_id, sesion)

    @router.get("/activos", responses=errores(401))
    def tratamientos_activos(sesion: Sesion) -> list[TratamientoConAnimal]:
        """Lo que hay que seguir aplicando hoy."""
        return tratamientos.activos(sesion)

    return router


def crear_bitacoras(bitacoras: BitacorasService) -> APIRouter:
    router = APIRouter(tags=["bitacoras y reportes"])

    @router.post("/bitacoras", responses=errores(400, 401, 404, 409, 422))
    def escribir_bitacora(b: Bitacora, sesion: Sesion) -> Novedad:
        """Constancia diaria: texto, fecha, autor y fotos; sin foto se pide el motivo y queda pendiente (VAC-16)."""
        return bitacoras.escribir(NuevaNovedad(**b.model_dump()), sesion)

    @router.patch("/bitacoras/{novedad_id}", responses=errores(400, 401, 404, 412, 422))
    def corregir_bitacora(novedad_id: UUID, c: CorreccionNovedad, sesion: Sesion) -> Novedad:
        """Corrige una novedad ya guardada, conserva qué decía antes y pone al día el peso del animal (VAC-69)."""
        return bitacoras.corregir(novedad_id, c.cambios(), c.visto, sesion)

    @router.get("/bitacoras", responses=errores(401, 422))
    def leer_bitacoras(
        sesion: Sesion, desde: date, hasta: date, animal_id: UUID | None = None
    ) -> list[NovedadConAutor]:
        return bitacoras.leer(desde, hasta, animal_id, sesion)

    @router.get("/reportes", responses=errores(400, 401, 422))
    def reporte(sesion: Sesion, desde: date, hasta: date) -> Reporte:
        """Auditoría de un periodo: tratamientos aplicados, bitácoras escritas y tareas cumplidas (VAC-19)."""
        return bitacoras.reporte(desde, hasta, sesion)

    return router
